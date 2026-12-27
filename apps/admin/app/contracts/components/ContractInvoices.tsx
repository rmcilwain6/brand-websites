import type { ContractDetails, ContractStatus } from '@repo/core/documents/contract';
import type { InvoiceKind, InvoiceStatus } from '@repo/core/documents/invoice';
import { formatCents } from '@repo/core/documents/money';
import Link from 'next/link';

import { textLink, titleCase } from './contract-display';
import InvoiceButtons from './InvoiceButtons';

type Props = {
  contract: { id: string; status: ContractStatus; depositCents: number };
  details: ContractDetails;
  invoices: {
    id: string;
    number: string | null;
    kind: InvoiceKind;
    status: InvoiceStatus;
    totalCents: number;
  }[];
};

/** A contract's invoices, and buttons to start new ones once it's been sent. */
const ContractInvoices = ({ contract, details, invoices }: Props) => {
  const canInvoice =
    (contract.status === 'SENT' || contract.status === 'SIGNED') && !details.clauses.gifted;

  return (
    <section aria-labelledby="invoices-heading">
      <h2 id="invoices-heading" className="mb-3 text-base font-semibold text-slate-900">
        Invoices
      </h2>
      <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4">
        {invoices.length === 0 ? (
          <p className="text-sm text-slate-500">
            {details.clauses.gifted ? 'A gifted session has no invoices.' : 'No invoices yet.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {invoices.map((invoice) => (
              <li
                key={invoice.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm first:pt-0 last:pb-0"
              >
                <Link href={`/invoices/${invoice.id}`} className={`font-medium ${textLink}`}>
                  {invoice.number ?? 'Draft'}
                </Link>
                <span className="text-slate-600">{titleCase(invoice.kind)}</span>
                <span className="text-slate-500">{titleCase(invoice.status)}</span>
                <span className="ml-auto tabular-nums text-slate-800">
                  {formatCents(invoice.totalCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {canInvoice && (
          <InvoiceButtons
            contractId={contract.id}
            hasDeposit={contract.depositCents > 0}
            offersExtraImages={details.jobType !== 'AS_IT_UNFOLDS'}
          />
        )}
      </div>
    </section>
  );
};

export default ContractInvoices;
