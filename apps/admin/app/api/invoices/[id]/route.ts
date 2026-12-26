import {
  InvoiceLineSchema,
  PAYMENT_METHODS,
  invoiceTotalCents,
  jsonError,
  jsonOk,
  parseJson,
  todayInBC
} from '@repo/core';
import { type Prisma, prisma } from '@repo/db';
import { z } from 'zod';

import { requireAdminSession } from '../../../lib/auth';
import { DateOnlySchema, toDbDate, yearOf } from '../../../lib/invoice-dates';
import {
  CHANGED_ELSEWHERE,
  InvoiceError,
  MAX_TOTAL_CENTS,
  issueInvoice,
  loadInvoiceOrThrow,
  refusal,
  withInvoiceErrors
} from '../../../lib/invoices';

type Context = { params: { id: string } };

const FieldsSchema = z
  .object({
    clientName: z.string().trim().max(200),
    billTo: z.string().trim().max(1000),
    lines: z
      .array(InvoiceLineSchema)
      .max(50)
      .refine((lines) => Math.abs(invoiceTotalCents(lines)) <= MAX_TOTAL_CENTS, {
        message: 'The total is too large.'
      }),
    notes: z.string().trim().max(2000),
    dueOn: DateOnlySchema.nullable()
  })
  .partial()
  .strict();

/** Optional everywhere: refuses the change if the invoice was saved since. */
const expectedUpdatedAt = z.string().datetime().optional();

const PatchSchema = z.union([
  z.object({ fields: FieldsSchema, expectedUpdatedAt }).strict(),
  z
    .object({
      status: z.literal('ISSUED'),
      issuedOn: DateOnlySchema.optional(),
      expectedUpdatedAt
    })
    .strict(),
  z
    .object({
      status: z.literal('PAID'),
      paidOn: DateOnlySchema.optional(),
      paymentMethod: z.enum(PAYMENT_METHODS),
      expectedUpdatedAt
    })
    .strict(),
  z.object({ status: z.literal('VOID'), expectedUpdatedAt }).strict()
]);
type PatchBody = z.infer<typeof PatchSchema>;

export const GET = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  return withInvoiceErrors(async () => jsonOk(await loadInvoiceOrThrow(params.id)));
};

/** Updates the invoice only if it's still in `from`, and unchanged when the caller asks for that. */
const guardedUpdate = async (
  id: string,
  from: 'DRAFT' | 'ISSUED' | 'PAID',
  expected: string | undefined,
  data: Prisma.InvoiceUncheckedUpdateManyInput
): Promise<void> => {
  const { count } = await prisma.invoice.updateMany({
    where: { id, status: from, ...(expected && { updatedAt: new Date(expected) }) },
    data
  });
  if (count === 0) throw await refusal(id, CHANGED_ELSEWHERE);
};

const patchInvoice = async (id: string, body: PatchBody): Promise<void> => {
  const current = await prisma.invoice.findUnique({ where: { id }, select: { status: true } });
  if (!current) throw new InvoiceError('NOT_FOUND', 'Invoice not found.');
  const { status } = current;
  const expected = body.expectedUpdatedAt;

  if ('fields' in body) {
    if (status !== 'DRAFT') {
      throw new InvoiceError(
        'CONFLICT',
        'An issued invoice can’t be edited. Void it and duplicate it instead.'
      );
    }
    const { lines, dueOn, ...text } = body.fields;
    return guardedUpdate(id, 'DRAFT', expected, {
      ...text,
      ...(lines && { lines, totalCents: invoiceTotalCents(lines) }),
      ...(dueOn !== undefined && { dueOn: dueOn && toDbDate(dueOn) })
    });
  }

  const today = todayInBC();

  if (body.status === 'ISSUED' && status === 'DRAFT') {
    const issuedOn = body.issuedOn ?? today;
    // A mistyped year would otherwise start numbering for that year.
    if (issuedOn > today || yearOf(issuedOn) < yearOf(today) - 1) {
      throw new InvoiceError(
        'VALIDATION_ERROR',
        `The issue date has to be between January 1, ${yearOf(today) - 1} and today.`
      );
    }
    return issueInvoice({ id, issuedOn, expectedUpdatedAt: expected });
  }

  // Undoing a payment. A request to issue on a given date is never meant as one.
  if (body.status === 'ISSUED' && status === 'PAID' && !body.issuedOn) {
    return guardedUpdate(id, 'PAID', expected, {
      status: 'ISSUED',
      paidOn: null,
      paymentMethod: null
    });
  }

  if (body.status === 'PAID' && status === 'ISSUED') {
    const paidOn = body.paidOn ?? today;
    if (paidOn > today) {
      throw new InvoiceError('VALIDATION_ERROR', 'The payment date can’t be in the future.');
    }
    return guardedUpdate(id, 'ISSUED', expected, {
      status: 'PAID',
      paidOn: toDbDate(paidOn),
      paymentMethod: body.paymentMethod
    });
  }

  if (body.status === 'VOID' && status === 'ISSUED') {
    return guardedUpdate(id, 'ISSUED', expected, { status: 'VOID', voidedAt: new Date() });
  }

  if (status === body.status) {
    throw new InvoiceError(
      'CONFLICT',
      `This invoice has already been ${status === 'PAID' ? 'marked as paid' : status === 'VOID' ? 'voided' : 'issued'}.`
    );
  }
  throw new InvoiceError(
    'CONFLICT',
    status === 'PAID' && body.status === 'VOID'
      ? 'Undo the payment before voiding this invoice.'
      : `This invoice is ${status.toLowerCase()}, so it can’t be changed to ${body.status.toLowerCase()}.`
  );
};

/**
 * `{ fields }` edits a draft. `{ status }` moves it along: DRAFT to ISSUED to PAID, PAID back to
 * ISSUED, or ISSUED to VOID.
 */
export const PATCH = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const body = await parseJson(req, PatchSchema as z.ZodType<PatchBody>);
  if (!body.ok) return jsonError(body.error);

  return withInvoiceErrors(async () => {
    await patchInvoice(params.id, body.data);
    return jsonOk(await loadInvoiceOrThrow(params.id));
  });
};

/** Drafts only. Anything with a number is kept. */
export const DELETE = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  return withInvoiceErrors(async () => {
    const { count } = await prisma.invoice.deleteMany({
      where: { id: params.id, status: 'DRAFT' }
    });
    if (count === 0) throw await refusal(params.id, 'Only a draft can be deleted.');
    return jsonOk({ id: params.id });
  });
};
