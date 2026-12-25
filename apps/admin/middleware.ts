import { NextResponse, type NextRequest } from 'next/server';

import { ADMIN_PATH_HEADER } from './app/lib/access-log';

/** Passes the path to requireAdminPage() for logging. Session checks don't happen here. */
export const middleware = (req: NextRequest): NextResponse => {
  const headers = new Headers(req.headers);
  headers.set(ADMIN_PATH_HEADER, req.nextUrl.pathname);

  return NextResponse.next({ request: { headers } });
};

export const config = {
  matcher: ['/((?!api/|_next/).*)']
};
