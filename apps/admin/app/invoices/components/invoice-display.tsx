import type { InvoiceStatus } from '@repo/core/documents/invoice';

import { INVOICE_STATUS_LABELS } from '../../lib/invoice-labels';
import type { InvoiceWarning } from '../../lib/invoice-warnings';

export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

export const primaryButton = `rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 ${focusRing}`;
export const secondaryButton = `rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 ${focusRing}`;
export const dangerButton = `rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 ${focusRing}`;

export const inputCls =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 aria-[invalid=true]:border-red-500';

export const sectionTitle = 'mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500';

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  ISSUED: 'bg-amber-100 text-amber-800',
  PAID: 'bg-emerald-100 text-emerald-800',
  VOID: 'bg-slate-200 text-slate-600'
};

export const InvoiceStatusBadge = ({
  status,
  overdue = false
}: {
  status: InvoiceStatus;
  overdue?: boolean;
}) => (
  <span
    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
      overdue ? 'bg-red-100 text-red-800' : STATUS_STYLES[status]
    }`}
  >
    {overdue ? 'Overdue' : INVOICE_STATUS_LABELS[status]}
  </span>
);

/** Past its due date and still unpaid. Both are YYYY-MM-DD, `today` being the day in BC. */
export const isOverdue = (
  invoice: { status: InvoiceStatus; dueOn: string | null },
  today: string
): boolean => invoice.status === 'ISSUED' && invoice.dueOn !== null && invoice.dueOn < today;

export const Warnings = ({
  warnings,
  onTakeOffDeposit
}: {
  warnings: readonly InvoiceWarning[];
  onTakeOffDeposit?: (cents: number) => void;
}) =>
  warnings.length === 0 ? null : (
    <ul className="space-y-2">
      {warnings.map(({ message, takeOffDepositCents }) => (
        <li
          key={message}
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <span className="font-semibold">Check this: </span>
          {message}
          {takeOffDepositCents !== undefined && onTakeOffDeposit && (
            <button
              type="button"
              onClick={() => onTakeOffDeposit(takeOffDepositCents)}
              className={`mt-2 block rounded font-semibold text-amber-900 underline ${focusRing}`}
            >
              Take the deposit off
            </button>
          )}
        </li>
      ))}
    </ul>
  );
