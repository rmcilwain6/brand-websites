import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { ADMIN_PATH_HEADER, logAccessEvent } from './access-log';
import { getSessionCookieName, verifyAdminSessionToken } from './auth';

/** Cached per request, so a layout and its page produce one log line between them. */
const logSignedOutRequest = cache((): void => {
  logAccessEvent('signed_out_request', headers().get(ADMIN_PATH_HEADER) ?? 'unknown');
});

/**
 * Redirects to /login unless the request has a valid admin session.
 *
 * Call it first in every admin page.tsx and section layout.tsx.
 */
export const requireAdminPage = (): void => {
  const token = cookies().get(getSessionCookieName())?.value;

  if (!verifyAdminSessionToken(token)) {
    logSignedOutRequest();
    redirect('/login');
  }
};
