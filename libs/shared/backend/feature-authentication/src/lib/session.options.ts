export const SESSION_OPTIONS = 'SESSION_OPTIONS';

const MINUTE_MS = 60_000;

export interface SessionOptions {
  /** A session unused for this long ends. Default: 30 minutes. */
  idleTimeoutMs: number;
  /** A session ends this long after login, however active. Default: 12 hours. */
  absoluteLifetimeMs: number;
  /** Default: `ok_session`. */
  cookieName: string;
}

export const DEFAULT_SESSION_OPTIONS: SessionOptions = {
  idleTimeoutMs: 30 * MINUTE_MS,
  absoluteLifetimeMs: 12 * 60 * MINUTE_MS,
  cookieName: 'ok_session',
};

/**
 * Applies the defaults and rejects durations that aren't positive numbers. A
 * NaN from a mistyped env var would otherwise make every expiry check false,
 * and sessions would never end.
 */
export function resolveSessionOptions(
  options: Partial<SessionOptions> = {}
): SessionOptions {
  const resolved: SessionOptions = {
    idleTimeoutMs:
      options.idleTimeoutMs ?? DEFAULT_SESSION_OPTIONS.idleTimeoutMs,
    absoluteLifetimeMs:
      options.absoluteLifetimeMs ?? DEFAULT_SESSION_OPTIONS.absoluteLifetimeMs,
    cookieName: options.cookieName ?? DEFAULT_SESSION_OPTIONS.cookieName,
  };

  for (const key of ['idleTimeoutMs', 'absoluteLifetimeMs'] as const) {
    if (!Number.isFinite(resolved[key]) || resolved[key] <= 0) {
      throw new Error(`Session option ${key} must be a positive number`);
    }
  }

  return resolved;
}
