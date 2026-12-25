import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const db = {
    invoice: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn()
    },
    contract: { findUnique: vi.fn() },
    businessProfile: { findUnique: vi.fn() },
    invoiceCounter: { upsert: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn()
  };
  return { db, requireAdminSession: vi.fn() };
});
const { db } = mocks;

vi.mock('../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('@repo/db', () => ({ prisma: mocks.db }));

import { DELETE, GET, PATCH } from './[id]/route';
import { GET as EXPORT } from './export/route';
import { POST } from './route';

const SAVED_AT = '2027-02-01T10:00:00.000Z';
const business = {
  legalName: 'Robin Example',
  businessName: 'Example Photo Co',
  mailingAddress: '1 Example Street\nSampletown BC',
  email: 'hello@example.com',
  etransferEmail: 'pay@example.com'
};
const line = (description: string, unitCents: number, quantity = 1) => ({
  description,
  quantity,
  unitCents
});

const invoiceRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'inv_1',
  contractId: null,
  contract: null,
  kind: 'OTHER',
  status: 'DRAFT',
  number: null,
  clientName: 'Ana Sample',
  billTo: 'Ana Sample\nana@example.com',
  lines: [line('Prints', 2500, 2)],
  totalCents: 5000,
  notes: 'Thanks',
  dueOn: null,
  issuedOn: null,
  paidOn: null,
  paymentMethod: null,
  document: null,
  updatedAt: new Date(SAVED_AT),
  ...overrides
});

const contractRow = (overrides: Record<string, unknown> = {}, details = {}) => ({
  id: 'con_1',
  status: 'SENT',
  invoices: [],
  details: {
    clientName: 'Ana Sample',
    clientEmail: 'ana@example.com',
    priceLines: [{ label: 'Evryday session', amountCents: 22500 }],
    ...details
  },
  ...overrides
});

const request = (method: string, body?: unknown, path = '') =>
  new Request(`http://localhost/api/invoices${path}`, {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) })
  });
const params = { params: { id: 'inv_1' } };
const post = (body: unknown) => POST(request('POST', body));
const patch = (body: unknown) => PATCH(request('PATCH', body), params);
const errorOf = async (res: Response) => (await res.json()).error;

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ now: new Date('2027-02-01T20:00:00Z'), toFake: ['Date'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.requireAdminSession.mockReturnValue(null);
  db.$transaction.mockImplementation((work: (tx: typeof db) => unknown) => work(db));
  db.businessProfile.findUnique.mockResolvedValue({ id: 'default', ...business });
  db.invoice.findUnique.mockResolvedValue(invoiceRow());
  db.invoice.create.mockResolvedValue({ id: 'inv_1' });
  db.invoice.updateMany.mockResolvedValue({ count: 1 });
  db.invoice.deleteMany.mockResolvedValue({ count: 1 });
  db.invoiceCounter.upsert.mockResolvedValue({ year: 2027, lastSequence: 7 });
});

afterEach(() => void vi.useRealTimers());

describe('signed out', () => {
  it.each([
    ['POST', () => post({})],
    ['GET', () => GET(request('GET'), params)],
    ['PATCH', () => patch({ status: 'VOID' })],
    ['DELETE', () => DELETE(request('DELETE'), params)],
    ['export', () => EXPORT(request('GET', undefined, '/export?year=2027'))]
  ])('%s is refused before touching the database', async (_name, call) => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await call()).status).toBe(401);
    for (const table of [db.invoice, db.contract, db.businessProfile]) {
      for (const method of Object.values(table)) expect(method).not.toHaveBeenCalled();
    }
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe('creating', () => {
  const created = () => db.invoice.create.mock.calls[0][0].data;

  it('starts blank', async () => {
    expect((await post({})).status).toBe(201);
    expect(created()).toEqual({ lines: [] });
  });

  it('rejects a body it doesn’t recognise rather than starting blank', async () => {
    for (const body of [
      { contractId: 'con_1' },
      { contractId: 'con_1', kind: 'OTHER' },
      { a: 1 }
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(db.invoice.create).not.toHaveBeenCalled();
  });

  it('copies an issued invoice as an unnumbered draft', async () => {
    db.invoice.findUnique.mockResolvedValue(
      invoiceRow({ kind: 'DEPOSIT', status: 'VOID', number: 'EAC-2027-001', contractId: 'con_1' })
    );
    await post({ duplicateOf: 'inv_1' });
    expect(created()).toEqual({
      kind: 'OTHER',
      contractId: 'con_1',
      clientName: 'Ana Sample',
      billTo: 'Ana Sample\nana@example.com',
      lines: [line('Prints', 2500, 2)],
      totalCents: 5000,
      notes: 'Thanks'
    });
  });

  it('makes a deposit from the contract, after locking it', async () => {
    db.contract.findUnique.mockResolvedValue(contractRow());
    expect((await post({ contractId: 'con_1', kind: 'DEPOSIT' })).status).toBe(201);
    expect(created()).toMatchObject({
      kind: 'DEPOSIT',
      billTo: 'Ana Sample\nana@example.com',
      totalCents: 11200
    });
    expect(db.$queryRaw.mock.calls[0][0].join('?')).toContain('FOR UPDATE');
    expect(db.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      db.contract.findUnique.mock.invocationCallOrder[0]
    );
  });

  const depositInvoice = (overrides: Record<string, unknown>) => ({
    id: 'inv_0',
    kind: 'DEPOSIT',
    status: 'ISSUED',
    number: 'EAC-2027-001',
    totalCents: 10000,
    lines: [line('50% deposit for photography session', 10000)],
    ...overrides
  });

  it('takes a paid deposit off the balance, at the amount invoiced', async () => {
    db.contract.findUnique.mockResolvedValue(
      contractRow({ invoices: [depositInvoice({ status: 'PAID' })] })
    );
    await post({ contractId: 'con_1', kind: 'BALANCE', extraImages: 3 });
    expect(created().lines).toEqual([
      line('Evryday session', 22500),
      line('Additional images', 700, 3),
      line('Deposit paid', -10000)
    ]);
    expect(created().totalCents).toBe(14600);
  });

  it.each([
    ['issued but unpaid', [depositInvoice({})], 'EAC-2027-001) hasn’t been marked as paid'],
    ['a draft', [depositInvoice({ status: 'DRAFT', number: null })], 'is still a draft'],
    ['missing', [], 'there’s no deposit invoice']
  ])('charges in full and warns when the deposit is %s', async (_name, invoices, warning) => {
    db.contract.findUnique.mockResolvedValue(contractRow({ invoices }));
    db.invoice.findUnique.mockResolvedValue(
      invoiceRow({
        kind: 'BALANCE',
        lines: [line('Evryday session', 22500)],
        contract: { ...contractRow({ invoices }), clientName: 'Ana Sample', depositCents: 11200 }
      })
    );
    const res = await post({ contractId: 'con_1', kind: 'BALANCE' });
    expect(res.status).toBe(201);
    expect(created().totalCents).toBe(22500);
    expect(JSON.stringify(created().lines)).not.toMatch(/deposit/i);
    const { data } = await res.json();
    expect(data.warnings).toHaveLength(1);
    expect(data.warnings[0].message).toContain(warning);
  });

  it.each([
    ['a draft contract', { status: 'DRAFT' }, {}, 'DEPOSIT', 'as sent before'],
    ['a void contract', { status: 'VOID' }, {}, 'DEPOSIT', 'voided'],
    ['a gifted session', {}, { clauses: { gifted: true } }, 'BALANCE', 'gifted'],
    ['a contract with no deposit', {}, { clauses: { deposit: false } }, 'DEPOSIT', 'no deposit'],
    [
      'a second deposit',
      { invoices: [depositInvoice({})] },
      {},
      'DEPOSIT',
      'already has a deposit'
    ],
    [
      'a second balance',
      { invoices: [depositInvoice({ kind: 'BALANCE' })] },
      {},
      'BALANCE',
      'already has a balance'
    ]
  ])('refuses %s', async (_name, row, details, kind, message) => {
    db.contract.findUnique.mockResolvedValue(contractRow(row, details));
    const res = await post({ contractId: 'con_1', kind });
    expect(res.status).toBe(409);
    expect((await errorOf(res)).message).toContain(message);
    expect(db.invoice.create).not.toHaveBeenCalled();
  });

  it('refuses extra images on an event', async () => {
    db.contract.findUnique.mockResolvedValue(contractRow({}, { jobType: 'AS_IT_UNFOLDS' }));
    const res = await post({ contractId: 'con_1', kind: 'BALANCE', extraImages: 1 });
    expect(res.status).toBe(400);
  });
});

describe('editing a draft', () => {
  it('works out the total itself', async () => {
    const lines = [line('Prints', 1999, 3), line('Credit', -500)];
    await patch({ fields: { lines, dueOn: '2027-03-01' }, expectedUpdatedAt: SAVED_AT });
    expect(db.invoice.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv_1', status: 'DRAFT', updatedAt: new Date(SAVED_AT) },
      data: { lines, totalCents: 5497, dueOn: new Date('2027-03-01T00:00:00Z') }
    });
  });

  it.each([
    { totalCents: 1 },
    { status: 'PAID' },
    { number: 'EAC-2027-999' },
    { dueOn: '2027-02-30' },
    { lines: [line('Half', 1, 0.5)] },
    { lines: Array(50).fill(line('Too much', 10000000, 1000)) }
  ])('rejects %j', async (fields) => {
    expect((await patch({ fields })).status).toBe(400);
    expect(db.invoice.updateMany).not.toHaveBeenCalled();
  });

  it.each(['ISSUED', 'PAID', 'VOID'])('refuses to edit or delete when %s', async (status) => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status }));
    db.invoice.deleteMany.mockResolvedValue({ count: 0 });
    expect((await patch({ fields: { notes: 'x' } })).status).toBe(409);
    expect((await DELETE(request('DELETE'), params)).status).toBe(409);
    expect(db.invoice.updateMany).not.toHaveBeenCalled();
    expect(db.invoice.deleteMany.mock.calls[0][0].where.status).toBe('DRAFT');
  });

  it('reports a clash when the invoice was saved since', async () => {
    db.invoice.updateMany.mockResolvedValue({ count: 0 });
    const res = await patch({ fields: { notes: 'x' }, expectedUpdatedAt: SAVED_AT });
    expect(res.status).toBe(409);
  });
});

describe('issuing', () => {
  it('numbers and freezes the invoice', async () => {
    db.invoice.findUnique.mockResolvedValue(
      invoiceRow({ totalCents: 1, dueOn: new Date('2027-02-15T00:00:00Z') })
    );
    await patch({ status: 'ISSUED' });
    expect(db.invoiceCounter.upsert).toHaveBeenCalledWith({
      where: { year: 2027 },
      create: { year: 2027, lastSequence: 1 },
      update: { lastSequence: { increment: 1 } }
    });
    expect(db.invoice.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv_1', status: 'DRAFT', updatedAt: new Date(SAVED_AT) },
      data: {
        status: 'ISSUED',
        number: 'EAC-2027-007',
        issuedOn: new Date('2027-02-01T00:00:00Z'),
        totalCents: 5000,
        document: {
          number: 'EAC-2027-007',
          issuedOn: '2027-02-01',
          dueOn: '2027-02-15',
          from: business,
          billTo: 'Ana Sample\nana@example.com',
          lines: [line('Prints', 2500, 2)],
          notes: 'Thanks'
        }
      }
    });
  });

  it('uses the BC year on New Year’s Eve', async () => {
    vi.setSystemTime(new Date('2027-01-01T06:30:00Z'));
    await patch({ status: 'ISSUED' });
    expect(db.invoiceCounter.upsert.mock.calls[0][0].where).toEqual({ year: 2026 });
    expect(db.invoice.updateMany.mock.calls[0][0].data.document.issuedOn).toBe('2026-12-31');
  });

  it('numbers a backdated invoice in the year of its date', async () => {
    await patch({ status: 'ISSUED', issuedOn: '2026-12-30' });
    expect(db.invoiceCounter.upsert.mock.calls[0][0].where).toEqual({ year: 2026 });
    expect(db.invoice.updateMany.mock.calls[0][0].data.number).toBe('EAC-2026-007');
  });

  it.each(['2027-02-02', '2025-12-31', '0227-02-01'])('refuses the date %s', async (issuedOn) => {
    expect((await patch({ status: 'ISSUED', issuedOn })).status).toBe(400);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('lists what’s missing without using a number', async () => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ billTo: '', lines: [] }));
    db.businessProfile.findUnique.mockResolvedValue(null);
    const res = await patch({ status: 'ISSUED' });
    expect(res.status).toBe(400);
    expect((await errorOf(res)).details.problems).toHaveLength(3);
    expect(db.invoiceCounter.upsert).not.toHaveBeenCalled();
  });

  it('fails the whole transaction if the draft changed while it was being issued', async () => {
    db.invoice.updateMany.mockResolvedValue({ count: 0 });
    const res = await patch({ status: 'ISSUED' });
    expect(res.status).toBe(409);
    // The callback has to reject, because that's what puts the counter back.
    await expect(db.$transaction.mock.results[0].value).rejects.toThrow();
  });

  it('refuses a stale copy of the draft', async () => {
    const res = await patch({ status: 'ISSUED', expectedUpdatedAt: '2027-01-31T00:00:00.000Z' });
    expect(res.status).toBe(409);
    expect(db.invoiceCounter.upsert).not.toHaveBeenCalled();
  });

  it('names the number if it’s already taken', async () => {
    db.invoice.updateMany.mockRejectedValue(Object.assign(new Error('dup'), { code: 'P2002' }));
    const res = await patch({ status: 'ISSUED' });
    expect(res.status).toBe(409);
    expect((await errorOf(res)).message).toContain('EAC-2027-007 is already used');
  });
});

describe('status changes', () => {
  const requests = {
    ISSUED: { status: 'ISSUED' },
    PAID: { status: 'PAID', paymentMethod: 'CASH' },
    VOID: { status: 'VOID' }
  };

  it.each([
    ['DRAFT', 'PAID'],
    ['DRAFT', 'VOID'],
    ['ISSUED', 'ISSUED'],
    ['PAID', 'PAID'],
    ['PAID', 'VOID'],
    ['VOID', 'ISSUED'],
    ['VOID', 'PAID'],
    ['VOID', 'VOID']
  ] as const)('refuses %s to %s', async (from, to) => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status: from }));
    expect((await patch(requests[to])).status).toBe(409);
    expect(db.invoice.updateMany).not.toHaveBeenCalled();
  });

  it('records a payment, today in BC unless told otherwise', async () => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status: 'ISSUED' }));
    await patch(requests.PAID);
    await patch({ ...requests.PAID, paidOn: '2027-01-15' });
    expect(db.invoice.updateMany.mock.calls.map(([call]) => call)).toEqual(
      ['2027-02-01', '2027-01-15'].map((day) => ({
        where: { id: 'inv_1', status: 'ISSUED' },
        data: {
          status: 'PAID',
          paidOn: new Date(`${day}T00:00:00Z`),
          paymentMethod: 'CASH'
        }
      }))
    );
  });

  it('needs a method, and a date that isn’t in the future', async () => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status: 'ISSUED' }));
    expect((await patch({ status: 'PAID' })).status).toBe(400);
    expect((await patch({ ...requests.PAID, paidOn: '2027-02-02' })).status).toBe(400);
  });

  it('undoes a payment, but not from a request to issue on a date', async () => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status: 'PAID' }));
    expect((await patch({ status: 'ISSUED', issuedOn: '2027-02-01' })).status).toBe(409);
    await patch({ status: 'ISSUED' });
    expect(db.invoice.updateMany).toHaveBeenCalledTimes(1);
    expect(db.invoice.updateMany).toHaveBeenCalledWith({
      where: { id: 'inv_1', status: 'PAID' },
      data: { status: 'ISSUED', paidOn: null, paymentMethod: null }
    });
  });

  it('keeps the number when voiding', async () => {
    db.invoice.findUnique.mockResolvedValue(invoiceRow({ status: 'ISSUED' }));
    await patch(requests.VOID);
    expect(db.invoice.updateMany.mock.calls[0][0].data).toEqual({
      status: 'VOID',
      voidedAt: new Date()
    });
  });
});

describe('export', () => {
  const exportYear = (year: string) => EXPORT(request('GET', undefined, `/export?year=${year}`));

  it.each(['', '27', '2027-01', '1999'])('refuses the year %j', async (year) => {
    expect((await exportYear(year)).status).toBe(400);
  });

  it('downloads a year in number order, without drafts', async () => {
    db.invoice.findMany.mockResolvedValue(
      ['EAC-2027-1000', 'EAC-2027-999'].map((number) =>
        invoiceRow({ number, status: 'ISSUED', issuedOn: new Date('2027-02-01T00:00:00Z') })
      )
    );
    const res = await exportYear('2027');
    expect(res.headers.get('content-disposition')).toContain('invoices-2027.csv');
    expect(db.invoice.findMany).toHaveBeenCalledWith({
      where: {
        status: { in: ['ISSUED', 'PAID', 'VOID'] },
        issuedOn: {
          gte: new Date('2027-01-01T00:00:00Z'),
          lte: new Date('2027-12-31T00:00:00Z')
        }
      }
    });
    const text = await res.text();
    expect(text.indexOf('EAC-2027-999')).toBeLessThan(text.indexOf('EAC-2027-1000'));
  });
});
