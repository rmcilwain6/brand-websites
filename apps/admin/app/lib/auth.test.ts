import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  createAdminSessionToken,
  createGalleryAccessToken,
  requireAdminSession,
  verifyAdminSessionToken,
  verifyGalleryAccessToken
} from './auth';

const requestWith = (token: string): Request =>
  new Request('http://localhost/api/health', { headers: { cookie: `admin_session=${token}` } });

describe('token types', () => {
  beforeAll(() => {
    vi.stubEnv('ADMIN_PASSWORD', 'test-password');
    vi.stubEnv('AUTH_SECRET', 'test-secret');
  });

  afterEach(() => vi.useRealTimers());

  it('verifies an admin session token as an admin session only', () => {
    const token = createAdminSessionToken();

    expect(verifyAdminSessionToken(token)).toBe(true);
    expect(requireAdminSession(requestWith(token))).toBeNull();
    expect(verifyGalleryAccessToken(token, 'access')).toBeNull();
  });

  it('verifies a gallery access token as gallery access only', () => {
    const token = createGalleryAccessToken('gallery-1', 'access');

    expect(verifyGalleryAccessToken(token, 'access')).toBe('gallery-1');
    expect(verifyAdminSessionToken(token)).toBe(false);
    expect(requireAdminSession(requestWith(token))?.status).toBe(401);
  });

  it('rejects an expired admin session token', () => {
    const token = createAdminSessionToken();

    vi.useFakeTimers({ now: Date.now() + 1000 * 60 * 60 * 24 * 8 });
    expect(verifyAdminSessionToken(token)).toBe(false);
  });
});
