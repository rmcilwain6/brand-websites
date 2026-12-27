import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn()
}));

vi.mock('../../lib/auth', () => ({ requireAdminSession: mocks.requireAdminSession }));
vi.mock('@repo/db', () => ({
  prisma: { businessProfile: { findUnique: mocks.findUnique, upsert: mocks.upsert } }
}));

import { GET, PUT } from './route';

const profile = {
  legalName: 'Test Owner',
  businessName: 'Test Studio',
  mailingAddress: '1 Example St\nVictoria, BC',
  email: 'studio@example.com',
  etransferEmail: 'pay@example.com'
};
const url = 'http://localhost/api/business-profile';
const put = (body: unknown) => PUT(new Request(url, { method: 'PUT', body: JSON.stringify(body) }));

describe('/api/business-profile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminSession.mockReturnValue(null);
  });

  it('requires an admin session', async () => {
    mocks.requireAdminSession.mockReturnValue(new Response(null, { status: 401 }));
    expect((await GET(new Request(url))).status).toBe(401);
    expect((await put(profile)).status).toBe(401);
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('returns null until it has been filled in, then only the profile fields', async () => {
    mocks.findUnique.mockResolvedValueOnce(null);
    expect((await (await GET(new Request(url))).json()).data).toBeNull();
    mocks.findUnique.mockResolvedValueOnce({ id: 'default', createdAt: new Date(), ...profile });
    expect((await (await GET(new Request(url))).json()).data).toEqual(profile);
  });

  it('saves to the one row', async () => {
    expect((await put(profile)).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { id: 'default' },
      create: { id: 'default', ...profile },
      update: profile
    });
  });

  it('refuses a missing address or bad email', async () => {
    expect((await put({ ...profile, mailingAddress: ' ' })).status).toBe(400);
    expect((await put({ ...profile, etransferEmail: 'nope' })).status).toBe(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
