import {
  createApiError,
  type InvoiceDocument,
  InvoiceDocumentSchema,
  InvoiceLineSchema,
  jsonError
} from '@repo/core';
import { prisma } from '@repo/db';

import { requireAdminSession } from '../../../../lib/auth';
import {
  businessForDraft,
  pdfFilename,
  pdfResponse,
  renderInvoicePdf
} from '../../../../lib/documents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const unreadable = () =>
  jsonError(createApiError('INTERNAL', "This invoice's saved copy can't be read."));

/** `@db.Date` columns come back as midnight UTC. */
const dateOnly = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null;

/** Shows the invoice in the browser. ?download=1 saves it. */
export const GET = async (
  req: Request,
  { params }: { params: { id: string } }
): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const row = await prisma.invoice.findUnique({ where: { id: params.id } });
  if (!row) return jsonError(createApiError('NOT_FOUND', 'Invoice not found.'));

  // Once issued, only the stored copy counts, whatever Settings say now.
  const draft = row.document === null;
  let invoice: InvoiceDocument;
  if (draft) {
    const lines = InvoiceLineSchema.array().safeParse(row.lines);
    if (!lines.success) return unreadable();
    invoice = {
      number: '',
      issuedOn: dateOnly(row.issuedOn) ?? '',
      dueOn: dateOnly(row.dueOn),
      from: await businessForDraft(),
      billTo: row.billTo,
      lines: lines.data,
      notes: row.notes
    };
  } else {
    const stored = InvoiceDocumentSchema.safeParse(row.document);
    if (!stored.success) return unreadable();
    invoice = stored.data;
  }

  const isVoid = row.status === 'VOID';
  const pdf = await renderInvoicePdf(invoice, { draft, void: isVoid });
  const filename = draft
    ? pdfFilename('Invoice', row.clientName, 'DRAFT')
    : pdfFilename(invoice.number, 'Invoice', isVoid && 'VOID');
  return pdfResponse(req, pdf, filename);
};
