import { jsonError, jsonOk, parseJson } from '@repo/core';
import { z } from 'zod';

import { requireAdminSession } from '../../lib/auth';
import {
  createBlankInvoice,
  createInvoiceFromContract,
  duplicateInvoice,
  loadInvoiceOrThrow,
  withInvoiceErrors
} from '../../lib/invoices';

const CreateSchema = z.union([
  z.object({ duplicateOf: z.string().min(1) }).strict(),
  z
    .object({
      contractId: z.string().min(1),
      kind: z.enum(['DEPOSIT', 'BALANCE']),
      extraImages: z.number().int().min(0).max(1000).optional()
    })
    .strict(),
  z.object({}).strict()
]);

/**
 * Creates a draft: blank, from a contract, or a copy of another invoice. The result's `warnings`
 * say if a balance couldn't take the deposit off.
 */
export const POST = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const body = await parseJson(req, CreateSchema);
  if (!body.ok) return jsonError(body.error);
  const input = body.data;

  return withInvoiceErrors(async () => {
    let id: string;
    if ('duplicateOf' in input) {
      id = await duplicateInvoice(input.duplicateOf);
    } else if ('contractId' in input) {
      id = await createInvoiceFromContract({ ...input, extraImages: input.extraImages ?? 0 });
    } else {
      id = await createBlankInvoice();
    }
    return jsonOk(await loadInvoiceOrThrow(id), { status: 201 });
  });
};
