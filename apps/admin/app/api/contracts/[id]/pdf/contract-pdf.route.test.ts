import { buildContractDocument, ContractDetailsSchema } from '@repo/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  contractFindUnique: vi.fn(),
  businessFindUnique: vi.fn(),
  renderDocumentPdf: vi.fn()
}));

vi.mock('../../../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('../../../../lib/documents/document-pdf', () => ({
  renderDocumentPdf: mocks.renderDocumentPdf
}));
vi.mock('@repo/db', () => ({
  prisma: {
    contract: { findUnique: mocks.contractFindUnique },
    businessProfile: { findUnique: mocks.businessFindUnique }
  }
}));

import { GET } from './route';

const profile = (name: string) => ({
  legalName: 'Test Owner',
  businessName: name,
  mailingAddress: '1 Example St',
  email: 'studio@example.com',
  etransferEmail: 'pay@example.com'
});
const details = (clauses = {}) =>
  ContractDetailsSchema.parse({ clientName: 'Alex Client', clauses, event: { name: 'Gala' } });
const draft = (clauses = {}) => ({
  status: 'DRAFT',
  details: details(clauses),
  document: null,
  business: null
});
const sent = (clauses = {}) => ({
  status: 'SENT',
  details: details(clauses),
  document: buildContractDocument(details(clauses), profile('Stored Studio')),
  business: profile('Stored Studio')
});

const get = (query = '') =>
  GET(new Request(`http://localhost/api/contracts/c_1/pdf${query}`), { params: { id: 'c_1' } });
const drawn = () => JSON.stringify(mocks.renderDocumentPdf.mock.calls[0][0]);
const options = () => mocks.renderDocumentPdf.mock.calls[0][1];

describe('GET /api/contracts/[id]/pdf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminSession.mockReturnValue(null);
    mocks.contractFindUnique.mockResolvedValue(draft());
    mocks.businessFindUnique.mockResolvedValue({ id: 'default', ...profile('Current Studio') });
    mocks.renderDocumentPdf.mockResolvedValue(Buffer.from('%PDF-'));
  });

  it('refuses without a session, before reading anything', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await get()).status).toBe(401);
    expect(mocks.contractFindUnique).not.toHaveBeenCalled();
  });

  it('builds a draft from the current settings and marks it', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('content-disposition')).toBe(
      'inline; filename="Session-Agreement-Alex-Client-DRAFT.pdf"'
    );
    expect(drawn()).toContain('Current Studio');
    expect(options()).toEqual({ draft: true, void: false });
  });

  it('uses bracketed stand-ins when Settings is empty', async () => {
    mocks.businessFindUnique.mockResolvedValue(null);
    await get();
    expect(drawn()).toContain('[Business name]');
  });

  it('draws the stored copy once sent, whatever Settings say now', async () => {
    mocks.contractFindUnique.mockResolvedValue(sent());
    const res = await get('?download=1');
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="Session-Agreement-Alex-Client.pdf"'
    );
    expect(mocks.renderDocumentPdf.mock.calls[0][0]).toEqual(sent().document);
    expect(options()).toEqual({ draft: false, void: false });
    expect(mocks.businessFindUnique).not.toHaveBeenCalled();
  });

  it('uses the stored business for the extras of a sent contract', async () => {
    mocks.contractFindUnique.mockResolvedValue(sent({ minorsEvent: true, passionProjects: true }));
    const consent = await get('?part=consent');
    expect(consent.headers.get('content-disposition')).toContain('Photo-Consent-Under-19-Gala.pdf');
    expect(drawn()).toContain('Stored Studio');
    expect((await get('?part=release')).status).toBe(200);
  });

  it('has no extras unless their clause is on', async () => {
    expect((await get('?part=consent')).status).toBe(404);
    expect((await get('?part=release')).status).toBe(404);
    expect((await get('?part=other')).status).toBe(404);
    mocks.contractFindUnique.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    expect(mocks.renderDocumentPdf).not.toHaveBeenCalled();
  });

  it('refuses to guess at a stored copy it cannot read', async () => {
    mocks.contractFindUnique.mockResolvedValue({ ...sent(), document: { title: 'x' } });
    expect((await get()).status).toBe(500);
    expect(mocks.renderDocumentPdf).not.toHaveBeenCalled();
  });

  it('marks a void contract', async () => {
    mocks.contractFindUnique.mockResolvedValue({ ...sent(), status: 'VOID' });
    const res = await get();
    expect(options()).toEqual({ draft: false, void: true });
    expect(res.headers.get('content-disposition')).toContain('Alex-Client-VOID.pdf');
  });
});
