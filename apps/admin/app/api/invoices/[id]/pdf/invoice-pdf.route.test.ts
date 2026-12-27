import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  invoiceFindUnique: vi.fn(),
  businessFindUnique: vi.fn(),
  renderInvoicePdf: vi.fn()
}));

vi.mock('../../../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('../../../../lib/documents/invoice-pdf', () => ({
  renderInvoicePdf: mocks.renderInvoicePdf
}));
vi.mock('@repo/db', () => ({
  prisma: {
    invoice: { findUnique: mocks.invoiceFindUnique },
    businessProfile: { findUnique: mocks.businessFindUnique }
  }
}));

import { GET } from './route';

const lines = [{ description: '50% deposit', quantity: 1, unitCents: 11200 }];
const stored = {
  number: 'EAC-2027-001',
  issuedOn: '2027-01-05',
  dueOn: null,
  from: {
    legalName: 'Test Owner',
    businessName: 'Stored Studio',
    mailingAddress: '1 Example St',
    email: 'studio@example.com',
    etransferEmail: 'pay@example.com'
  },
  billTo: 'Alex Client',
  lines,
  notes: ''
};
const row = (over = {}) => ({
  status: 'DRAFT',
  clientName: 'Alex Client',
  billTo: 'Alex Client\nalex@example.com',
  lines,
  notes: 'Thanks',
  dueOn: new Date('2027-01-12T00:00:00Z'),
  issuedOn: null,
  document: null,
  ...over
});

const get = (query = '') =>
  GET(new Request(`http://localhost/api/invoices/i_1/pdf${query}`), { params: { id: 'i_1' } });

describe('GET /api/invoices/[id]/pdf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminSession.mockReturnValue(null);
    mocks.invoiceFindUnique.mockResolvedValue(row());
    mocks.businessFindUnique.mockResolvedValue(null);
    mocks.renderInvoicePdf.mockResolvedValue(Buffer.from('%PDF-'));
  });

  it('refuses without a session, before reading anything', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await get()).status).toBe(401);
    expect(mocks.invoiceFindUnique).not.toHaveBeenCalled();
  });

  it('builds a draft from the row', async () => {
    const res = await get();
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toBe(
      'inline; filename="Invoice-Alex-Client-DRAFT.pdf"'
    );
    const [invoice, options] = mocks.renderInvoicePdf.mock.calls[0];
    expect(invoice).toMatchObject({ dueOn: '2027-01-12', lines, notes: 'Thanks' });
    expect(invoice.from.businessName).toBe('[Business name]');
    expect(options).toEqual({ draft: true, void: false });
  });

  it('draws the stored copy once issued', async () => {
    mocks.invoiceFindUnique.mockResolvedValue(row({ status: 'ISSUED', document: stored }));
    const res = await get('?download=1');
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="EAC-2027-001-Invoice.pdf"'
    );
    expect(mocks.renderInvoicePdf).toHaveBeenCalledWith(stored, { draft: false, void: false });
    expect(mocks.businessFindUnique).not.toHaveBeenCalled();
  });

  it('marks a void invoice', async () => {
    mocks.invoiceFindUnique.mockResolvedValue(row({ status: 'VOID', document: stored }));
    const res = await get();
    expect(mocks.renderInvoicePdf).toHaveBeenCalledWith(stored, { draft: false, void: true });
    expect(res.headers.get('content-disposition')).toContain('EAC-2027-001-Invoice-VOID.pdf');
  });

  it('answers 404 for a missing invoice and 500 for an unreadable copy', async () => {
    mocks.invoiceFindUnique.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    mocks.invoiceFindUnique.mockResolvedValue(row({ status: 'ISSUED', document: {} }));
    expect((await get()).status).toBe(500);
    expect(mocks.renderInvoicePdf).not.toHaveBeenCalled();
  });
});
