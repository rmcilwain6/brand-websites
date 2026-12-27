export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/** Calls an admin API from the browser. Returns `data`, or throws an error that can be shown. */
export const requestJson = async <T>(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      cache: 'no-store',
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
    });
  } catch {
    throw new RequestError('Couldn’t reach the server. Check your connection.', 0);
  }
  const payload = await res.json().catch(() => null);
  if (res.ok && payload?.ok) return payload.data as T;
  if (res.status === 401) {
    throw new RequestError('You’re signed out. Sign in in another tab, then try again.', 401);
  }
  throw new RequestError(payload?.error?.message ?? 'Something went wrong.', res.status);
};

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong.';
