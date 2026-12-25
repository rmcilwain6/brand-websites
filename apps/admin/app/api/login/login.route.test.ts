import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const attempt = async (password: string): Promise<Response> => {
  const { POST } = await import('./route');
  return POST(
    new Request('http://localhost/api/login?next=secret-query', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.9' },
      body: new URLSearchParams({ password })
    })
  );
};

describe('POST /api/login', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

  beforeEach(() => {
    vi.resetModules();
    warn.mockClear();
    vi.stubEnv('ADMIN_PASSWORD', 'right-password');
    vi.stubEnv('AUTH_SECRET', 'test-secret');
  });

  afterEach(() => vi.unstubAllEnvs());

  it('logs a failed login with the time and path only', async () => {
    const res = await attempt('wrong-password');

    expect(res.headers.get('location')).toBe('http://localhost/login?error=1');
    expect(warn).toHaveBeenCalledTimes(1);
    const [label, details] = warn.mock.calls[0] as [string, string];
    expect(label).toBe('[access] login_failed');
    expect(JSON.parse(details)).toEqual({ time: expect.any(String), path: '/api/login' });
  });

  it('does not log a successful login', async () => {
    const res = await attempt('right-password');

    expect(res.headers.get('location')).toBe('http://localhost/galleries');
    expect(warn).not.toHaveBeenCalled();
  });
});
