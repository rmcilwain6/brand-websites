import { formatDateOnly, todayInBC } from '@repo/core';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { INVOICE_KIND_LABELS } from '../../lib/invoice-labels';
import { loadBusinessProfile, loadInvoice } from '../../lib/invoices';
import { requireAdminPage } from '../../lib/require-admin-page';
import InvoiceEditor from '../components/InvoiceEditor';
import IssuedInvoice from '../components/IssuedInvoice';
import { InvoiceStatusBadge, focusRing, isOverdue } from '../components/invoice-display';

export const dynamic = 'force-dynamic';

const InvoicePage = async ({ params }: { params: { id: string } }) => {
  requireAdminPage();

  const [invoice, business] = await Promise.all([loadInvoice(params.id), loadBusinessProfile()]);
  if (!invoice) notFound();

  const today = todayInBC();
  const isDraft = invoice.status === 'DRAFT';

  return (
    <main
      className={`mx-auto flex min-h-screen flex-col gap-8 px-4 py-10 sm:px-6 sm:py-16 ${isDraft ? 'max-w-7xl' : 'max-w-3xl'}`}
    >
      <header>
        <Link
          href="/invoices"
          className={`rounded text-sm text-slate-500 hover:text-slate-700 ${focusRing}`}
        >
          ← Back to invoices
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold text-slate-900">
            {invoice.number ?? 'Draft invoice'}
          </h1>
          <InvoiceStatusBadge status={invoice.status} overdue={isOverdue(invoice, today)} />
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {INVOICE_KIND_LABELS[invoice.kind]}
          {invoice.issuedOn && ` · issued ${formatDateOnly(invoice.issuedOn)}`}
          {invoice.contract && (
            <>
              {' · '}
              <Link
                href={`/contracts/${invoice.contract.id}`}
                className={`rounded text-indigo-600 hover:text-indigo-500 ${focusRing}`}
              >
                Contract for {invoice.contract.clientName || 'this client'}
              </Link>
            </>
          )}
        </p>
      </header>

      {isDraft ? (
        <InvoiceEditor key={invoice.id} invoice={invoice} business={business} today={today} />
      ) : (
        <IssuedInvoice invoice={invoice} today={today} />
      )}
    </main>
  );
};

export default InvoicePage;
