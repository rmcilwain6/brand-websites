import { type InvoiceLine, lineTotalCents } from '@repo/core/documents/invoice';

import { centsToDollars, parseDollars } from '../../lib/money-input';

export type LineInput = { key: string; description: string; quantity: string; price: string };

export type InvoiceForm = {
  clientName: string;
  billTo: string;
  lines: LineInput[];
  notes: string;
  /** YYYY-MM-DD, or '' for none. */
  dueOn: string;
};

/** What the API saves. */
export type InvoiceFields = {
  clientName: string;
  billTo: string;
  lines: InvoiceLine[];
  notes: string;
  dueOn: string | null;
};

export const newLine = (line?: InvoiceLine): LineInput => ({
  key: Math.random().toString(36).slice(2),
  description: line?.description ?? '',
  quantity: String(line?.quantity ?? 1),
  price: line ? centsToDollars(line.unitCents) : ''
});

export const toForm = (invoice: InvoiceFields): InvoiceForm => ({
  clientName: invoice.clientName,
  billTo: invoice.billTo,
  lines: invoice.lines.length > 0 ? invoice.lines.map(newLine) : [newLine()],
  notes: invoice.notes,
  dueOn: invoice.dueOn ?? ''
});

export type ReadLine = {
  /** Nothing typed yet, so it's left out of what gets saved. */
  blank: boolean;
  quantity: number | null;
  /** Null when what's typed isn't an amount. An empty price counts as 0 and `missingPrice`. */
  unitCents: number | null;
  missingPrice: boolean;
  totalCents: number | null;
};

export const readLine = (line: LineInput): ReadLine => {
  const priceText = line.price.trim();
  const quantityText = line.quantity.trim();
  const quantity =
    /^\d{1,4}$/.test(quantityText) && Number(quantityText) >= 1 && Number(quantityText) <= 1000
      ? Number(quantityText)
      : null;
  const unitCents = priceText ? parseDollars(priceText) : 0;
  return {
    blank: !line.description.trim() && !priceText,
    quantity,
    unitCents,
    missingPrice: !priceText,
    totalCents:
      quantity === null || unitCents === null
        ? null
        : lineTotalCents({ description: '', quantity, unitCents })
  };
};

/** The form as API fields, or null while a quantity or price can't be read. */
export const readForm = (form: InvoiceForm): InvoiceFields | null => {
  const lines: InvoiceLine[] = [];
  for (const input of form.lines) {
    const { blank, quantity, unitCents } = readLine(input);
    if (blank) continue;
    if (quantity === null || unitCents === null) return null;
    lines.push({ description: input.description.trim(), quantity, unitCents });
  }
  return {
    clientName: form.clientName.trim(),
    billTo: form.billTo.trim(),
    lines,
    notes: form.notes.trim(),
    dueOn: form.dueOn || null
  };
};
