import { createApiError, formatInvoiceNumber, jsonError, jsonOk, parseJson } from '@repo/core';
import { z } from 'zod';

import { requireAdminSession } from '../../lib/auth';
import {
  CounterTooLowError,
  loadInvoiceCounters,
  setInvoiceCounter
} from '../../lib/invoice-counters';

const CounterSchema = z
  .object({
    year: z.number().int().min(2020).max(2100),
    lastSequence: z.number().int().min(0).max(99_999)
  })
  .strict();

/** The last invoice number used, by year, newest year first. Always includes this year. */
export const GET = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  return jsonOk(await loadInvoiceCounters());
};

/** Sets the last number used in a year, for invoices sent by hand. */
export const PUT = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const result = await parseJson(req, CounterSchema);
  if (!result.ok) return jsonError(result.error);
  const { year, lastSequence } = result.data;

  try {
    return jsonOk(await setInvoiceCounter(year, lastSequence));
  } catch (error) {
    if (error instanceof CounterTooLowError) {
      return jsonError(
        createApiError(
          'CONFLICT',
          `${formatInvoiceNumber(year, error.highestIssued)} has already been used, so this can’t be lower than ${error.highestIssued}.`
        )
      );
    }
    console.error('[invoice-counters] Save failed', error);
    return jsonError(createApiError('INTERNAL', 'Unable to save the invoice number.'));
  }
};
