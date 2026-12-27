import {
  buildContractDocument,
  type BusinessProfile,
  CONTRACT_WORDING_VERSION,
  type ContractDetails,
  ContractDetailsSchema,
  type ContractStatus,
  contractTotals
} from '@repo/core';
import type { Prisma } from '@repo/db';

/** Which statuses a contract can move to. Nothing else is allowed. */
const TRANSITIONS: Record<ContractStatus, readonly ContractStatus[]> = {
  DRAFT: ['SENT'],
  SENT: ['SIGNED', 'VOID'],
  SIGNED: ['VOID'],
  VOID: []
};
export const canMoveContract = (from: ContractStatus, to: ContractStatus): boolean =>
  TRANSITIONS[from].includes(to);

/** False for "2027-02-31", which the schema's pattern lets through. */
export const isRealDate = (value: string): boolean => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/** Reads stored details. Fields added since it was saved get their defaults. */
export const readContractDetails = (details: Prisma.JsonValue): ContractDetails =>
  ContractDetailsSchema.parse(details);

/** The details plus the columns copied from them, with totals worked out here. */
export const contractDetailsColumns = (details: ContractDetails) => {
  const { totalCents, depositCents } = contractTotals(details);
  return {
    details,
    clientName: details.clientName,
    clientEmail: details.clientEmail,
    sessionDate: details.sessionDate ? new Date(`${details.sessionDate}T00:00:00Z`) : null,
    totalCents,
    depositCents
  };
};

/** What marking a contract sent stores, so later changes can't alter what the client received. */
export const frozenContractColumns = (
  details: ContractDetails,
  business: BusinessProfile,
  now: Date
) => ({
  ...contractDetailsColumns(details),
  status: 'SENT' as const,
  document: buildContractDocument(details, business),
  business,
  wordingVersion: CONTRACT_WORDING_VERSION,
  sentAt: now
});
