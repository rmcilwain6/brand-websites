import { z } from 'zod';

import { type BusinessProfile, BusinessProfileSchema } from './business';
import { type ContractDetails, contractTotals } from './contract';

/** Client components should import from '@repo/core/documents/invoice'. */
export const INVOICE_STATUSES = ['DRAFT', 'ISSUED', 'PAID', 'VOID'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_KINDS = ['DEPOSIT', 'BALANCE', 'OTHER'] as const;
export type InvoiceKind = (typeof INVOICE_KINDS)[number];

export const PAYMENT_METHODS = ['E_TRANSFER', 'CASH', 'CHEQUE', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Negative for a deposit already paid or a discount. */
const signedCents = z.number().int().min(-100_000_00).max(100_000_00);

export const InvoiceLineSchema = z.object({
  description: z.string().trim().max(300),
  quantity: z.number().int().min(1).max(1000).default(1),
  unitCents: signedCents
});
export type InvoiceLine = z.infer<typeof InvoiceLineSchema>;

export const lineTotalCents = (line: InvoiceLine): number => line.quantity * line.unitCents;
export const invoiceTotalCents = (lines: readonly InvoiceLine[]): number =>
  lines.reduce((sum, line) => sum + lineTotalCents(line), 0);

/** Everything printed on an invoice. Stored as it was when the invoice is issued. */
export const InvoiceDocumentSchema = z.object({
  number: z.string(),
  issuedOn: dateOnly,
  dueOn: dateOnly.nullable(),
  from: BusinessProfileSchema,
  /** One line per row. */
  billTo: z.string(),
  lines: z.array(InvoiceLineSchema),
  notes: z.string()
});
export type InvoiceDocument = z.infer<typeof InvoiceDocumentSchema>;

/** EAC-2027-001. Grows past three digits rather than wrapping. */
export const formatInvoiceNumber = (year: number, sequence: number): string =>
  `EAC-${year}-${String(sequence).padStart(3, '0')}`;

/** The calendar day in BC, so an invoice issued on New Year's Eve gets the right year. */
export const todayInBC = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Vancouver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);

export const billToFromContract = (d: ContractDetails): string =>
  [d.clientName, d.clientBusinessName, d.clientEmail].filter(Boolean).join('\n');

export const depositInvoiceLines = (d: ContractDetails): InvoiceLine[] => [
  {
    description: `${d.customDepositCents === null ? '50% deposit' : 'Deposit'} for photography session`,
    quantity: 1,
    unitCents: contractTotals(d).depositCents
  }
];

/**
 * The full price, any extra images, less the deposit. Pass the deposit actually invoiced;
 * 0 when there wasn't one.
 */
export const balanceInvoiceLines = (
  d: ContractDetails,
  options: { extraImages: number; depositCents: number }
): InvoiceLine[] => {
  const { discountCents } = contractTotals(d);
  const lines: InvoiceLine[] = d.priceLines.map((line) => ({
    description: line.label,
    quantity: 1,
    unitCents: line.amountCents
  }));
  if (discountCents > 0) {
    lines.push({ description: d.discount.label, quantity: 1, unitCents: -discountCents });
  }
  if (options.extraImages > 0) {
    lines.push({
      description: 'Additional images',
      quantity: options.extraImages,
      unitCents: d.extraImageCents
    });
  }
  if (options.depositCents > 0) {
    lines.push({ description: 'Deposit paid', quantity: 1, unitCents: -options.depositCents });
  }
  return lines;
};

/** What still has to be filled in before an invoice can be issued. */
export const invoiceProblems = (
  invoice: { billTo: string; lines: readonly InvoiceLine[] },
  business: BusinessProfile | null
): string[] => {
  const problems: string[] = [];
  if (!business) problems.push('Add your business details in Settings.');
  if (!invoice.billTo.trim()) problems.push('Who the invoice is for');
  if (invoice.lines.length === 0) problems.push('At least one line');
  if (invoice.lines.some((line) => !line.description)) {
    problems.push('A description for every line');
  }
  if (invoiceTotalCents(invoice.lines) < 0) problems.push('A total of $0 or more');
  return problems;
};
