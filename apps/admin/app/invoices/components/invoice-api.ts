import type { InvoiceView } from '../../lib/invoices';

export class InvoiceRequestError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

/** Calls the invoice API and returns the invoice, or throws with a message to show. */
export const invoiceRequest = async (
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: object
): Promise<InvoiceView> => {
  const res = await fetch(`/api/invoices${path}`, {
    method,
    // Lets a save finish if the page is closed while it's on its way.
    keepalive: true,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  }).catch(() => {
    throw new InvoiceRequestError('Couldn’t reach the server. Check your connection.', 0);
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.ok) {
    throw new InvoiceRequestError(
      res.status === 401
        ? 'You’ve been signed out. Log in again in another tab, then retry.'
        : (payload?.error?.message ?? 'Something went wrong. Please try again.'),
      res.status
    );
  }
  return payload.data;
};
