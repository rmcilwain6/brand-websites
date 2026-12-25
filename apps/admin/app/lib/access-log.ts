/** Request header the middleware uses to pass the requested path to server components. */
export const ADMIN_PATH_HEADER = 'x-admin-path';

type AccessEvent = 'login_failed' | 'signed_out_request';

/** Records the time and path only. Don't add IP addresses, cookies, query strings or form values. */
export const logAccessEvent = (event: AccessEvent, path: string): void => {
  console.warn(`[access] ${event}`, JSON.stringify({ time: new Date().toISOString(), path }));
};
