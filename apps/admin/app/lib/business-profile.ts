import { type BusinessProfile, BusinessProfileSchema } from '@repo/core';
import { prisma } from '@repo/db';

/** The one BusinessProfile row's id. */
export const BUSINESS_PROFILE_ID = 'default';

/** The saved business details, or null until they've been entered in Settings. */
export const loadBusinessProfile = async (): Promise<BusinessProfile | null> => {
  const row = await prisma.businessProfile.findUnique({ where: { id: BUSINESS_PROFILE_ID } });
  return row && BusinessProfileSchema.parse(row);
};
