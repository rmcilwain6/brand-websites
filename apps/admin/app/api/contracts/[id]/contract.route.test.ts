import {
  CONTRACT_STATUSES,
  CONTRACT_WORDING_VERSION,
  ContractDetailsSchema,
  type ContractStatus,
  DocumentModelSchema
} from '@repo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  class PrismaClientKnownRequestError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    PrismaClientKnownRequestError,
    requireAdminSession: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
    businessFindUnique: vi.fn()
  };
});

vi.mock('../../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('@repo/db', () => ({
  PrismaClientKnownRequestError: mocks.PrismaClientKnownRequestError,
  prisma: {
    contract: {
      findUnique: mocks.findUnique,
      updateMany: mocks.updateMany,
      deleteMany: mocks.deleteMany
    },
    businessProfile: { findUnique: mocks.businessFindUnique }
  }
}));

import { DELETE, GET, PATCH } from './route';

const updatedAt = new Date('2027-01-05T12:00:00.123Z');
const business = {
  legalName: 'Test Owner',
  businessName: 'Test Studio',
  mailingAddress: '1 Example St',
  email: 'studio@example.com',
  etransferEmail: 'pay@example.com'
};
const complete = ContractDetailsSchema.parse({
  agreementDate: '2027-01-05',
  clientName: 'Alex Client',
  clientEmail: 'alex@example.com',
  sessionDate: '2027-01-20',
  sessionTime: '11:00 am',
  location: 'Example Park',
  duration: '45 minutes',
  purpose: 'Portraits',
  imageCount: 10,
  priceLines: [{ label: 'Evryday session', amountCents: 22500 }]
});
const contract = (over: Record<string, unknown> = {}) => ({
  id: 'c_1',
  status: 'DRAFT',
  details: complete,
  updatedAt,
  ...over
});

const context = { params: { id: 'c_1' } };
const request = (method: string, body?: unknown) =>
  new Request('http://localhost/api/contracts/c_1', { method, body: JSON.stringify(body) });
const patch = (body: unknown) => PATCH(request('PATCH', body), context);
const remove = () => DELETE(request('DELETE'), context);
const written = () => mocks.updateMany.mock.calls[0][0];
const messageOf = async (res: Response) => (await res.json()).error.message as string;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdminSession.mockReturnValue(null);
  mocks.findUnique.mockResolvedValue(contract());
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.businessFindUnique.mockResolvedValue({ id: 'default', ...business });
});

describe('/api/contracts/[id]', () => {
  it('requires an admin session for everything', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    const responses = [
      await GET(request('GET'), context),
      await patch({ status: 'SENT' }),
      await remove()
    ];
    expect(responses.map((r) => r.status)).toEqual([401, 401, 401]);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
    expect(mocks.deleteMany).not.toHaveBeenCalled();
  });

  it('404s for an unknown contract', async () => {
    mocks.findUnique.mockResolvedValue(null);
    expect((await GET(request('GET'), context)).status).toBe(404);
    expect((await patch({ status: 'SENT' })).status).toBe(404);
  });
});

describe('PATCH details', () => {
  it('saves them and works out the copied columns itself', async () => {
    const details = { ...complete, discount: { label: 'Voucher', amountCents: 1500 } };
    expect((await patch({ details: { ...details, totalCents: 1 } })).status).toBe(200);
    expect(written().where).toEqual({ id: 'c_1', status: 'DRAFT', updatedAt });
    expect(written().data).toEqual({
      details,
      clientName: 'Alex Client',
      clientEmail: 'alex@example.com',
      sessionDate: new Date('2027-01-20T00:00:00Z'),
      totalCents: 21000,
      depositCents: 10500
    });
  });

  it.each(['SENT', 'SIGNED', 'VOID'])('refuses to edit a %s contract', async (status) => {
    mocks.findUnique.mockResolvedValue(contract({ status }));
    expect((await patch({ details: complete })).status).toBe(409);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('refuses changes based on an older version', async () => {
    const res = await patch({ details: complete, updatedAt: '2027-01-05T11:00:00.000Z' });
    expect(res.status).toBe(409);
    expect(mocks.updateMany).not.toHaveBeenCalled();
    expect((await patch({ details: complete, updatedAt: updatedAt.toISOString() })).status).toBe(
      200
    );
  });

  it('refuses bad input', async () => {
    const bodies = [
      {},
      { details: complete, status: 'SENT' },
      { totalCents: 5 },
      { details: { ...complete, sessionDate: '2027-02-31' } },
      { details: { ...complete, priceLines: [{ label: 'x', amountCents: 1.5 }] } }
    ];
    for (const body of bodies) expect((await patch(body)).status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});

describe('PATCH status', () => {
  const allowed = ['DRAFT>SENT', 'SENT>SIGNED', 'SENT>VOID', 'SIGNED>VOID'];
  const pairs = CONTRACT_STATUSES.flatMap((from) =>
    CONTRACT_STATUSES.map((to): [ContractStatus, ContractStatus] => [from, to])
  );

  it.each(pairs)('%s to %s follows the rules', async (from, to) => {
    mocks.findUnique.mockResolvedValue(contract({ status: from }));
    const ok = allowed.includes(`${from}>${to}`);
    expect((await patch({ status: to })).status).toBe(ok ? 200 : 409);
    expect(mocks.updateMany).toHaveBeenCalledTimes(ok ? 1 : 0);
  });

  it('freezes the document, business and wording version in one guarded write', async () => {
    await patch({ status: 'SENT' });
    expect(mocks.updateMany).toHaveBeenCalledTimes(1);
    expect(written().where).toEqual({ id: 'c_1', status: 'DRAFT', updatedAt });
    expect(written().data).toMatchObject({
      status: 'SENT',
      business,
      wordingVersion: CONTRACT_WORDING_VERSION,
      sentAt: expect.any(Date),
      totalCents: 22500
    });
    expect(written().data.business).not.toHaveProperty('id');
    const document = DocumentModelSchema.parse(written().data.document);
    expect(JSON.stringify(document)).toContain('Alex Client');
  });

  it('refuses if the draft was saved while it was being frozen', async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    const res = await patch({ status: 'SENT' });
    expect(res.status).toBe(409);
    expect(await messageOf(res)).toMatch(/changed somewhere else/);
  });

  it('lists what is missing instead of sending', async () => {
    mocks.findUnique.mockResolvedValue(contract({ details: { ...complete, purpose: '' } }));
    mocks.businessFindUnique.mockResolvedValue(null);
    const res = await patch({ status: 'SENT' });
    expect(res.status).toBe(400);
    expect((await res.json()).error.details.problems).toEqual([
      'Add your business details in Settings.',
      'Purpose of the session'
    ]);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it('stamps when it was signed and voided, and touches nothing else', async () => {
    mocks.findUnique.mockResolvedValue(contract({ status: 'SENT' }));
    await patch({ status: 'SIGNED' });
    expect(written().data).toEqual({ status: 'SIGNED', signedAt: expect.any(Date) });
    mocks.updateMany.mockClear();
    await patch({ status: 'VOID' });
    expect(written().data).toEqual({ status: 'VOID', voidedAt: expect.any(Date) });
  });
});

describe('DELETE', () => {
  it('deletes a draft with no invoices', async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    expect((await remove()).status).toBe(200);
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { id: 'c_1', status: 'DRAFT', invoices: { none: {} } }
    });
  });

  it('says why it refused', async () => {
    mocks.deleteMany.mockResolvedValue({ count: 0 });
    const withInvoices = await remove();
    expect(withInvoices.status).toBe(409);
    expect(await messageOf(withInvoices)).toMatch(/has invoices/);

    mocks.findUnique.mockResolvedValue({ status: 'SENT' });
    const sent = await remove();
    expect(sent.status).toBe(409);
    expect(await messageOf(sent)).toMatch(/Only a draft/);

    mocks.findUnique.mockResolvedValue(null);
    expect((await remove()).status).toBe(404);
  });

  it('refuses when an invoice is added at the same moment', async () => {
    mocks.deleteMany.mockRejectedValue(new mocks.PrismaClientKnownRequestError('P2003'));
    expect((await remove()).status).toBe(409);
  });
});
