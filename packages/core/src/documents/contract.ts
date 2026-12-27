import { z } from 'zod';

import { CAMPAIGN } from '../campaigns';
import type { BusinessProfile } from './business';

/**
 * What goes into a session agreement. The wording itself is in contract-wording.ts.
 * Client components should import from '@repo/core/documents/contract'.
 */
export const JOB_TYPES = ['EVRYDAY', 'TOGETHER', 'IN_PRACTICE', 'AS_IT_UNFOLDS'] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  EVRYDAY: 'Evryday',
  TOGETHER: 'Together',
  IN_PRACTICE: 'In Practice',
  AS_IT_UNFOLDS: 'As It Unfolds (event coverage)'
};

export const CONTRACT_STATUSES = ['DRAFT', 'SENT', 'SIGNED', 'VOID'] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

const text = (max: number) => z.string().trim().max(max).default('');
const cents = z.number().int().min(0).max(100_000_00);
const dateOnly = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).default('');

/** Sections that switch on or off per contract. */
export const ContractClausesSchema = z.object({
  /** Part of the total up front to confirm the date. Off: the full amount is due before delivery. */
  deposit: z.boolean().default(true),
  /** No fee at all. Overrides prices and the deposit. */
  gifted: z.boolean().default(false),
  /** Lets a business resize images and add text or a logo. */
  businessUse: z.boolean().default(false),
  aiRestriction: z.boolean().default(true),
  /** Guests, staff or children take part. The client agrees to tell them, and initials it. */
  participants: z.boolean().default(false),
  /** The organizer collects parent consent. Also makes the consent form available. */
  minorsEvent: z.boolean().default(false),
  passionProjects: z.boolean().default(false)
});
export type ContractClauses = z.infer<typeof ContractClausesSchema>;

export const PriceLineSchema = z.object({ label: text(200), amountCents: cents });
export type PriceLine = z.infer<typeof PriceLineSchema>;

/** Every field has a default, so a half-finished draft always saves. */
export const ContractDetailsSchema = z.object({
  jobType: z.enum(JOB_TYPES).default('EVRYDAY'),
  agreementDate: dateOnly,
  clientName: text(200),
  clientBusinessName: text(200),
  clientEmail: text(200),
  clientPhone: text(50),
  sessionDate: dateOnly,
  sessionTime: text(100),
  location: text(300),
  duration: text(100),
  purpose: text(1000),
  /** Images included, or the estimate for an event. */
  imageCount: z.number().int().min(0).max(5000).nullable().default(null),
  extraImageCents: cents.default(700),
  /** Session fee first, then add-ons and travel. */
  priceLines: z.array(PriceLineSchema).max(20).default([]),
  discount: PriceLineSchema.default({ label: '', amountCents: 0 }),
  clauses: ContractClausesSchema.default({}),
  /** Null: half the total. */
  customDepositCents: cents.nullable().default(null),
  /** Rewritten for this contract. Null: the standard wording, which follows the other fields. */
  customDeliverables: text(4000).nullable().default(null),
  customPaymentTerms: text(4000).nullable().default(null),
  specialTerms: text(4000),
  feature: z
    .object({
      /** Which edition of Passion Projects this is for. */
      edition: z.string().trim().max(100).default(CAMPAIGN.season),
      nameAsShown: text(200),
      links: text(500),
      leaveOut: text(1000),
      others: text(500),
      /** Adds the business part and its confirmations. */
      isBusiness: z.boolean().default(false)
    })
    .default({}),
  event: z
    .object({
      name: text(200),
      organizer: text(200),
      photoPurpose: text(300)
    })
    .default({})
});
export type ContractDetails = z.infer<typeof ContractDetailsSchema>;

export const emptyContractDetails = (): ContractDetails => ContractDetailsSchema.parse({});

/** Sensible clauses for a job type. Picking a type in the builder applies these. */
export const defaultClausesFor = (jobType: JobType): ContractClauses =>
  ContractClausesSchema.parse({
    businessUse: jobType === 'IN_PRACTICE',
    participants: jobType === 'AS_IT_UNFOLDS'
  });

export type ContractTotals = {
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  depositCents: number;
  balanceCents: number;
};

/** Unless set by hand, the deposit is half the total, rounded down to a whole dollar ($225 gives $112 and $113). */
export const contractTotals = (
  details: Pick<ContractDetails, 'priceLines' | 'discount' | 'clauses' | 'customDepositCents'>
): ContractTotals => {
  if (details.clauses.gifted) {
    return { subtotalCents: 0, discountCents: 0, totalCents: 0, depositCents: 0, balanceCents: 0 };
  }
  const subtotalCents = details.priceLines.reduce((sum, line) => sum + line.amountCents, 0);
  const discountCents = Math.min(details.discount.amountCents, subtotalCents);
  const totalCents = subtotalCents - discountCents;
  const depositCents = details.clauses.deposit
    ? Math.min(details.customDepositCents ?? Math.floor(totalCents / 200) * 100, totalCents)
    : 0;
  return {
    subtotalCents,
    discountCents,
    totalCents,
    depositCents,
    balanceCents: totalCents - depositCents
  };
};

/**
 * What still has to be filled in before a contract can be sent. Covers what BC's consumer
 * contract rules require (names, dates, itemized and total price), plus what the wording needs.
 */
export const contractProblems = (
  details: ContractDetails,
  business: BusinessProfile | null
): string[] => {
  const problems: string[] = [];
  const need = (ok: unknown, message: string) => {
    if (!ok) problems.push(message);
  };

  need(business, 'Add your business details in Settings.');
  need(details.clientName, 'Client name');
  need(z.string().email().safeParse(details.clientEmail).success, 'A valid client email');
  need(details.agreementDate, 'Agreement date');
  need(details.sessionDate, 'Session date');
  need(details.sessionTime, 'Session time');
  need(details.location, 'Location');
  need(details.duration, 'Duration');
  need(details.purpose, 'Purpose of the session');
  if (details.customDeliverables === null) need(details.imageCount, 'Number of images');
  else need(details.customDeliverables, 'Deliverables wording');
  if (!details.clauses.gifted) {
    need(details.priceLines.length > 0, 'At least one price');
    need(
      details.priceLines.every((line) => line.label),
      'A name for every price'
    );
    need(contractTotals(details).totalCents > 0, 'A total above $0, or mark the session as gifted');
    need(!details.discount.amountCents || details.discount.label, 'A name for the discount');
    if (details.customPaymentTerms !== null) {
      need(details.customPaymentTerms, 'Payment terms wording');
    }
    if (details.clauses.deposit && details.customDepositCents !== null) {
      need(details.customDepositCents > 0, 'A deposit above $0, or switch the deposit off');
      need(
        details.customDepositCents <= contractTotals(details).totalCents,
        'A deposit no larger than the total'
      );
    }
  }
  if (details.clauses.passionProjects) {
    need(details.feature.edition, 'Edition of Passion Projects');
    need(details.feature.nameAsShown, 'Name to show in the feature');
  }
  if (details.clauses.minorsEvent) {
    need(details.event.name, 'Event name');
    need(details.event.organizer, 'Event organizer');
    need(details.event.photoPurpose, 'What the organizer will use the photos for');
  }
  return problems;
};
