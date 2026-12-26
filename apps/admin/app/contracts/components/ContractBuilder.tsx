'use client';

import type { BusinessProfile } from '@repo/core/documents/business';
import {
  type ContractDetails,
  contractProblems,
  contractTotals
} from '@repo/core/documents/contract';
import { formatCents } from '@repo/core/documents/money';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useToast } from '../../components/Toaster';
import { errorMessage, requestJson } from '../../lib/client-request';
import { createAutosaver, type SaveState } from './autosaver';
import { createContractSaver, type SavedContract } from './contract-client';
import {
  ContractDownloads,
  contractPdfUrl,
  dangerButton,
  primaryButton,
  secondaryButton,
  textLink
} from './contract-display';
import ContractFields from './ContractFields';
import CreateContractButton from './CreateContractButton';
import { useLeaveGuard } from './useLeaveGuard';

type Props = {
  contractId: string;
  initialDetails: ContractDetails;
  /** Which saved version `initialDetails` is. */
  updatedAt: string;
  business: BusinessProfile | null;
  header: ReactNode;
};

/** Edits a draft contract: fields that save themselves, what's missing, and a preview. */
const ContractBuilder = ({ contractId, initialDetails, updatedAt, business, header }: Props) => {
  const router = useRouter();
  const { addToast } = useToast();
  const [details, setDetails] = useState(initialDetails);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState('');
  const [previewVersion, setPreviewVersion] = useState(updatedAt);
  const [invalidFields, setInvalidFields] = useState<ReadonlySet<string>>(new Set());
  const [confirming, setConfirming] = useState<'send' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const edited = useRef(false);
  const gone = useRef(false);

  const [saver] = useState(() => createContractSaver(contractId, updatedAt));
  const [autosaver] = useState(() =>
    createAutosaver<ContractDetails>({
      save: saver.save,
      onState: (state, error) => {
        setSaveState(state);
        if (state === 'failed') setSaveError(errorMessage(error));
        if (state === 'saved') setPreviewVersion(saver.version());
      }
    })
  );

  const current = useRef(details);
  const change = useCallback(
    (update: (d: ContractDetails) => ContractDetails) => {
      current.current = update(current.current);
      edited.current = true;
      setDetails(current.current);
      autosaver.change(current.current);
    },
    [autosaver]
  );
  const markInvalid = useCallback((id: string, invalid: boolean) => {
    setInvalidFields((all) => {
      if (all.has(id) === invalid) return all;
      const next = new Set(all);
      if (invalid) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const hasInvalid = invalidFields.size > 0;
  const saveNow = useCallback(async () => {
    const saved = await autosaver.flush();
    return saved && !hasInvalid;
  }, [autosaver, hasInvalid]);
  useLeaveGuard(!gone.current && (saveState !== 'saved' || hasInvalid), saveNow);

  // Next can show a page it remembered from before the last edits. If so, get the current one.
  useEffect(() => {
    let stale = false;
    requestJson<SavedContract>(`/api/contracts/${contractId}`)
      .then((latest) => {
        if (!stale && !edited.current && latest.updatedAt !== updatedAt) router.refresh();
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [contractId, updatedAt, router]);

  // Leaving by the back button: save what's waiting, then drop remembered pages.
  useEffect(
    () => () => {
      if (!edited.current || gone.current) return;
      void autosaver.flush().then(() => router.refresh());
    },
    [autosaver, router]
  );

  const problems = useMemo(() => contractProblems(details, business), [details, business]);
  const ready = problems.length === 0 && !hasInvalid;

  const askToSend = async () => {
    setBusy(true);
    if (await saveNow()) setConfirming('send');
    else addToast('Save the contract first.', 'error');
    setBusy(false);
  };

  const send = async () => {
    setBusy(true);
    try {
      if (!(await saveNow())) throw new Error('Save the contract first.');
      await requestJson(`/api/contracts/${contractId}`, 'PATCH', {
        status: 'SENT',
        updatedAt: saver.version()
      });
      gone.current = true;
      addToast('Marked as sent. The wording is locked.', 'success');
      router.refresh();
    } catch (error) {
      addToast(errorMessage(error), 'error');
      setBusy(false);
      setConfirming(null);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      // Let a running save finish first, so it can't fail on a contract that's gone.
      await autosaver.flush();
      await requestJson(`/api/contracts/${contractId}`, 'DELETE');
      gone.current = true;
      addToast('Draft deleted.', 'success');
      router.push('/contracts');
      router.refresh();
    } catch (error) {
      addToast(errorMessage(error), 'error');
      setBusy(false);
      setConfirming(null);
    }
  };

  return (
    <div className="xl:flex xl:h-screen">
      <div className="min-w-0 xl:flex xl:w-1/2 xl:flex-col">
        {/* Relative, so visually hidden labels scroll in here instead of stretching the page. */}
        <div className="relative flex flex-col gap-6 px-4 pb-40 pt-8 sm:px-6 xl:flex-1 xl:overflow-y-auto xl:pb-8">
          {header}

          <Missing problems={problems} hasInvalid={hasInvalid} hasBusiness={!!business} />

          {/* Locked while sending, so nothing typed then can be left out of the sent copy. */}
          <fieldset disabled={busy} className="min-w-0">
            <legend className="sr-only">Contract details</legend>
            <ContractFields
              details={details}
              businessName={business?.businessName ?? 'the photographer'}
              onChange={change}
              onInvalid={markInvalid}
            />
          </fieldset>

          <section aria-labelledby="files-heading" className="flex flex-col gap-3">
            <h2 id="files-heading" className="text-base font-semibold text-slate-900">
              Files and copies
            </h2>
            <ContractDownloads contractId={contractId} clauses={details.clauses} />
            <p className="text-sm text-slate-500">
              Downloads use the last saved version and are marked DRAFT.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <CreateContractButton
                source={{ duplicateOf: contractId }}
                label="Duplicate"
                before={saveNow}
              />
              {confirming === 'delete' ? (
                <>
                  <button type="button" onClick={remove} disabled={busy} className={dangerButton}>
                    {busy ? 'Deleting…' : 'Yes, delete this draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(null)}
                    disabled={busy}
                    className={secondaryButton}
                  >
                    Keep it
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming('delete')}
                  className={dangerButton}
                >
                  Delete draft
                </button>
              )}
            </div>
          </section>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 md:left-52 xl:static">
          {confirming === 'send' ? (
            <div role="group" aria-labelledby="send-heading" className="flex flex-col gap-3">
              <div>
                <h2 id="send-heading" className="text-sm font-semibold text-slate-900">
                  Mark this contract as sent?
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  This locks the wording and details. To change them later you’d void this contract
                  and duplicate it. Once it’s marked, download the PDF and upload it to OpenSign.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={send}
                  disabled={busy || !ready}
                  className={primaryButton}
                >
                  {busy ? 'Locking…' : 'Yes, mark as sent'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(null)}
                  disabled={busy}
                  className={secondaryButton}
                >
                  Not yet
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold tabular-nums text-slate-900">
                  {details.clauses.gifted
                    ? 'Gifted'
                    : `Total ${formatCents(contractTotals(details).totalCents)}`}
                </p>
                <SaveStatus
                  state={saveState}
                  error={saveError}
                  hasInvalid={hasInvalid}
                  onRetry={() => void autosaver.flush()}
                />
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={contractPdfUrl(contractId)}
                  target="_blank"
                  rel="noreferrer"
                  className={`xl:hidden ${secondaryButton}`}
                >
                  Preview
                </a>
                <button
                  type="button"
                  onClick={askToSend}
                  disabled={busy || !ready}
                  aria-describedby={ready ? undefined : 'missing-heading'}
                  className={primaryButton}
                >
                  Mark as sent
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Preview contractId={contractId} version={previewVersion} />
    </div>
  );
};

const Missing = ({
  problems,
  hasInvalid,
  hasBusiness
}: {
  problems: string[];
  hasInvalid: boolean;
  hasBusiness: boolean;
}) => {
  const items = hasInvalid ? ['Fix the highlighted amounts', ...problems] : problems;
  if (items.length === 0) {
    return (
      <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        Everything needed is filled in.
      </p>
    );
  }
  return (
    <section
      aria-labelledby="missing-heading"
      className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <h2 id="missing-heading" className="font-semibold">
        Still needed before it can be sent
      </h2>
      <ul className="mt-1 list-disc pl-5 sm:columns-2">
        {items.map((problem) => (
          <li key={problem} className="break-inside-avoid">
            {problem}
          </li>
        ))}
      </ul>
      {!hasBusiness && (
        <Link href="/settings" className={`mt-2 inline-block font-medium ${textLink}`}>
          Open Settings →
        </Link>
      )}
    </section>
  );
};

const SaveStatus = ({
  state,
  error,
  hasInvalid,
  onRetry
}: {
  state: SaveState;
  error: string;
  hasInvalid: boolean;
  onRetry: () => void;
}) => (
  <div className="text-xs" role="status">
    {state === 'failed' ? (
      <p className="text-rose-700">
        Not saved. {error}{' '}
        <button type="button" onClick={onRetry} className="font-semibold underline">
          Try again
        </button>
      </p>
    ) : hasInvalid ? (
      <p className="text-rose-700">A highlighted amount isn’t saved.</p>
    ) : (
      <p className="text-slate-500">
        {{ saved: 'All changes saved', pending: 'Unsaved changes', saving: 'Saving…' }[state]}
      </p>
    )}
  </div>
);

/** The PDF beside the form. Only loaded where there's room for it. */
const Preview = ({ contractId, version }: { contractId: string; version: string }) => {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1280px)');
    const update = () => setWide(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return (
    <div className="hidden border-l border-slate-200 bg-slate-100 xl:block xl:w-1/2">
      {wide && (
        // A new frame for each version: changing `src` would add a step to the back button.
        <iframe
          key={version}
          src={contractPdfUrl(contractId)}
          title="Contract preview"
          className="h-full w-full"
        />
      )}
    </div>
  );
};

export default ContractBuilder;
