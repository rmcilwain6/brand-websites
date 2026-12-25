'use client';

import type { BusinessProfile } from '@repo/core/documents/business';
import { invoiceProblems } from '@repo/core/documents/invoice';
import { formatCents } from '@repo/core/documents/money';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useToast } from '../../components/Toaster';
import type { InvoiceView } from '../../lib/invoices';
import { type Autosaver, type SaveState, createAutosaver } from './autosave';
import { InvoiceRequestError, invoiceRequest } from './invoice-api';
import {
  Warnings,
  dangerButton,
  focusRing,
  inputCls,
  primaryButton,
  secondaryButton,
  sectionTitle
} from './invoice-display';
import {
  type InvoiceFields,
  type InvoiceForm,
  newLine,
  readForm,
  readLine,
  toForm
} from './invoice-form';
import LineEditor from './LineEditor';
import Modal from './Modal';

const AUTOSAVE_DELAY_MS = 800;

type Props = {
  invoice: InvoiceView;
  business: BusinessProfile | null;
  /** Today in BC. */
  today: string;
};

const pickFields = ({ clientName, billTo, lines, notes, dueOn }: InvoiceFields): InvoiceFields => ({
  clientName,
  billTo,
  lines: lines.map(({ description, quantity, unitCents }) => ({
    description,
    quantity,
    unitCents
  })),
  notes,
  dueOn
});

/**
 * The last save of each draft, for as long as this tab is open. Going back to a draft can show
 * the copy Next kept from before it was saved; editing that would undo the save.
 */
const lastSaved = new Map<string, InvoiceView>();

/** Edits a draft, saving as you type. */
const InvoiceEditor = ({ invoice: loaded, business, today }: Props) => {
  const router = useRouter();
  const { addToast } = useToast();

  const saved = lastSaved.get(loaded.id);
  const isStale = !!saved && saved.updatedAt > loaded.updatedAt;
  const savedAt = saved?.updatedAt;
  const invoice = isStale ? saved : loaded;

  // Fetch the page again after each save, which updates its warnings.
  useEffect(() => {
    if (isStale) router.refresh();
  }, [isStale, savedAt, router]);

  const [form, setForm] = useState<InvoiceForm>(() => toForm(invoice));
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState('');
  const [previewVersion, setPreviewVersion] = useState(0);
  const [dialog, setDialog] = useState<'issue' | 'delete' | null>(null);
  const [issuedOn, setIssuedOn] = useState(today);
  const [busy, setBusy] = useState(false);

  const fields = useMemo(() => readForm(form), [form]);
  const updatedAt = useRef(invoice.updatedAt);
  /** Issued or deleted, so there's nothing left to save. */
  const finished = useRef(false);
  /** Values sent by this page, as JSON. */
  const sent = useRef(new Set<string>());

  const save = useCallback(
    async (next: InvoiceFields) => {
      const patch = async () => {
        const result = await invoiceRequest(`/${invoice.id}`, 'PATCH', {
          fields: next,
          expectedUpdatedAt: updatedAt.current
        });
        updatedAt.current = result.updatedAt;
        lastSaved.set(result.id, result);
      };
      try {
        await patch();
      } catch (error) {
        if (!(error instanceof InvoiceRequestError) || error.status !== 409) throw error;
        // An earlier save may have gone through with its reply lost. That isn't a clash if what's
        // stored is something this page sent.
        const stored = await invoiceRequest(`/${invoice.id}`, 'GET');
        const isOurs = sent.current.has(JSON.stringify(pickFields(stored)));
        if (stored.status !== 'DRAFT' || !isOurs) throw error;
        updatedAt.current = stored.updatedAt;
        await patch();
      } finally {
        sent.current.add(JSON.stringify(next));
      }
    },
    [invoice.id]
  );

  const saverRef = useRef<Autosaver<InvoiceFields> | null>(null);
  saverRef.current ??= createAutosaver<InvoiceFields>({
    save,
    delayMs: AUTOSAVE_DELAY_MS,
    onState: (state, error) => {
      setSaveState(state);
      if (state === 'failed') setSaveError(error instanceof Error ? error.message : '');
      if (state === 'saved') setPreviewVersion((v) => v + 1);
    }
  });
  const saver = saverRef.current;

  // Schedule a save when the readable value changes.
  const lastScheduled = useRef(JSON.stringify(fields));
  useEffect(() => {
    if (!fields) return;
    const json = JSON.stringify(fields);
    if (json === lastScheduled.current) return;
    lastScheduled.current = json;
    saver.schedule(fields);
  }, [fields, saver]);

  const invalid = fields === null;
  const invalidRef = useRef(invalid);
  invalidRef.current = invalid;

  // Leaving: save first if possible, and ask before losing anything.
  useEffect(() => {
    const unsaved = () => !finished.current && (invalidRef.current || saver.hasUnsaved());

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!unsaved()) return;
      void saver.flush();
      e.preventDefault();
      e.returnValue = '';
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      const link = e.target instanceof Element ? e.target.closest('a') : null;
      if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
      if (!unsaved()) return;
      e.preventDefault();
      e.stopPropagation();
      void (async () => {
        const saved = (await saver.flush()) && !invalidRef.current;
        if (saved || window.confirm('Some changes haven’t been saved. Leave anyway?')) {
          router.push(`${link.pathname}${link.search}`);
        }
      })();
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    // Capture, so this runs before Next's own link handling.
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
      // The back button can't be stopped, but the last edit can still be saved.
      if (!finished.current) void saver.flush();
    };
  }, [router, saver]);

  const set = (patch: Partial<InvoiceForm>) => setForm((current) => ({ ...current, ...patch }));

  const missing = [
    ...(fields
      ? invoiceProblems(fields, business)
      : ['A quantity or price that can be read (marked in red)']),
    ...(form.lines.some((line) => !readLine(line).blank && readLine(line).missingPrice)
      ? ['A price for every line']
      : [])
  ];
  const totalCents = form.lines.reduce((sum, line) => sum + (readLine(line).totalCents ?? 0), 0);

  const openIssue = async () => {
    setBusy(true);
    const saved = await saver.flush();
    setBusy(false);
    if (!saved) {
      addToast('Your changes couldn’t be saved, so nothing was issued.', 'error');
      return;
    }
    setDialog('issue');
  };

  const issue = async () => {
    setBusy(true);
    try {
      const issued = await invoiceRequest(`/${invoice.id}`, 'PATCH', {
        status: 'ISSUED',
        issuedOn,
        expectedUpdatedAt: updatedAt.current
      });
      finished.current = true;
      addToast(`Issued as ${issued.number}.`, 'success');
      setDialog(null);
    } catch (error) {
      addToast(error instanceof Error ? error.message : 'Unable to issue the invoice.', 'error');
      setDialog(null);
      setBusy(false);
    }
    // Shows the issued invoice, or whatever stopped it.
    router.refresh();
  };

  const remove = async () => {
    setBusy(true);
    finished.current = true;
    try {
      await invoiceRequest(`/${invoice.id}`, 'DELETE');
      addToast('Draft deleted.', 'success');
      router.push('/invoices');
      router.refresh();
    } catch (error) {
      finished.current = false;
      addToast(error instanceof Error ? error.message : 'Unable to delete the draft.', 'error');
      setDialog(null);
      setBusy(false);
    }
  };

  const pdfUrl = `/api/invoices/${invoice.id}/pdf`;

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex min-w-0 flex-col gap-6">
        <Warnings
          warnings={invoice.warnings}
          onTakeOffDeposit={(cents) =>
            setForm((current) => ({
              ...current,
              lines: [
                ...current.lines.filter((line) => !readLine(line).blank),
                newLine({ description: 'Deposit paid', quantity: 1, unitCents: -cents })
              ]
            }))
          }
        />

        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              <span>Client name</span>
              <input
                value={form.clientName}
                maxLength={200}
                onChange={(e) => set({ clientName: e.target.value })}
                className={inputCls}
              />
              <span className="block text-xs font-normal text-slate-500">
                For your list and exports. Not printed.
              </span>
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              <span>Due date (optional)</span>
              <input
                type="date"
                value={form.dueOn}
                onChange={(e) => set({ dueOn: e.target.value })}
                className={inputCls}
              />
              {form.dueOn && form.dueOn < today && (
                <span className="block text-xs font-normal text-amber-800">
                  This date has already passed.
                </span>
              )}
            </label>
          </div>
          <label className="block space-y-1 text-sm font-medium text-slate-700">
            <span>Bill to</span>
            <textarea
              value={form.billTo}
              maxLength={1000}
              rows={4}
              onChange={(e) => set({ billTo: e.target.value })}
              className={inputCls}
            />
            <span className="block text-xs font-normal text-slate-500">
              Printed as typed, one line per row: name, business, email or address.
            </span>
          </label>
        </section>

        <LineEditor
          lines={form.lines}
          onChange={(update) =>
            setForm((current) => ({ ...current, lines: update(current.lines) }))
          }
          totalCents={invalid ? null : totalCents}
        />

        <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
          <label className="block space-y-1 text-sm font-medium text-slate-700">
            <span>Notes (optional)</span>
            <textarea
              value={form.notes}
              maxLength={2000}
              rows={3}
              onChange={(e) => set({ notes: e.target.value })}
              className={inputCls}
            />
            <span className="block text-xs font-normal text-slate-500">
              Printed on the invoice.
            </span>
          </label>
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-6 xl:sticky xl:top-6 xl:self-start">
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <SaveStatus
            state={saveState}
            invalid={invalid}
            error={saveError}
            onRetry={() => void saver.flush()}
          />

          {missing.length > 0 && (
            <div className="text-sm text-slate-700">
              <p className="font-medium">Still needed before issuing:</p>
              <ul className="mt-1 list-disc pl-5">
                {missing.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
              {!business && (
                <Link
                  href="/settings"
                  className={`mt-2 inline-block rounded font-medium text-indigo-600 hover:text-indigo-500 ${focusRing}`}
                >
                  Open Settings
                </Link>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || missing.length > 0}
              onClick={openIssue}
              className={primaryButton}
            >
              Issue invoice
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDialog('delete')}
              className={dangerButton}
            >
              Delete draft
            </button>
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between">
            <h2 className={sectionTitle}>Preview</h2>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className={`rounded text-sm font-medium text-indigo-600 hover:text-indigo-500 ${focusRing}`}
            >
              Open preview
            </a>
          </div>
          {/* A new element each time: changing src would add steps to the back button. */}
          <iframe
            key={previewVersion}
            src={`${pdfUrl}?v=${previewVersion}`}
            title="Invoice preview"
            className="hidden h-[34rem] w-full rounded-lg border border-slate-200 bg-slate-50 sm:block"
          />
        </section>
      </div>

      {dialog === 'issue' && (
        <Modal title="Issue this invoice?" busy={busy} onClose={() => setDialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void issue();
            }}
            className="mt-3 space-y-4"
          >
            <p className="text-sm text-slate-700">
              {formatCents(totalCents)} for {form.clientName || form.billTo.split('\n')[0]}. It gets
              the next invoice number for {issuedOn.slice(0, 4) || 'the year'} and can’t be edited
              afterwards. Nothing is sent to the client.
            </p>
            <Warnings warnings={invoice.warnings} />
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              <span>Issue date</span>
              <input
                type="date"
                required
                min={`${Number(today.slice(0, 4)) - 1}-01-01`}
                max={today}
                value={issuedOn}
                onChange={(e) => setIssuedOn(e.target.value)}
                className={inputCls}
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDialog(null)}
                className={secondaryButton}
              >
                Cancel
              </button>
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? 'Issuing…' : 'Issue invoice'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {dialog === 'delete' && (
        <Modal title="Delete this draft?" busy={busy} onClose={() => setDialog(null)}>
          <p className="mt-3 text-sm text-slate-700">
            It hasn’t been given a number, so nothing is skipped. This can’t be undone.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setDialog(null)}
              className={secondaryButton}
            >
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={remove} className={dangerButton}>
              {busy ? 'Deleting…' : 'Delete draft'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

const SaveStatus = ({
  state,
  invalid,
  error,
  onRetry
}: {
  state: SaveState;
  invalid: boolean;
  error: string;
  onRetry: () => void;
}) => (
  <div role="status" className="text-sm">
    {invalid ? (
      <p className="font-medium text-red-700">
        Not saved. Fix the marked quantity or price to continue.
      </p>
    ) : state === 'failed' ? (
      <p className="font-medium text-red-700">
        Not saved. {error}{' '}
        <button type="button" onClick={onRetry} className={`rounded underline ${focusRing}`}>
          Try again
        </button>
      </p>
    ) : (
      <p className="text-slate-600">{state === 'saved' ? 'All changes saved' : 'Saving…'}</p>
    )}
  </div>
);

export default InvoiceEditor;
