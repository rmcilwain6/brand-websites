import type {
  InvoiceKind,
  InvoiceLine,
  InvoiceStatus,
  PaymentMethod
} from '@repo/core/documents/invoice';

import {
  INVOICE_KIND_LABELS,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS
} from './invoice-labels';
import { centsToDollars } from './money-input';

export type InvoiceCsvRow = {
  number: string;
  issuedOn: string;
  clientName: string;
  kind: InvoiceKind;
  lines: readonly InvoiceLine[];
  totalCents: number;
  status: InvoiceStatus;
  paidOn: string | null;
  paymentMethod: PaymentMethod | null;
};

const HEADER = [
  'Number',
  'Issue date',
  'Client',
  'Kind',
  'Description',
  'Total (CAD; void invoices count as 0)',
  'Voided amount (CAD; not owed, leave out of sums)',
  'Status',
  'Paid date',
  'Payment method'
];

/**
 * Text for one cell. A leading apostrophe stops a spreadsheet running text that starts with
 * = + - @ or a tab as a formula, including after spaces.
 */
export const csvText = (value: string): string => {
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return /[",\r\n\t']|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const describeLine = (line: InvoiceLine): string =>
  line.quantity === 1 ? line.description : `${line.description} x ${line.quantity}`;

export const invoicesCsv = (rows: readonly InvoiceCsvRow[]): string => {
  const records = rows.map((row) => {
    const isVoid = row.status === 'VOID';
    return [
      csvText(row.number),
      row.issuedOn,
      csvText(row.clientName),
      INVOICE_KIND_LABELS[row.kind],
      csvText(row.lines.map(describeLine).join('; ')),
      // Amounts are written as plain numbers, so they can be added up.
      centsToDollars(isVoid ? 0 : row.totalCents),
      centsToDollars(isVoid ? row.totalCents : 0),
      INVOICE_STATUS_LABELS[row.status],
      row.paidOn ?? '',
      row.paymentMethod ? PAYMENT_METHOD_LABELS[row.paymentMethod] : ''
    ];
  });
  // The byte order mark makes Excel read accents correctly.
  return `\uFEFF${[HEADER.map(csvText), ...records].map((r) => `${r.join(',')}\r\n`).join('')}`;
};
