import { z } from 'zod';

import { createApiError } from './errors';
import type { ApiError } from './types';

export const parseJson = async <T>(
  req: Request,
  // Input left open so T is the parsed type, with defaults and transforms applied.
  schema: z.ZodType<T, z.ZodTypeDef, unknown>
): Promise<{ ok: true; data: T } | { ok: false; error: ApiError }> => {
  let body: unknown;

  try {
    body = await req.json();
  } catch (error) {
    return {
      ok: false,
      error: createApiError(
        'VALIDATION_ERROR',
        'Invalid JSON payload.',
        error instanceof Error ? error.message : error
      )
    };
  }

  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return {
      ok: false,
      error: createApiError(
        'VALIDATION_ERROR',
        'Request body validation failed.',
        parsed.error.issues
      )
    };
  }

  return { ok: true, data: parsed.data };
};
