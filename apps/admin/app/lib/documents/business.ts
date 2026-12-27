import { type BusinessProfile, BusinessProfileSchema } from '@repo/core';
import { prisma } from '@repo/db';

/** Obvious stand-ins, so a draft can be previewed before Settings is filled in. */
const PLACEHOLDER_BUSINESS: BusinessProfile = {
  legalName: '[Legal name]',
  businessName: '[Business name]',
  mailingAddress: '[Mailing address]',
  email: '[Business email]',
  etransferEmail: '[E-transfer email]'
};

/** Who a draft comes from: the current settings. Sent documents use their stored copy instead. */
export const businessForDraft = async (): Promise<BusinessProfile> => {
  const row = await prisma.businessProfile.findUnique({ where: { id: 'default' } });
  return row ? BusinessProfileSchema.parse(row) : PLACEHOLDER_BUSINESS;
};
