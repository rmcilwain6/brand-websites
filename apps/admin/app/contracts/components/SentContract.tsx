import {
  type ContractDetails,
  type ContractStatus,
  JOB_TYPE_LABELS
} from '@repo/core/documents/contract';
import { formatCents, formatDateOnly } from '@repo/core/documents/money';
import type { ReactNode } from 'react';

import { ContractDownloads } from './contract-display';
import ContractActions from './ContractActions';
import { Totals } from './ContractFields';

type Props = {
  contract: {
    id: string;
    status: Exclude<ContractStatus, 'DRAFT'>;
    sentAt: Date | null;
    signedAt: Date | null;
    voidedAt: Date | null;
  };
  details: ContractDetails;
};

const day = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeZone: 'America/Vancouver' }).format(
    date
  );

/** A contract that can no longer be edited: what was agreed, its files, and what's next. */
const SentContract = ({ contract, details: d }: Props) => {
  const { clauses } = d;
  const sections = [
    clauses.gifted && 'Gifted session',
    !clauses.gifted && (clauses.deposit ? 'Deposit' : 'No deposit'),
    clauses.businessUse && 'Business use',
    clauses.aiRestriction && 'AI use restriction',
    clauses.participants && 'Guests and other participants',
    clauses.minorsEvent && 'People under 19 at the event',
    clauses.passionProjects && 'Passion Projects feature'
  ].filter(Boolean);

  return (
    <>
      <section aria-labelledby="files-heading" className="flex flex-col gap-3">
        <h2 id="files-heading" className="text-base font-semibold text-slate-900">
          Files
        </h2>
        {contract.status === 'SENT' && (
          <p className="text-sm text-slate-600">
            Download the PDF and upload it to OpenSign. The wording is locked, so this is always the
            version you sent.
          </p>
        )}
        <ContractDownloads contractId={contract.id} clauses={clauses} />
      </section>

      <section aria-labelledby="next-heading" className="flex flex-col gap-3">
        <h2 id="next-heading" className="text-base font-semibold text-slate-900">
          {contract.status === 'VOID' ? 'Start again' : 'What’s next'}
        </h2>
        <ContractActions contractId={contract.id} status={contract.status} />
      </section>

      <section aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="mb-3 text-base font-semibold text-slate-900">
          Summary
        </h2>
        <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {contract.sentAt && <Row label="Sent">{day(contract.sentAt)}</Row>}
          {contract.signedAt && <Row label="Signed">{day(contract.signedAt)}</Row>}
          {contract.voidedAt && <Row label="Voided">{day(contract.voidedAt)}</Row>}
          <Row label="Client">
            {[d.clientName, d.clientBusinessName].filter(Boolean).join(', ')}
          </Row>
          <Row label="Contact">{[d.clientEmail, d.clientPhone].filter(Boolean).join(', ')}</Row>
          <Row label="Type">{JOB_TYPE_LABELS[d.jobType]}</Row>
          <Row label="Date and time">
            {formatDateOnly(d.sessionDate)}, {d.sessionTime}
          </Row>
          <Row label="Location">{d.location}</Row>
          <Row label="Duration">{d.duration}</Row>
          <Row label="Purpose">{d.purpose}</Row>
          <Row label="Images">
            {d.imageCount}
            {d.jobType === 'AS_IT_UNFOLDS'
              ? ' (estimate)'
              : `, then ${formatCents(d.extraImageCents)} each`}
          </Row>
          <Row label="Sections">{sections.join(', ')}</Row>
          {d.specialTerms && <Row label="Special terms">{d.specialTerms}</Row>}
        </dl>
      </section>

      <section aria-labelledby="prices-heading">
        <h2 id="prices-heading" className="mb-3 text-base font-semibold text-slate-900">
          Prices
        </h2>
        <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
          {!clauses.gifted && (
            <ul className="text-sm text-slate-700">
              {d.priceLines.map((line, i) => (
                <li key={i} className="flex justify-between gap-4 px-4 py-0.5">
                  <span className="min-w-0 break-words">{line.label}</span>
                  <span className="tabular-nums">{formatCents(line.amountCents)}</span>
                </li>
              ))}
            </ul>
          )}
          <Totals details={d} />
        </div>
      </section>
    </>
  );
};

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[100px_minmax(0,1fr)] gap-4 px-4 py-3">
    <dt className="pt-0.5 text-xs font-medium text-slate-500">{label}</dt>
    <dd className="whitespace-pre-wrap break-words text-sm text-slate-800">{children}</dd>
  </div>
);

export default SentContract;
