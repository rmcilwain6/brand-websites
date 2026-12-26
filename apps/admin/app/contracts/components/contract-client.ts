import {
  type ContractClauses,
  type ContractDetails,
  ContractDetailsSchema,
  type ContractStatus,
  defaultClausesFor,
  type JobType
} from '@repo/core/documents/contract';

import { RequestError, requestJson } from '../../lib/client-request';

export type SavedContract = { status: ContractStatus; details: unknown; updatedAt: string };

/** The clauses for a new job type, keeping the choices that are about this client, not the type. */
export const clausesForJobType = (current: ContractClauses, jobType: JobType): ContractClauses => ({
  ...defaultClausesFor(jobType),
  gifted: current.gifted,
  participants: current.participants || defaultClausesFor(jobType).participants,
  minorsEvent: current.minorsEvent,
  passionProjects: current.passionProjects
});

/** Compares what the schema would store, so key order and stray spaces don't count. */
const sameDetails = (a: unknown, b: unknown): boolean => {
  const [left, right] = [a, b].map((d) => ContractDetailsSchema.safeParse(d));
  return left.success && right.success && JSON.stringify(left.data) === JSON.stringify(right.data);
};

/**
 * Saves a draft, telling the server which version each change is based on, so a stale tab can't
 * overwrite newer work.
 */
export const createContractSaver = (contractId: string, initialVersion: string) => {
  const url = `/api/contracts/${contractId}`;
  let version = initialVersion;
  /** Sent, but we never heard whether it was saved. */
  let unconfirmed: ContractDetails | null = null;

  const patch = async (details: ContractDetails) => {
    const saved = await requestJson<SavedContract>(url, 'PATCH', { details, updatedAt: version });
    version = saved.updatedAt;
    unconfirmed = null;
  };

  return {
    version: () => version,
    save: async (details: ContractDetails): Promise<void> => {
      const earlier = unconfirmed;
      try {
        await patch(details);
      } catch (error) {
        const status = error instanceof RequestError ? error.status : 0;
        if (status === 0 || status >= 500) unconfirmed = details;
        if (status !== 409 || !earlier) throw error;
        // The "newer version" may be our own save, whose reply got lost.
        const latest = await requestJson<SavedContract>(url);
        if (latest.status !== 'DRAFT' || !sameDetails(latest.details, earlier)) throw error;
        version = latest.updatedAt;
        await patch(details);
      }
    }
  };
};
