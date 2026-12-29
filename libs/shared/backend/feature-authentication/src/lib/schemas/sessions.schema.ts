import { sqliteTable, sqliteTableCreator } from 'drizzle-orm/sqlite-core';
import * as t from 'drizzle-orm/sqlite-core';

import { users } from '@open-kingdom/shared-backend-data-access-users';
import type { UsersSchema } from '@open-kingdom/shared-backend-data-access-users';

export const SessionsTableName = 'sessions';

/**
 * Builds the sessions table, optionally namespaced (see `createUsersSchema`).
 * `deps.users` is the users table the foreign key targets, so a prefixed
 * instance points at the matching prefixed users table.
 */
export function createSessionsSchema(
  deps: { users: UsersSchema['users'] },
  prefix = ''
) {
  const table = prefix
    ? sqliteTableCreator((name) => `${prefix}${name}`)
    : sqliteTable;

  const sessions = table(
    SessionsTableName,
    {
      // SHA-256 of the session ID. The ID itself exists only in the user's
      // cookie, so a leaked database can't be used to sign in.
      idHash: t.text('id_hash').primaryKey(),
      userId: t
        .int('user_id')
        .notNull()
        .references(() => deps.users.id, { onDelete: 'cascade' }),
      createdAt: t.int('created_at').notNull(),
      lastSeenAt: t.int('last_seen_at').notNull(),
      expiresAt: t.int('expires_at').notNull(),
    },
    (columns) => [t.index(`${prefix}sessions_user_id_idx`).on(columns.userId)]
  );

  return { sessions };
}

export type SessionsSchema = ReturnType<typeof createSessionsSchema>;

export const { sessions } = createSessionsSchema({ users });

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
