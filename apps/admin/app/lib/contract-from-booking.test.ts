import { contractTotals, estimateTotalCents } from '@repo/core';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@repo/db', () => ({ prisma: {}, Prisma: {} }));

import {
  type BookingForContract,
  contractDetailsFromBooking,
  formatDuration,
  formatTimeOfDay,
  imageCountFor,
  jobTypeForSlug,
  priceLinesFor
} from './contract-from-booking';

const now = new Date('2027-01-01T06:30:00Z'); // Still December 31 in BC.

type Package = NonNullable<BookingForContract['package']>;
type Modifier = Package['modifiers'][number];
type Voucher = BookingForContract['redeemedVouchers'][number];

const modifier = (over: Record<string, unknown>) =>
  ({
    id: 'm',
    name: 'Add-on',
    type: 'CHECKBOX',
    isRequired: false,
    priceDeltaCents: null,
    config: null,
    ...over
  }) as Modifier;

const photos = (over: Record<string, unknown> = {}, config: Record<string, unknown> = {}) =>
  modifier({
    id: 'photos',
    name: 'Photo count',
    type: 'SLIDER',
    config: {
      min: 5,
      max: 30,
      defaultValue: 10,
      step: 5,
      pricePerStep: 3500,
      unit: 'photos',
      ...config
    },
    ...over
  });

const pkg = (over: Record<string, unknown> = {}) =>
  ({
    id: 'p_1',
    slug: 'evryday-package',
    name: 'Evryday',
    durationMinutes: 45,
    deliverables: ['10 edited images', 'Online gallery'],
    basePriceCents: 22500,
    modifiers: [],
    ...over
  }) as unknown as Package;

const voucher = (over: Record<string, unknown> = {}) =>
  ({
    id: 'v_1',
    code: 'EAC-AB2C',
    status: 'ACTIVE',
    discountType: 'FIXED_AMOUNT',
    amountCents: 1500,
    percentOff: null,
    sourceBookingId: 'other',
    expiresAt: null,
    ...over
  }) as Voucher;

const booking = (over: Record<string, unknown> = {}) =>
  ({
    id: 'b_1',
    requestedAt: null,
    selectedOptions: { modifierIds: [], modifierValues: {} },
    voucherCodeEntered: null,
    applicantStatus: null,
    campaignAnswers: null,
    package: pkg(),
    redeemedVouchers: [],
    inquiry: {
      name: 'Jordan Example',
      email: 'jordan@example.com',
      phone: '555-0100',
      payload: { location: 'Victoria', preferredDate: '2027-01-20', preferredTime: '14:30' }
    },
    ...over
  }) as unknown as BookingForContract;

const map = (over: Record<string, unknown> = {}, entered: Voucher | null = null) =>
  contractDetailsFromBooking(booking(over), entered, now);
const none = { selectedIds: [], values: {} };

describe('contractDetailsFromBooking', () => {
  it('fills in the client, session and price', () => {
    expect(map()).toMatchObject({
      jobType: 'EVRYDAY',
      agreementDate: '2026-12-31',
      clientName: 'Jordan Example',
      clientEmail: 'jordan@example.com',
      clientPhone: '555-0100',
      sessionDate: '2027-01-20',
      sessionTime: '2:30 pm',
      location: 'Victoria',
      duration: '45 minutes',
      imageCount: 10,
      priceLines: [{ label: 'Evryday session', amountCents: 22500 }],
      discount: { label: '', amountCents: 0 },
      clauses: { deposit: true, gifted: false, passionProjects: false }
    });
  });

  it('applies the clauses for the job type', () => {
    expect(map({ package: pkg({ slug: 'in-practice' }) })).toMatchObject({
      jobType: 'IN_PRACTICE',
      clauses: { businessUse: true }
    });
  });

  it('survives a booking with nothing on it', () => {
    const d = map({ package: null, inquiry: null, selectedOptions: null });
    expect(d).toMatchObject({ clientName: '', priceLines: [], imageCount: null, duration: '' });
  });

  it('uses the estimate the client saw when the package is gone', () => {
    const payload = { packageName: 'Together', estimatedTotalCents: 31000 };
    const d = map({ package: null, inquiry: { name: 'A', email: 'a@example.com', payload } });
    expect(d.priceLines).toEqual([{ label: 'Together session', amountCents: 31000 }]);
  });

  it('shortens text that is too long instead of failing', () => {
    const inquiry = { name: 'x'.repeat(500), email: 'a@example.com', phone: null, payload: null };
    expect(map({ inquiry }).clientName).toHaveLength(200);
  });

  describe('vouchers', () => {
    const entered = { voucherCodeEntered: 'eac ab2c' };

    it('takes off a valid voucher the booker entered', () => {
      const d = map(entered, voucher());
      expect(d.discount).toEqual({ label: 'Voucher EAC-AB2C', amountCents: 1500 });
      expect(contractTotals(d).totalCents).toBe(21000);
    });

    it('works out a percentage from the subtotal', () => {
      const v = voucher({ discountType: 'PERCENTAGE', amountCents: null, percentOff: 15 });
      expect(map(entered, v).discount.amountCents).toBe(3375);
    });

    it('takes off one already redeemed on this booking, once', () => {
      const v = voucher({ status: 'REDEEMED', redeemedBookingId: 'b_1' });
      const d = map({ ...entered, redeemedVouchers: [v] }, v);
      expect(d.discount).toEqual({ label: 'Voucher EAC-AB2C', amountCents: 1500 });
    });

    it('never takes off more than the price', () => {
      const vouchers = [voucher({ amountCents: 20000 }), voucher({ amountCents: 20000 })];
      expect(map({ redeemedVouchers: vouchers }).discount.amountCents).toBe(22500);
    });

    it.each([
      ['pending', { status: 'PENDING' }],
      ['void', { status: 'VOID' }],
      ['used on another booking', { status: 'REDEEMED', redeemedBookingId: 'b_9' }],
      ['expired', { expiresAt: new Date('2026-06-01T00:00:00Z') }],
      ['earned by this same booking', { sourceBookingId: 'b_1' }]
    ])('ignores one that is %s', (_name, over) => {
      expect(map(entered, voucher(over)).discount.amountCents).toBe(0);
    });
  });

  describe('Passion Projects', () => {
    const campaignAnswers = { link: '@example', othersInvolved: 'Sam Sample' };

    it('switches on for an accepted applicant, with their answers', () => {
      const d = map({ applicantStatus: 'ACCEPTED', campaignAnswers });
      expect(d.clauses.passionProjects).toBe(true);
      expect(d.feature).toMatchObject({ links: '@example', others: 'Sam Sample' });
    });

    it.each(['PENDING', 'NOT_FEATURED'])('stays off while %s', (applicantStatus) => {
      const d = map({ applicantStatus, campaignAnswers });
      expect(d.clauses.passionProjects).toBe(false);
      expect(d.feature.links).toBe('');
    });
  });
});

describe('priceLinesFor', () => {
  const sum = (lines: { amountCents: number }[]) =>
    lines.reduce((total, line) => total + line.amountCents, 0);
  const lines = (
    modifiers: Modifier[],
    selection: { selectedIds: string[]; values: Record<string, number> },
    basePriceCents = 22500
  ) => {
    const result = priceLinesFor(pkg({ modifiers, basePriceCents }), 'EVRYDAY', selection);
    expect(sum(result)).toBe(Math.max(0, estimateTotalCents(basePriceCents, modifiers, selection)));
    expect(result.every((line) => line.amountCents >= 0)).toBe(true);
    return result;
  };

  it('lists each paid add-on and leaves out free ones', () => {
    const rush = modifier({ id: 'rush', name: 'Rush delivery', priceDeltaCents: 5000 });
    const free = modifier({ id: 'free', name: 'Outdoors' });
    expect(
      lines([rush, free, photos()], { selectedIds: ['rush', 'free'], values: { photos: 20 } })
    ).toEqual([
      { label: 'Evryday session', amountCents: 22500 },
      { label: 'Rush delivery', amountCents: 5000 },
      { label: 'Photo count: 20 photos', amountCents: 7000 }
    ]);
  });

  it('takes a reduction off the session fee and names it', () => {
    expect(lines([photos()], { selectedIds: [], values: { photos: 5 } })).toEqual([
      { label: 'Evryday session (Photo count: 5 photos)', amountCents: 19000 }
    ]);
  });

  it('carries a reduction bigger than the session fee into the add-ons', () => {
    const big = modifier({ id: 'big', name: 'Big', priceDeltaCents: -3000 });
    const add = modifier({ id: 'add', name: 'Extra', priceDeltaCents: 5000 });
    expect(sum(lines([big, add], { selectedIds: ['big', 'add'], values: {} }, 1000))).toBe(3000);
  });

  it('counts a required toggle the way the estimate does', () => {
    const toggle = modifier({
      type: 'TOGGLE',
      isRequired: true,
      priceDeltaCents: 2500,
      config: { defaultLabel: 'Regular', altLabel: 'Light' }
    });
    expect(lines([toggle], none)).toHaveLength(2);
  });

  it('keeps the total when there are more add-ons than a contract can list', () => {
    const many = Array.from({ length: 25 }, (_, i) =>
      modifier({ id: `m${i}`, name: `Add ${i}`, priceDeltaCents: 101 })
    );
    expect(lines(many, { selectedIds: many.map((m) => m.id), values: {} })).toHaveLength(20);
  });
});

describe('imageCountFor', () => {
  const count = (
    deliverables: string[],
    modifiers: Modifier[] = [],
    values: Record<string, number> = {},
    selectedIds: string[] = []
  ) => imageCountFor(pkg({ deliverables, modifiers }), { selectedIds, values });

  it.each([
    [['7 edited images'], 7],
    [['Up to 12 photos'], 12],
    [['10 fully edited, high-res photos'], null],
    [['10–15 images'], null],
    [['50+ images'], null],
    [['10 images', '5 prints of your photos'], null],
    [['Online gallery'], null],
    [[], null]
  ])('reads %j as %s', (deliverables, expected) => {
    expect(count(deliverables)).toBe(expected);
  });

  it('uses the slider when it starts at the package amount', () => {
    expect(count(['10 images'], [photos()], { photos: 25 })).toBe(25);
    expect(count([], [photos()], { photos: 25 })).toBe(25);
  });

  it('adds extras counted from zero', () => {
    const extra = photos({ name: 'Extra photos', type: 'INCREMENTER' }, { defaultValue: 0 });
    expect(count(['10 images'], [extra], { photos: 3 })).toBe(13);
    expect(count([], [extra], { photos: 3 })).toBeNull();
  });

  it('gives up when the slider and package disagree, or a ticked add-on adds images', () => {
    expect(count(['7 images'], [photos()])).toBeNull();
    const more = modifier({ id: 'more', name: '5 more images' });
    expect(count(['10 images'], [more])).toBe(10);
    expect(count(['10 images'], [more], {}, ['more'])).toBeNull();
  });
});

describe('small helpers', () => {
  it('maps package slugs to job types', () => {
    expect(jobTypeForSlug('together')).toBe('TOGETHER');
    expect(jobTypeForSlug('as-it-unfolds')).toBe('AS_IT_UNFOLDS');
    expect(jobTypeForSlug('something-new')).toBe('EVRYDAY');
    expect(jobTypeForSlug(null)).toBe('EVRYDAY');
  });

  it('formats durations and times', () => {
    expect([45, 60, 90, 120].map(formatDuration)).toEqual([
      '45 minutes',
      '1 hour',
      '1 hour 30 minutes',
      '2 hours'
    ]);
    expect(['00:15', '12:00', '23:05', 'morning', null].map(formatTimeOfDay)).toEqual([
      '12:15 am',
      '12:00 pm',
      '11:05 pm',
      'morning',
      ''
    ]);
  });

  it('extends the duration by hours chosen on the booking', () => {
    const hours = photos({ id: 'h', name: 'Hours' }, { defaultValue: 2, step: 1, unit: 'hours' });
    const d = contractDetailsFromBooking(
      booking({
        package: pkg({ slug: 'as-it-unfolds', durationMinutes: 120, modifiers: [hours] }),
        selectedOptions: { modifierIds: [], modifierValues: { h: 4 } }
      }),
      null,
      now
    );
    expect(d.duration).toBe('4 hours');
  });
});
