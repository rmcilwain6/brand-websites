import { formatCents, formatDateOnly, invoiceTotalCents, lineTotalCents } from '@repo/core';

import { PAYMENT_METHOD_LABELS } from '../../lib/invoice-labels';
import type { InvoiceView } from '../../lib/invoices';
import InvoiceActions from './InvoiceActions';
import { Warnings, isOverdue, sectionTitle } from './invoice-display';

/** What the client received, drawn from the copy stored when it was issued. */
const IssuedInvoice = ({ invoice, today }: { invoice: InvoiceView; today: string }) => {
  const { document } = invoice;
  if (!document) throw new Error('An issued invoice has no stored document.');
  const total = invoiceTotalCents(document.lines);

  return (
    <>
      <Warnings warnings={invoice.warnings} />

      {invoice.status === 'VOID' && (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          This invoice is void and nothing is owed on it. It keeps its number.
        </p>
      )}
      {invoice.status === 'PAID' && invoice.paidOn && invoice.paymentMethod && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Paid {formatDateOnly(invoice.paidOn)} by{' '}
          {PAYMENT_METHOD_LABELS[invoice.paymentMethod].toLowerCase()}.
        </p>
      )}

      <InvoiceActions
        id={invoice.id}
        number={document.number}
        status={invoice.status}
        updatedAt={invoice.updatedAt}
        today={today}
      />

      <section aria-label="Invoice details">
        <h2 className={sectionTitle}>What’s on the invoice</h2>
        <div className="rounded-lg border border-slate-200 bg-white p-5 text-sm text-slate-800 sm:p-6">
          <div className="grid gap-6 [overflow-wrap:anywhere] sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-slate-900">Bill to</h3>
              <p className="mt-1 whitespace-pre-line break-words">{document.billTo}</p>
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">From</h3>
              <p className="mt-1 whitespace-pre-line break-words">
                {[
                  document.from.businessName,
                  document.from.mailingAddress,
                  document.from.email
                ].join('\n')}
              </p>
            </div>
            <p>
              <span className="font-semibold text-slate-900">Issued</span>{' '}
              {formatDateOnly(document.issuedOn)}
            </p>
            {document.dueOn && (
              <p className={isOverdue(invoice, today) ? 'text-red-700' : ''}>
                <span className="font-semibold">Due</span> {formatDateOnly(document.dueOn)}
              </p>
            )}
          </div>

          <table className="mt-6 w-full border-t border-slate-200">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th scope="col" className="py-2 font-medium">
                  Description
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Qty
                </th>
                <th scope="col" className="hidden px-3 py-2 text-right font-medium sm:table-cell">
                  Price
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 border-y border-slate-100 tabular-nums">
              {document.lines.map((line, i) => (
                <tr key={i} className="align-top">
                  <td className="break-words py-2">{line.description}</td>
                  <td className="px-3 py-2 text-right">{line.quantity}</td>
                  <td className="hidden px-3 py-2 text-right sm:table-cell">
                    {formatCents(line.unitCents)}
                  </td>
                  <td className="py-2 text-right">{formatCents(lineTotalCents(line))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="flex justify-between py-3 text-base font-semibold text-slate-900">
            <span>Total</span>
            <span className="tabular-nums">{formatCents(total)}</span>
          </p>
          {document.notes && (
            <p className="mt-2 whitespace-pre-line break-words border-t border-slate-200 pt-4">
              {document.notes}
            </p>
          )}
        </div>
      </section>
    </>
  );
};

export default IssuedInvoice;
