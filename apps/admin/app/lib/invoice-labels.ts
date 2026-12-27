import type { InvoiceKind, InvoiceStatus, PaymentMethod } from '@repo/core/documents/invoice';

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: 'Draft',
  ISSUED: 'Issued',
  PAID: 'Paid',
  VOID: 'Void'
};

export const INVOICE_KIND_LABELS: Record<InvoiceKind, string> = {
  DEPOSIT: 'Deposit',
  BALANCE: 'Balance',
  OTHER: 'Other'
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  E_TRANSFER: 'E-transfer',
  CASH: 'Cash',
  CHEQUE: 'Cheque',
  OTHER: 'Other'
};
