import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { getSessionCookieName, verifyAdminSessionToken } from './auth';

/**
 * Redirects to /login unless the request has a valid admin session.
 *
 * Call it first in every admin page.tsx and section layout.tsx.
 */
export const requireAdminPage = (): void => {
  const token = cookies().get(getSessionCookieName())?.value;

  if (!verifyAdminSessionToken(token)) {
    redirect('/login');
  }
};
