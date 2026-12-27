import { formatCents, formatDateOnly, todayInBC } from '@repo/core';
import { type Prisma, prisma } from '@repo/db';
import Link from 'next/link';

import { fromDbDate, toDbDate, yearOf } from '../lib/invoice-dates';
import { INVOICE_KIND_LABELS } from '../lib/invoice-labels';
import { compareInvoiceNumbers } from '../lib/invoice-order';
import { requireAdminPage } from '../lib/require-admin-page';
import {
  InvoiceStatusBadge,
  focusRing,
  inputCls,
  isOverdue,
  secondaryButton
} from './components/invoice-display';
import NewInvoiceButton from './components/NewInvoiceButton';

export const dynamic = 'force-dynamic';

const FILTERS = [
  { key: 'all', label: 'All', where: {} },
  { key: 'unpaid', label: 'Unpaid', where: { status: 'ISSUED' } },
  { key: 'paid', label: 'Paid', where: { status: 'PAID' } },
  { key: 'drafts', label: 'Drafts', where: { status: 'DRAFT' } },
  { key: 'void', label: 'Void', where: { status: 'VOID' } }
] satisfies { key: string; label: string; where: Prisma.InvoiceWhereInput }[];

const columns = 'md:grid md:grid-cols-[8rem_minmax(0,1fr)_5rem_7.5rem_8.5rem_8.5rem_5rem] md:gap-4';

const InvoicesPage = async ({ searchParams }: { searchParams: { show?: string } }) => {
  requireAdminPage();

  const today = todayInBC();
  const thisYear = yearOf(today);
  const filter = FILTERS.find((f) => f.key === searchParams.show) ?? FILTERS[0];

  const [rows, unpaid, overdueCount, paid, oldest] = await Promise.all([
    prisma.invoice.findMany({ where: filter.where, orderBy: { createdAt: 'desc' } }),
    prisma.invoice.aggregate({
      where: { status: 'ISSUED' },
      _sum: { totalCents: true },
      _count: true
    }),
    prisma.invoice.count({ where: { status: 'ISSUED', dueOn: { lt: toDbDate(today) } } }),
    prisma.invoice.aggregate({
      where: {
        status: 'PAID',
        paidOn: { gte: toDbDate(`${thisYear}-01-01`), lte: toDbDate(`${thisYear}-12-31`) }
      },
      _sum: { totalCents: true },
      _count: true
    }),
    prisma.invoice.aggregate({ _min: { issuedOn: true } })
  ]);

  // Drafts first (newest first), then by number, highest first.
  const invoices = rows
    .map((row) => ({ ...row, dueOn: fromDbDate(row.dueOn), issuedOn: fromDbDate(row.issuedOn) }))
    .sort((a, b) => {
      if (!a.number || !b.number) return Number(!!a.number) - Number(!!b.number);
      return compareInvoiceNumbers(b.number, a.number);
    });

  const firstYear = Math.min(thisYear, yearOf(fromDbDate(oldest._min.issuedOn) ?? today));
  const exportYears = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i);

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 sm:py-16">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Invoices</h1>
          <p className="mt-1 text-sm text-slate-500">
            {invoices.length} {invoices.length === 1 ? 'invoice' : 'invoices'}
            {filter.key === 'all' ? '' : ' matching the filter'}
          </p>
        </div>
        <NewInvoiceButton />
      </header>

      <dl className="grid gap-4 sm:grid-cols-2">
        <Total
          label="Unpaid"
          cents={unpaid._sum.totalCents ?? 0}
          count={unpaid._count}
          note={overdueCount > 0 ? `${overdueCount} overdue` : undefined}
        />
        <Total
          label={`Paid in ${thisYear}`}
          cents={paid._sum.totalCents ?? 0}
          count={paid._count}
        />
      </dl>

      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <nav aria-label="Filter invoices" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={f.key === 'all' ? '/invoices' : `/invoices?show=${f.key}`}
              aria-current={f.key === filter.key ? 'page' : undefined}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${focusRing} ${
                f.key === filter.key
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form action="/api/invoices/export" className="flex items-center gap-2">
          <select name="year" aria-label="Year to export" className={`${inputCls} !w-24`}>
            {exportYears.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
          <button type="submit" className={secondaryButton}>
            Export CSV
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        {invoices.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500">
            {filter.key === 'all' ? 'No invoices yet.' : 'No invoices match this filter.'}
          </p>
        ) : (
          <>
            <div
              aria-hidden="true"
              className={`hidden border-b border-slate-200 px-6 py-3 text-xs font-semibold text-slate-500 ${columns}`}
            >
              <span>Number</span>
              <span>Client</span>
              <span>Kind</span>
              <span className="pr-3 text-right">Total</span>
              <span>Issued</span>
              <span>Due</span>
              <span>Status</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {invoices.map((invoice) => {
                const overdue = isOverdue(invoice, today);
                return (
                  <li
                    key={invoice.id}
                    className={`relative px-4 py-4 text-sm text-slate-700 hover:bg-slate-50 sm:px-6 md:items-center ${columns} ${
                      overdue ? 'bg-red-50/60' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 md:contents">
                      {/* The link covers the whole row. */}
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="whitespace-nowrap rounded font-semibold text-slate-900 after:absolute after:inset-0 hover:text-indigo-600 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-indigo-500"
                      >
                        {invoice.number ?? 'Draft'}
                      </Link>
                      <span className="md:hidden">
                        <InvoiceStatusBadge status={invoice.status} overdue={overdue} />
                      </span>
                    </div>
                    <p className="mt-1 truncate md:mt-0">
                      {invoice.clientName || invoice.billTo.split('\n')[0] || (
                        <span className="text-slate-500">No client yet</span>
                      )}
                    </p>
                    <p className="mt-1 text-slate-500 md:mt-0 md:text-slate-700">
                      {INVOICE_KIND_LABELS[invoice.kind]}
                    </p>
                    <p
                      className={`mt-1 font-medium tabular-nums md:mt-0 md:pr-3 md:text-right ${
                        invoice.status === 'VOID' ? 'text-slate-500 line-through' : 'text-slate-900'
                      }`}
                    >
                      {formatCents(invoice.totalCents)}
                    </p>
                    <DateCell label="Issued" value={invoice.issuedOn} />
                    <DateCell label="Due" value={invoice.dueOn} overdue={overdue} />
                    <p className="hidden md:block">
                      <InvoiceStatusBadge status={invoice.status} overdue={overdue} />
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </main>
  );
};

const Total = ({
  label,
  cents,
  count,
  note
}: {
  label: string;
  cents: number;
  count: number;
  note?: string;
}) => (
  <div className="rounded-lg border border-slate-200 bg-white px-5 py-4">
    <dt className="text-sm text-slate-500">{label}</dt>
    <dd className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
      {formatCents(cents)}
    </dd>
    <dd className="mt-1 text-xs text-slate-500">
      {count} {count === 1 ? 'invoice' : 'invoices'}
      {note && <span className="font-medium text-red-700"> · {note}</span>}
    </dd>
  </div>
);

const DateCell = ({
  label,
  value,
  overdue = false
}: {
  label: string;
  value: string | null;
  overdue?: boolean;
}) => (
  <p
    className={`mt-1 md:mt-0 ${value ? '' : 'hidden md:block'} ${overdue ? 'font-medium text-red-700' : ''}`}
  >
    <span className="text-slate-500 md:sr-only">{label} </span>
    {value ? formatDateOnly(value) : <span aria-hidden="true">–</span>}
  </p>
);

export default InvoicesPage;
