import { BusinessProfileSchema, createApiError, jsonError, jsonOk, parseJson } from '@repo/core';
import { prisma } from '@repo/db';

import { requireAdminSession } from '../../lib/auth';
import { BUSINESS_PROFILE_ID, loadBusinessProfile } from '../../lib/business-profile';

/** The business details, or null when they haven't been entered yet. */
export const GET = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  return jsonOk(await loadBusinessProfile());
};

export const PUT = async (req: Request): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const result = await parseJson(req, BusinessProfileSchema);
  if (!result.ok) return jsonError(result.error);

  try {
    await prisma.businessProfile.upsert({
      where: { id: BUSINESS_PROFILE_ID },
      create: { id: BUSINESS_PROFILE_ID, ...result.data },
      update: result.data
    });
  } catch {
    // The error could quote the address, so it isn't logged.
    console.error('[business-profile] Save failed');
    return jsonError(createApiError('INTERNAL', 'Unable to save the business details.'));
  }
  return jsonOk(result.data);
};
