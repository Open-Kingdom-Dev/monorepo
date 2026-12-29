import type { CookieOptions, Request } from 'express';

/** Reads one cookie. Session IDs are base64url, so no decoding is needed. */
export function readCookie(
  req: Pick<Request, 'headers'>,
  name: string
): string | undefined {
  for (const pair of (req.headers.cookie ?? '').split(';')) {
    const separator = pair.indexOf('=');
    if (separator !== -1 && pair.slice(0, separator).trim() === name) {
      return pair.slice(separator + 1).trim() || undefined;
    }
  }
  return undefined;
}

/**
 * Browsers accept a `__Host-` cookie only from this exact host, so another
 * subdomain can't set one that shadows the real session.
 */
export const SESSION_COOKIE_NAME = '__Host-ok_session';

/** `Secure` cookies also work on http://localhost, except in Safari. */
export const SESSION_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
};
