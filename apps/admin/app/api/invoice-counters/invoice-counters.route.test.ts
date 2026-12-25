import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  counterFindMany: vi.fn(),
  counterUpsert: vi.fn(),
  invoiceFindMany: vi.fn(),
  rolledBack: vi.fn()
}));

vi.mock('../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('@repo/db', () => {
  const db = {
    invoiceCounter: { findMany: mocks.counterFindMany, upsert: mocks.counterUpsert },
    invoice: { findMany: mocks.invoiceFindMany }
  };
  const $transaction = async (run: (tx: typeof db) => Promise<unknown>) => {
    try {
      return await run(db);
    } catch (error) {
      mocks.rolledBack();
      throw error;
    }
  };
  return { prisma: { ...db, $transaction } };
});

import { currentInvoiceYear, highestSequences } from '../../lib/invoice-counters';
import { GET, PUT } from './route';

const url = 'http://localhost/api/invoice-counters';
const put = (body: unknown) => PUT(new Request(url, { method: 'PUT', body: JSON.stringify(body) }));

describe('/api/invoice-counters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminSession.mockReturnValue(null);
    mocks.counterFindMany.mockResolvedValue([]);
    mocks.invoiceFindMany.mockResolvedValue([]);
  });

  it('requires an admin session', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await GET(new Request(url))).status).toBe(401);
    expect((await put({ year: 2027, lastSequence: 1 })).status).toBe(401);
    expect(mocks.counterUpsert).not.toHaveBeenCalled();
  });

  it('lists this year and every year in use, newest first', async () => {
    const year = currentInvoiceYear();
    mocks.counterFindMany.mockResolvedValue([{ year: 2024, lastSequence: 19 }]);
    mocks.invoiceFindMany.mockResolvedValue([{ number: 'EAC-2025-003' }]);
    expect((await (await GET(new Request(url))).json()).data).toEqual([
      { year, lastSequence: 0, highestIssued: 0 },
      { year: 2025, lastSequence: 0, highestIssued: 3 },
      { year: 2024, lastSequence: 19, highestIssued: 0 }
    ]);
  });

  it('sets the last number used', async () => {
    mocks.invoiceFindMany.mockResolvedValue([{ number: 'EAC-2026-019' }]);
    const res = await put({ year: 2026, lastSequence: 19 });
    expect(res.status).toBe(200);
    expect(mocks.counterUpsert).toHaveBeenCalledWith({
      where: { year: 2026 },
      create: { year: 2026, lastSequence: 19 },
      update: { lastSequence: 19 }
    });
  });

  it('undoes the change when an invoice already has a higher number', async () => {
    mocks.invoiceFindMany.mockResolvedValue([{ number: 'EAC-2026-020' }]);
    const res = await put({ year: 2026, lastSequence: 19 });
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toContain('EAC-2026-020');
    expect(mocks.rolledBack).toHaveBeenCalled();
  });

  it('refuses anything but a whole number and a sensible year', async () => {
    for (const body of [
      { year: 2026, lastSequence: -1 },
      { year: 2026, lastSequence: 1.5 },
      { year: 1999, lastSequence: 1 },
      { year: 2026 }
    ]) {
      expect((await put(body)).status).toBe(400);
    }
    expect(mocks.counterUpsert).not.toHaveBeenCalled();
  });
});

describe('invoice years', () => {
  it('compares sequences as numbers', () => {
    const highest = highestSequences(['EAC-2026-999', 'EAC-2026-1000', 'EAC-2027-002', null]);
    expect([...highest]).toEqual([
      [2026, 1000],
      [2027, 2]
    ]);
  });

  it('uses the BC calendar year', () => {
    expect(currentInvoiceYear(new Date('2027-01-01T06:30:00Z'))).toBe(2026);
  });
});
