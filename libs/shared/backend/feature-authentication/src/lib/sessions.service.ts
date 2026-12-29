import { createHash, randomBytes } from 'crypto';

import { Inject, Injectable } from '@nestjs/common';
import { eq, lte, or } from 'drizzle-orm';
import { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';

import { DB_TAG, SCHEMA_TAG } from '@open-kingdom/shared-poly-util-constants';

import type { Session, SessionsSchema } from './schemas';
import { SESSION_OPTIONS } from './session.options';
import type { SessionOptions } from './session.options';

// Last-seen is written at most this often, so reads don't each cost a write.
const MAX_TOUCH_INTERVAL_MS = 60_000;

function hashSessionId(sessionId: string): string {
  return createHash('sha256').update(sessionId).digest('hex');
}

@Injectable()
export class SessionsService {
  private readonly sessions: SessionsSchema['sessions'];
  private readonly touchIntervalMs: number;

  constructor(
    @Inject(DB_TAG) private readonly db: BetterSQLite3Database<SessionsSchema>,
    @Inject(SCHEMA_TAG) schema: SessionsSchema,
    @Inject(SESSION_OPTIONS) private readonly options: SessionOptions
  ) {
    this.sessions = schema.sessions;
    this.touchIntervalMs = Math.min(
      MAX_TOUCH_INTERVAL_MS,
      options.idleTimeoutMs / 10
    );
  }

  /** Stores a new session and returns its ID, which is never stored itself. */
  async create(userId: number): Promise<string> {
    const now = Date.now();
    await this.deleteExpired(now);

    const sessionId = randomBytes(32).toString('base64url');
    await this.db.insert(this.sessions).values({
      idHash: hashSessionId(sessionId),
      userId,
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + this.options.absoluteLifetimeMs,
    });
    return sessionId;
  }

  /** Returns the live session for an ID, or undefined if unknown or expired. */
  async findActive(sessionId: string): Promise<Session | undefined> {
    const now = Date.now();
    const idHash = hashSessionId(sessionId);
    const [session] = await this.db
      .select()
      .from(this.sessions)
      .where(eq(this.sessions.idHash, idHash));

    if (!session) return undefined;

    if (
      session.expiresAt <= now ||
      session.lastSeenAt + this.options.idleTimeoutMs <= now
    ) {
      await this.delete(sessionId);
      return undefined;
    }

    if (now - session.lastSeenAt >= this.touchIntervalMs) {
      await this.db
        .update(this.sessions)
        .set({ lastSeenAt: now })
        .where(eq(this.sessions.idHash, idHash));
      return { ...session, lastSeenAt: now };
    }

    return session;
  }

  async delete(sessionId: string): Promise<void> {
    await this.db
      .delete(this.sessions)
      .where(eq(this.sessions.idHash, hashSessionId(sessionId)));
  }

  private async deleteExpired(now: number): Promise<void> {
    await this.db
      .delete(this.sessions)
      .where(
        or(
          lte(this.sessions.expiresAt, now),
          lte(this.sessions.lastSeenAt, now - this.options.idleTimeoutMs)
        )
      );
  }
}
