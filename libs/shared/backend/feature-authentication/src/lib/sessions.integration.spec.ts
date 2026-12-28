/**
 * Boots the auth module with the session guard over a real SQLite database and
 * drives it over HTTP, the way a browser app would.
 */
import {
  Controller,
  Get,
  Global,
  INestApplication,
  Module,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import Database from 'better-sqlite3';
import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from 'drizzle-kit/api';
import { BetterSQLite3Database, drizzle } from 'drizzle-orm/better-sqlite3';
import { createHash } from 'crypto';

import {
  createUsersSchema,
  UsersService,
} from '@open-kingdom/shared-backend-data-access-users';
import {
  PermissionGuard,
  Public,
  ROLE_RESOLVER,
} from '@open-kingdom/shared-backend-util-rbac';
import { DB_TAG, SCHEMA_TAG } from '@open-kingdom/shared-poly-util-constants';

import { OpenKingdomFeatureBackendAuthModule } from './feature-backend-auth.module';
import { createSessionsSchema } from './schemas';
import { SessionAuthGuard } from './session-auth.guard';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Prefixed, so the test also covers an embedded host's composed schema.
const usersSchema = createUsersSchema('t_');
const schema = {
  ...usersSchema,
  ...createSessionsSchema({ users: usersSchema.users }, 't_'),
};

@Controller()
class OpenController {
  @Public()
  @Get('open')
  open() {
    return { ok: true };
  }
}

describe('server sessions', () => {
  let app: INestApplication;
  let baseUrl: string;
  let sqlite: Database.Database;
  let db: BetterSQLite3Database<typeof schema>;
  let userId: number;
  let role: string;
  let now: number;

  beforeAll(async () => {
    sqlite = new Database(':memory:');
    const empty = await generateSQLiteDrizzleJson({});
    const target = await generateSQLiteDrizzleJson(
      schema,
      empty.id,
      'snake_case'
    );
    for (const sql of await generateSQLiteMigration(empty, target)) {
      sqlite.exec(sql);
    }
    db = drizzle(sqlite, { schema, casing: 'snake_case' });

    @Global()
    @Module({
      providers: [
        { provide: DB_TAG, useValue: db },
        { provide: SCHEMA_TAG, useValue: schema },
      ],
      exports: [DB_TAG, SCHEMA_TAG],
    })
    class TestDatabaseModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [
        TestDatabaseModule,
        OpenKingdomFeatureBackendAuthModule.forRoot({
          session: { idleTimeoutMs: 30 * MINUTE, absoluteLifetimeMs: 2 * HOUR },
        }),
      ],
      controllers: [OpenController],
      providers: [
        {
          provide: ROLE_RESOLVER,
          useValue: {
            findPrimaryRole: async () => role,
            findPermissions: async () => [`${role}:read`],
          },
        },
        { provide: APP_GUARD, useClass: SessionAuthGuard },
        { provide: APP_GUARD, useClass: PermissionGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    await app?.close();
    sqlite?.close();
  });

  beforeEach(async () => {
    now = Date.now();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    role = 'guest';
    db.delete(schema.users).run();
    const user = await app.get(UsersService, { strict: false }).create({
      email: 'ada@example.test',
      firstName: 'Ada',
      lastName: 'Lovelace',
      password: 'correct horse',
    });
    userId = user.id;
  });

  afterEach(() => jest.restoreAllMocks());

  const login = (password = 'correct horse', cookie = '') =>
    fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({ email: 'ada@example.test', password }),
    });

  const signIn = async (cookie = '') => {
    const response = await login(undefined, cookie);
    return (response.headers.get('set-cookie') ?? '').split(';')[0];
  };

  const me = (cookie = '') =>
    fetch(`${baseUrl}/auth/me`, { headers: { cookie } });

  const storedSessions = () => db.select().from(schema.sessions).all();

  it('puts the session ID in a protected cookie and nowhere in the body', async () => {
    const response = await login();

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    const attributes = (response.headers.get('set-cookie') ?? '').split('; ');
    expect(attributes[0]).toMatch(/^__Host-ok_session=[\w-]{43}$/);
    expect(attributes).toEqual(
      expect.arrayContaining(['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/'])
    );
  });

  it('stores only a hash of the session ID', async () => {
    const sessionId = (await signIn()).split('=')[1];

    expect(storedSessions()).toEqual([
      {
        idHash: createHash('sha256').update(sessionId).digest('hex'),
        userId,
        createdAt: now,
        lastSeenAt: now,
        expiresAt: now + 2 * HOUR,
      },
    ]);
  });

  it('sets no cookie for wrong credentials', async () => {
    const response = await login('wrong');

    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(storedSessions()).toEqual([]);
  });

  it('returns the current user and permissions, never the password', async () => {
    const response = await me(`theme=dark; ${await signIn()}; other=1`);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      id: userId,
      email: 'ada@example.test',
      firstName: 'Ada',
      lastName: 'Lovelace',
      role: 'guest',
      permissions: ['guest:read'],
    });
  });

  it('rejects a missing or unknown session, but leaves public routes open', async () => {
    expect((await me()).status).toBe(401);
    expect((await me('__Host-ok_session=made-up')).status).toBe(401);
    expect((await fetch(`${baseUrl}/open`)).status).toBe(200);
  });

  it('rejects the stored hash used as a session ID', async () => {
    await signIn();

    const [{ idHash }] = storedSessions();
    expect((await me(`__Host-ok_session=${idHash}`)).status).toBe(401);
  });

  it('issues a new ID on every login and ends the one the browser had', async () => {
    const first = await signIn();
    const second = await signIn(first);

    expect(second).not.toBe(first);
    expect((await me(first)).status).toBe(401);
    expect((await me(second)).status).toBe(200);
  });

  it('keeps sessions in other browsers when signing in again', async () => {
    const laptop = await signIn();
    await signIn();

    expect((await me(laptop)).status).toBe(200);
  });

  it('ends an idle session', async () => {
    const cookie = await signIn();

    now += 30 * MINUTE;

    expect((await me(cookie)).status).toBe(401);
    expect(storedSessions()).toEqual([]);
  });

  it('keeps an active session past the idle timeout, up to its absolute lifetime', async () => {
    const cookie = await signIn();

    for (let elapsed = 20; elapsed < 120; elapsed += 20) {
      now += 20 * MINUTE;
      expect((await me(cookie)).status).toBe(200);
    }

    now += 20 * MINUTE;
    expect((await me(cookie)).status).toBe(401);
  });

  it('removes expired sessions at the next login', async () => {
    await signIn();
    now += 3 * HOUR;
    await signIn();

    expect(storedSessions()).toHaveLength(1);
  });

  it('applies a role change on the next request', async () => {
    const cookie = await signIn();
    role = 'admin';

    expect(await (await me(cookie)).json()).toMatchObject({
      role: 'admin',
      permissions: ['admin:read'],
    });
  });

  it('ends the sessions of a deleted user', async () => {
    const cookie = await signIn();
    db.delete(schema.users).run();

    expect((await me(cookie)).status).toBe(401);
    expect(storedSessions()).toEqual([]);
  });
});
