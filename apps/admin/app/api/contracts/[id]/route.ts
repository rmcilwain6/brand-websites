import {
  CONTRACT_STATUSES,
  type ContractDetails,
  ContractDetailsSchema,
  contractProblems,
  type ContractStatus,
  createApiError,
  jsonError,
  jsonOk,
  parseJson
} from '@repo/core';
import { type Contract, PrismaClientKnownRequestError, prisma } from '@repo/db';
import { z } from 'zod';

import { requireAdminSession } from '../../../lib/auth';
import { loadBusinessProfile } from '../../../lib/business-profile';
import {
  canMoveContract,
  contractDetailsColumns,
  frozenContractColumns,
  isRealDate,
  readContractDetails
} from '../../../lib/contracts';
import { unprintableProblem } from '../../../lib/documents/font-coverage';

type Context = { params: { id: string } };

const DetailsInputSchema = ContractDetailsSchema.superRefine((details, ctx) => {
  for (const key of ['agreementDate', 'sessionDate'] as const) {
    if (details[key] && !isRealDate(details[key])) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Not a real date.' });
    }
  }
});

const ContractPatchSchema = z
  .object({
    details: DetailsInputSchema.optional(),
    status: z.enum(CONTRACT_STATUSES).optional(),
    /** The version these changes are based on. Refused if it has been saved since. */
    updatedAt: z.string().datetime().optional()
  })
  .strict()
  .refine((body) => (body.details === undefined) !== (body.status === undefined), {
    message: 'Send either details or status.'
  });

const notFound = () => jsonError(createApiError('NOT_FOUND', 'Contract not found.'));
const conflict = (message: string) => jsonError(createApiError('CONFLICT', message));
const changedElsewhere = () =>
  conflict('This contract was changed somewhere else. Reload the page to see the latest version.');

export const GET = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const contract = await prisma.contract.findUnique({ where: { id: params.id } });
  return contract ? jsonOk(contract) : notFound();
};

/**
 * Writes only if the contract is still exactly as it was read, so two requests at once can't
 * freeze old text, edit a sent contract, or overwrite each other.
 */
const updateUnchanged = async (
  contract: Contract,
  data: Parameters<typeof prisma.contract.updateMany>[0]['data']
): Promise<Response> => {
  const { count } = await prisma.contract.updateMany({
    where: { id: contract.id, status: contract.status, updatedAt: contract.updatedAt },
    data
  });
  if (count === 0) return changedElsewhere();
  return jsonOk(await prisma.contract.findUnique({ where: { id: contract.id } }));
};

const saveDetails = async (contract: Contract, details: ContractDetails): Promise<Response> => {
  if (contract.status !== 'DRAFT') {
    return conflict('Only a draft can be edited. Duplicate this contract to make changes.');
  }
  return updateUnchanged(contract, contractDetailsColumns(details));
};

const changeStatus = async (contract: Contract, status: ContractStatus): Promise<Response> => {
  if (!canMoveContract(contract.status, status)) {
    return conflict(
      `A ${contract.status.toLowerCase()} contract can’t be changed to ${status.toLowerCase()}.`
    );
  }
  const now = new Date();
  if (status === 'SIGNED') return updateUnchanged(contract, { status, signedAt: now });
  if (status === 'VOID') return updateUnchanged(contract, { status, voidedAt: now });

  const details = readContractDetails(contract.details);
  const business = await loadBusinessProfile();
  const problems = contractProblems(details, business);
  if (problems.length > 0 || !business) {
    return jsonError(
      createApiError('VALIDATION_ERROR', 'Some details are still missing.', { problems })
    );
  }
  const frozen = frozenContractColumns(details, business, now);
  const unprintable = unprintableProblem([frozen.document, details]);
  if (unprintable) {
    return jsonError(
      createApiError('VALIDATION_ERROR', `${unprintable}.`, { problems: [unprintable] })
    );
  }
  return updateUnchanged(contract, frozen);
};

/** `{ details }` edits a draft. `{ status }` moves it along; marking it sent freezes the text. */
export const PATCH = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const result = await parseJson(req, ContractPatchSchema);
  if (!result.ok) return jsonError(result.error);
  const { details, status, updatedAt } = result.data;

  const contract = await prisma.contract.findUnique({ where: { id: params.id } });
  if (!contract) return notFound();
  if (updatedAt && updatedAt !== contract.updatedAt.toISOString()) return changedElsewhere();

  if (details) return saveDetails(contract, details);
  return changeStatus(contract, status!);
};

/** Drafts only, and never one with an invoice. */
export const DELETE = async (req: Request, { params }: Context): Promise<Response> => {
  const authError = requireAdminSession(req);
  if (authError) return authError;

  const hasInvoices = () => conflict('This contract has invoices, so it can’t be deleted.');
  try {
    const { count } = await prisma.contract.deleteMany({
      where: { id: params.id, status: 'DRAFT', invoices: { none: {} } }
    });
    if (count > 0) return jsonOk({ deleted: true });
  } catch (error) {
    // An invoice was added at the same moment, and the database refused.
    if (error instanceof PrismaClientKnownRequestError && error.code === 'P2003') {
      return hasInvoices();
    }
    throw error;
  }

  const contract = await prisma.contract.findUnique({
    where: { id: params.id },
    select: { status: true }
  });
  if (!contract) return notFound();
  return contract.status === 'DRAFT'
    ? hasInvoices()
    : conflict('Only a draft can be deleted. Void this contract instead.');
};
