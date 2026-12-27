import { ContractDetailsSchema, todayInBC } from '@repo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  bookingFindUnique: vi.fn(),
  contractFindUnique: vi.fn(),
  contractCreate: vi.fn(),
  voucherFindUnique: vi.fn()
}));

vi.mock('../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('@repo/db', () => ({
  Prisma: {},
  prisma: {
    bookingRequest: { findUnique: mocks.bookingFindUnique },
    contract: { findUnique: mocks.contractFindUnique, create: mocks.contractCreate },
    voucher: { findUnique: mocks.voucherFindUnique }
  }
}));

import { POST } from './route';

const post = (body: unknown) =>
  POST(
    new Request('http://localhost/api/contracts', { method: 'POST', body: JSON.stringify(body) })
  );
const created = () => mocks.contractCreate.mock.calls[0][0].data;

describe('POST /api/contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminSession.mockReturnValue(null);
    mocks.contractCreate.mockImplementation(async ({ data }) => ({ id: 'c_new', ...data }));
  });

  it('requires an admin session', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await post({})).status).toBe(401);
    expect(mocks.contractCreate).not.toHaveBeenCalled();
  });

  it('creates a blank draft dated today', async () => {
    expect((await post({})).status).toBe(201);
    expect(created()).toMatchObject({ bookingRequestId: null, totalCents: 0, sessionDate: null });
    expect(created().details.agreementDate).toBe(todayInBC());
  });

  it('fills a draft in from a booking and links it', async () => {
    mocks.bookingFindUnique.mockResolvedValue({
      id: 'b_1',
      requestedAt: null,
      selectedOptions: null,
      voucherCodeEntered: 'eac-ab2c',
      applicantStatus: null,
      campaignAnswers: null,
      redeemedVouchers: [],
      inquiry: {
        name: 'Jordan Example',
        email: 'jordan@example.com',
        phone: null,
        payload: { preferredDate: '2027-01-20' }
      },
      package: {
        slug: 'together',
        name: 'Together',
        basePriceCents: 30000,
        durationMinutes: 60,
        deliverables: [],
        modifiers: []
      }
    });
    mocks.voucherFindUnique.mockResolvedValue({
      code: 'EAC-AB2C',
      status: 'ACTIVE',
      discountType: 'FIXED_AMOUNT',
      amountCents: 1500,
      percentOff: null,
      expiresAt: null
    });

    expect((await post({ bookingId: 'b_1' })).status).toBe(201);
    expect(mocks.voucherFindUnique).toHaveBeenCalledWith({ where: { code: 'EAC-AB2C' } });
    expect(created()).toMatchObject({
      bookingRequestId: 'b_1',
      clientName: 'Jordan Example',
      sessionDate: new Date('2027-01-20T00:00:00Z'),
      totalCents: 28500,
      depositCents: 14200
    });
  });

  it('duplicates only the details, as a new draft dated today', async () => {
    mocks.contractFindUnique.mockResolvedValue({
      bookingRequestId: 'b_1',
      details: ContractDetailsSchema.parse({
        agreementDate: '2026-01-01',
        clientName: 'Alex Client',
        specialTerms: 'Bring the dog.'
      })
    });
    expect((await post({ duplicateOf: 'c_1' })).status).toBe(201);
    expect(created()).toMatchObject({
      bookingRequestId: 'b_1',
      details: { agreementDate: todayInBC(), specialTerms: 'Bring the dog.' }
    });
    for (const key of ['status', 'document', 'business', 'sentAt']) {
      expect(created()).not.toHaveProperty(key);
    }
  });

  it('refuses unknown sources and mixed or unexpected fields', async () => {
    mocks.bookingFindUnique.mockResolvedValue(null);
    mocks.contractFindUnique.mockResolvedValue(null);
    expect((await post({ bookingId: 'nope' })).status).toBe(404);
    expect((await post({ duplicateOf: 'nope' })).status).toBe(404);
    expect((await post({ bookingId: 'b', duplicateOf: 'c' })).status).toBe(400);
    expect((await post({ totalCents: 1 })).status).toBe(400);
    expect(mocks.contractCreate).not.toHaveBeenCalled();
  });
});
