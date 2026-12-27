import {
  type InvoiceKind,
  type InvoiceLine,
  type InvoiceStatus,
  lineTotalCents
} from '@repo/core/documents/invoice';
import { formatCents } from '@repo/core/documents/money';

export type InvoiceWarning = {
  message: string;
  /** Set when the deposit is paid but missing from this draft, so the editor can offer to add it. */
  takeOffDepositCents?: number;
};

type OtherInvoice = {
  status: InvoiceStatus;
  number: string | null;
  totalCents: number;
  lines: readonly InvoiceLine[];
};

export type WarningContext = {
  invoice: { kind: InvoiceKind; status: InvoiceStatus; lines: readonly InvoiceLine[] };
  contract: { void: boolean; depositCents: number };
  /** The contract's non-void deposit and balance invoices. */
  deposit: OtherInvoice | null;
  balance: OtherInvoice | null;
};

/** How much an invoice takes off for a deposit. Lines can be edited, so this goes by the wording. */
export const depositTakenOffCents = (lines: readonly InvoiceLine[]): number =>
  -lines
    .filter((line) => line.unitCents < 0 && /deposit/i.test(line.description))
    .reduce((sum, line) => sum + lineTotalCents(line), 0);

/**
 * Where a contract's deposit and balance invoices don't add up. Worked out each time an invoice
 * is shown, so a warning goes away once the deposit is marked paid or voided.
 */
export const invoiceWarnings = ({
  invoice,
  contract,
  deposit,
  balance
}: WarningContext): InvoiceWarning[] => {
  if (invoice.status !== 'DRAFT' && invoice.status !== 'ISSUED') return [];
  const warnings: InvoiceWarning[] = [];

  if (contract.void) warnings.push({ message: 'The contract for this invoice has been voided.' });

  if (invoice.kind === 'DEPOSIT' && balance && depositTakenOffCents(balance.lines) === 0) {
    warnings.push({
      message: `The balance invoice (${balance.number ?? 'a draft'}) doesn’t take this deposit off. Sending both as they are would charge the client twice for the deposit.`
    });
  }

  const takenOff = depositTakenOffCents(invoice.lines);
  // A copy of a balance invoice has kind OTHER but can still take a deposit off.
  if (invoice.kind === 'BALANCE' || (invoice.kind === 'OTHER' && takenOff > 0)) {
    if (deposit?.status === 'PAID') {
      if (takenOff === 0) {
        warnings.push({
          message: `The ${formatCents(deposit.totalCents)} deposit (${deposit.number}) has been paid but isn’t taken off this invoice.`,
          takeOffDepositCents: deposit.totalCents
        });
      } else if (takenOff !== deposit.totalCents) {
        warnings.push({
          message: `This invoice takes off ${formatCents(takenOff)} for the deposit, but ${formatCents(deposit.totalCents)} was paid (${deposit.number}).`
        });
      }
    } else if (deposit) {
      const name = deposit.number
        ? `The ${formatCents(deposit.totalCents)} deposit invoice (${deposit.number}) hasn’t been marked as paid`
        : `The ${formatCents(deposit.totalCents)} deposit invoice is still a draft`;
      warnings.push({
        message:
          takenOff > 0
            ? `${name}, but this invoice says the deposit was paid.`
            : `${name}, so this invoice charges the full amount. If the client has paid it, mark it as paid, then take it off here. If they’ll pay everything on this invoice, ${deposit.number ? 'void' : 'delete'} the deposit invoice so they aren’t charged twice.`
      });
    } else if (takenOff > 0) {
      warnings.push({
        message: `This invoice takes off ${formatCents(takenOff)} for a deposit, but there’s no deposit invoice for this contract.`
      });
    } else if (contract.depositCents > 0) {
      warnings.push({
        message: `The contract asks for a ${formatCents(contract.depositCents)} deposit, but there’s no deposit invoice for it, so this invoice charges the full amount. If the client paid a deposit another way, add a line that takes it off.`
      });
    }
  }

  return warnings;
};
