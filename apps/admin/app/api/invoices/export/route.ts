import { createApiError, jsonError } from '@repo/core';
import { prisma } from '@repo/db';

import { requireAdminSession } from '../../../lib/auth';
import { invoicesCsv } from '../../../lib/invoice-csv';
import { fromDbDate, toDbDate } from '../../../lib/invoice-dates';
import { compareInvoiceNumbers } from '../../../lib/invoice-order';
import { parseLines, withInvoiceErrors } from '../../../lib/invoices';

/** Issued, paid and void invoices with an issue date in `?year=`, as a CSV file. */
export const GET = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const year = new URL(req.url).searchParams.get('year') ?? '';
  if (!/^20\d{2}$/.test(year)) {
    return jsonError(createApiError('VALIDATION_ERROR', 'Choose a year, such as ?year=2027.'));
  }

  return withInvoiceErrors(async () => {
    const invoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['ISSUED', 'PAID', 'VOID'] },
        issuedOn: { gte: toDbDate(`${year}-01-01`), lte: toDbDate(`${year}-12-31`) }
      }
    });
    const rows = invoices
      .map((invoice) => ({
        ...invoice,
        number: invoice.number ?? '',
        clientName: invoice.clientName || invoice.billTo.split('\n')[0],
        issuedOn: fromDbDate(invoice.issuedOn) ?? '',
        paidOn: fromDbDate(invoice.paidOn),
        lines: parseLines(invoice.lines)
      }))
      .sort((a, b) => compareInvoiceNumbers(a.number, b.number));

    return new Response(invoicesCsv(rows), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="invoices-${year}.csv"`,
        'Cache-Control': 'private, no-store'
      }
    });
  });
};
