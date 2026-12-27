import {
  activeModifierDeltaCents,
  activeModifiers,
  buildModifierLineItems,
  type CampaignAnswers,
  type ContractDetails,
  ContractDetailsSchema,
  defaultClausesFor,
  type IncrementerConfig,
  type JobType,
  type ModifierSelection,
  type PriceLine,
  type SliderConfig,
  todayInBC,
  toVoucherDiscount,
  voucherDiscountCents
} from '@repo/core';
import type { Prisma } from '@repo/db';

import { checkEnteredVoucher } from './booking-email-data';

/** Fills in a new contract from a booking. Pure: the route loads the rows. */

export const contractBookingInclude = {
  inquiry: true,
  package: { include: { modifiers: { orderBy: { sortOrder: 'asc' } } } },
  redeemedVouchers: { orderBy: { redeemedAt: 'asc' } }
} satisfies Prisma.BookingRequestInclude;

export type BookingForContract = Prisma.BookingRequestGetPayload<{
  include: typeof contractBookingInclude;
}>;
type Voucher = BookingForContract['redeemedVouchers'][number];
type PackageRow = NonNullable<BookingForContract['package']>;
type Modifier = PackageRow['modifiers'][number];

type BookingPayload = {
  location?: string;
  packageName?: string | null;
  estimatedTotalCents?: number | null;
  preferredDate?: string;
  preferredTime?: string | null;
};
type SelectedOptions = { modifierIds?: string[]; modifierValues?: Record<string, number> };

/** Package slugs as they are in production. */
const JOB_TYPE_BY_SLUG: Record<string, JobType> = {
  'evryday-package': 'EVRYDAY',
  evryday: 'EVRYDAY',
  together: 'TOGETHER',
  'in-practice': 'IN_PRACTICE',
  'as-it-unfolds': 'AS_IT_UNFOLDS'
};
export const jobTypeForSlug = (slug: string | null | undefined): JobType =>
  JOB_TYPE_BY_SLUG[slug ?? ''] ?? 'EVRYDAY';

/** ContractDetailsSchema's limits. Booking text can be longer, and must never block a draft. */
const MAX_LABEL = 200;
const MAX_LINES = 20;
const clip = (value: string | null | undefined, max: number) =>
  (value ?? '').trim().slice(0, max).trim();

const sessionLabel = (packageName: string, jobType: JobType) =>
  /\b(session|package|coverage)$/i.test(packageName.trim())
    ? packageName.trim()
    : `${packageName.trim()} ${jobType === 'AS_IT_UNFOLDS' ? 'coverage' : 'session'}`;

const modifierLabel = (m: Modifier, selection: ModifierSelection) => {
  // "10photos" is how the pricing helper joins a slider's number and unit.
  const value = buildModifierLineItems([m], selection)[0]?.displayValue?.replace(
    /^(\d+)(?=[a-z])/i,
    '$1 '
  );
  return value ? `${m.name}: ${value}` : m.name;
};

/**
 * The session fee and one line per add-on that changes the price, adding up to
 * estimateTotalCents. A price line can't be negative, so choices that lower the price come off
 * the session fee and are named beside it.
 */
export const priceLinesFor = (
  pkg: Pick<PackageRow, 'name' | 'basePriceCents'> & { modifiers: Modifier[] },
  jobType: JobType,
  selection: ModifierSelection
): PriceLine[] => {
  const priced = activeModifiers(pkg.modifiers, selection)
    .map((m) => ({
      label: clip(modifierLabel(m, selection), MAX_LABEL),
      amountCents: activeModifierDeltaCents(m, selection)
    }))
    .filter((line) => line.amountCents !== 0);
  const reductions = priced.filter((line) => line.amountCents < 0);

  const names = reductions.map((line) => line.label).join(', ');
  const base = sessionLabel(pkg.name, jobType);
  const lines: PriceLine[] = [
    {
      label: clip(names ? `${base} (${names})` : base, MAX_LABEL),
      amountCents: pkg.basePriceCents ?? 0
    },
    ...priced.filter((line) => line.amountCents > 0)
  ];

  // Any reduction bigger than the session fee carries on into the add-ons.
  let toTakeOff = -reductions.reduce((sum, line) => sum + line.amountCents, 0);
  for (const line of lines) {
    const off = Math.min(line.amountCents, toTakeOff);
    line.amountCents -= off;
    toTakeOff -= off;
  }

  const kept = lines.filter((line, i) => i === 0 || line.amountCents > 0);
  if (kept.length <= MAX_LINES) return kept;
  const rest = kept.slice(MAX_LINES - 1);
  return [
    ...kept.slice(0, MAX_LINES - 1),
    { label: 'Other add-ons', amountCents: rest.reduce((sum, line) => sum + line.amountCents, 0) }
  ];
};

const rangedConfig = (m: Modifier) =>
  m.type === 'SLIDER' || m.type === 'INCREMENTER'
    ? (m.config as SliderConfig | IncrementerConfig | null)
    : null;
const isExtra = (name: string) => /\b(extra|additional|more|add)\b/i.test(name);

/**
 * What a package amount (images, minutes) comes to after the booking's choices, or null when it
 * can't be known for sure. A slider or counter either holds the total, starting at the package's
 * own amount, or counts extras from zero. Anything else is left for Reed to fill in.
 */
const resolveAmount = (
  packageAmount: number | null,
  modifiers: readonly Modifier[],
  selection: ModifierSelection,
  /** Matches the thing being counted in a modifier's name or unit. */
  subject: RegExp,
  scale: (unit: string) => number = () => 1
): number | null => {
  const ranged = modifiers.flatMap((m) => {
    const cfg = rangedConfig(m);
    return cfg && subject.test(cfg.unit) ? [{ m, cfg }] : [];
  });
  const unclear = activeModifiers(modifiers, selection).some(
    (m) => !rangedConfig(m) && subject.test(m.name) && (/\d/.test(m.name) || isExtra(m.name))
  );
  if (unclear || ranged.length > 1) return null;
  if (ranged.length === 0) return packageAmount;

  const { m, cfg } = ranged[0];
  const by = scale(cfg.unit);
  const value = (selection.values[m.id] ?? cfg.defaultValue) * by;
  const start = cfg.defaultValue * by;
  if (start === 0) return packageAmount === null ? null : packageAmount + value;
  if (isExtra(m.name)) return null;
  return packageAmount === null || packageAmount === start ? value : null;
};

/** "7 edited images" is 7. A range, "50+", or two different counts can't be relied on. */
const imagesInPackage = (deliverables: readonly string[]): number | null => {
  const mentions = deliverables.filter((d) => /\d/.test(d) && /\b(images?|photos?)\b/i.test(d));
  if (mentions.length !== 1) return null;
  const match = /^(?:up to\s+)?(\d+)\s+(?:[a-z-]+\s+){0,4}(?:images?|photos?)\b/i.exec(
    mentions[0].trim()
  );
  return match && (mentions[0].match(/\d+/g) ?? []).length === 1 ? Number(match[1]) : null;
};

export const imageCountFor = (
  pkg: Pick<PackageRow, 'deliverables'> & { modifiers: Modifier[] },
  selection: ModifierSelection
): number | null => {
  const count = resolveAmount(
    imagesInPackage(pkg.deliverables),
    pkg.modifiers,
    selection,
    /\b(images?|photos?|pictures?)\b/i
  );
  return count !== null && Number.isInteger(count) && count > 0 && count <= 5000 ? count : null;
};

/** "45 minutes", "2 hours", "1 hour 30 minutes". */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours && `${hours} ${hours === 1 ? 'hour' : 'hours'}`,
    rest && `${rest} ${rest === 1 ? 'minute' : 'minutes'}`
  ]
    .filter(Boolean)
    .join(' ');
};

const durationFor = (pkg: PackageRow, selection: ModifierSelection): string => {
  const minutes = resolveAmount(
    pkg.durationMinutes,
    pkg.modifiers,
    selection,
    /\b(min|mins|minutes?|h|hrs?|hours?)\b/i,
    (unit) => (/\b(h|hrs?|hours?)\b/i.test(unit) ? 60 : 1)
  );
  return minutes === null ? '' : formatDuration(minutes);
};

/** "2:30 pm" from "14:30". Anything else is kept as typed. */
export const formatTimeOfDay = (value: string | null | undefined): string => {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  if (!match) return clip(value, 100);
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? 'am' : 'pm'}`;
};

/** Vouchers already redeemed on the booking, or else the one the booker entered, if it's valid. */
const usableVouchers = (
  booking: BookingForContract,
  enteredVoucher: Voucher | null,
  now: Date
): Voucher[] => {
  if (booking.redeemedVouchers.length > 0) return booking.redeemedVouchers;
  if (!booking.voucherCodeEntered || !enteredVoucher) return [];
  if (enteredVoucher.sourceBookingId === booking.id) return [];
  const { verdict } = checkEnteredVoucher(booking.voucherCodeEntered, enteredVoucher, now);
  return verdict === 'valid' ? [enteredVoucher] : [];
};

const discountFor = (vouchers: readonly Voucher[], subtotalCents: number): PriceLine => {
  let left = subtotalCents;
  const codes: string[] = [];
  for (const voucher of vouchers) {
    const discount = toVoucherDiscount(voucher);
    const off = discount ? voucherDiscountCents(discount, left) : 0;
    if (off === 0) continue;
    left -= off;
    codes.push(voucher.code);
  }
  return {
    label: codes.length ? clip(`Voucher ${codes.join(', ')}`, MAX_LABEL) : '',
    amountCents: subtotalCents - left
  };
};

export const contractDetailsFromBooking = (
  booking: BookingForContract,
  /** The voucher the entered code matches, whatever its status. */
  enteredVoucher: Voucher | null,
  now: Date
): ContractDetails => {
  const { inquiry, package: pkg } = booking;
  const payload = (inquiry?.payload ?? {}) as BookingPayload;
  const options = booking.selectedOptions as SelectedOptions | null;
  const selection: ModifierSelection = {
    selectedIds: options?.modifierIds ?? [],
    values: options?.modifierValues ?? {}
  };
  const jobType = jobTypeForSlug(pkg?.slug);

  // A deleted package leaves only its name and the estimate the client saw.
  const priceLines = pkg
    ? priceLinesFor(pkg, jobType, selection)
    : payload.packageName && payload.estimatedTotalCents
      ? [
          {
            label: clip(sessionLabel(payload.packageName, jobType), MAX_LABEL),
            amountCents: payload.estimatedTotalCents
          }
        ]
      : [];
  const subtotalCents = priceLines.reduce((sum, line) => sum + line.amountCents, 0);

  const accepted = booking.applicantStatus === 'ACCEPTED';
  const answers = booking.campaignAnswers as CampaignAnswers | null;

  return ContractDetailsSchema.parse({
    jobType,
    agreementDate: todayInBC(now),
    clientName: clip(inquiry?.name, 200),
    clientEmail: clip(inquiry?.email, 200),
    clientPhone: clip(inquiry?.phone, 50),
    sessionDate: /^\d{4}-\d{2}-\d{2}$/.test(payload.preferredDate ?? '')
      ? payload.preferredDate
      : (booking.requestedAt?.toISOString().slice(0, 10) ?? ''),
    sessionTime: formatTimeOfDay(payload.preferredTime),
    location: clip(payload.location, 300),
    duration: pkg ? durationFor(pkg, selection) : '',
    imageCount: pkg ? imageCountFor(pkg, selection) : null,
    priceLines,
    discount: discountFor(usableVouchers(booking, enteredVoucher, now), subtotalCents),
    clauses: { ...defaultClausesFor(jobType), passionProjects: accepted },
    feature: accepted
      ? { links: clip(answers?.link, 500), others: clip(answers?.othersInvolved, 500) }
      : {}
  });
};
