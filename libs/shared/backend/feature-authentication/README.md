# `@open-kingdom/shared-backend-feature-authentication`

Email and password sign-in with server-side sessions. The browser holds only an httpOnly cookie with an opaque session ID; no credential ever reaches JavaScript.

---

## Exports

| Export                                | Kind        | Description                                                                                  |
| ------------------------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| `OpenKingdomFeatureBackendAuthModule` | `class`     | Dynamic module. Call `.forRoot(options?)`.                                                   |
| `SessionAuthGuard`                    | `class`     | Requires a live session on every route not marked `@Public()`. Register as `APP_GUARD`.      |
| `Public`, `IS_PUBLIC_KEY`             | decorator   | `@Public()` opens a route or controller to signed-out callers. Re-exported from `util-rbac`. |
| `AuthenticationService`               | `class`     | `validateUser`, `login`, `authenticate` (see below).                                         |
| `SessionsService`                     | `class`     | `create`, `findActive` and `delete` sessions by ID.                                          |
| `sessions`, `createSessionsSchema`    | schema      | The Drizzle table, and its factory for a table-name prefix. Types: `Session`, `NewSession`.  |
| `SESSION_COOKIE_NAME`                 | `string`    | Name of the session cookie, for API docs and tests.                                          |
| `AuthModuleOptions`, `SessionOptions` | `interface` | Configuration types.                                                                         |

---

## Setup

1. Add the `sessions` table to the schema passed to `DatabaseSetupModule.register()` and to the one drizzle-kit reads, then generate and apply a migration.
2. Register the module and the guard:

```typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { OpenKingdomFeatureBackendAuthModule, SessionAuthGuard } from '@open-kingdom/shared-backend-feature-authentication';

@Module({
  imports: [
    OpenKingdomFeatureBackendAuthModule.forRoot({
      session: { idleTimeoutMs: 30 * 60_000, absoluteLifetimeMs: 12 * 3_600_000 },
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: SessionAuthGuard }],
})
export class AppModule {}
```

Register `PermissionGuard` from `util-rbac` after `SessionAuthGuard`; it adds `role` and `permissions` to `req.user`.

### `SessionOptions`

| Option               | Default    | Description                                           |
| -------------------- | ---------- | ----------------------------------------------------- |
| `idleTimeoutMs`      | 30 minutes | A session unused for this long ends.                  |
| `absoluteLifetimeMs` | 12 hours   | A session ends this long after login, however active. |

`forRoot()` throws if a duration isn't a positive number.

---

## Endpoints

| Endpoint           | Access             | Result                                                                                                  |
| ------------------ | ------------------ | ------------------------------------------------------------------------------------------------------- |
| `POST /auth/login` | Public             | `204` with the session cookie and no body, or `401` for wrong credentials. Body: `email`, `password`.   |
| `GET /auth/me`     | Any signed-in user | The current user: `id`, `firstName`, `lastName`, `email`, `role`, `permissions`. `401` when signed out. |
| `GET /profile`     | `profile:read`     | Same shape as `/auth/me`. Prefer `/auth/me`.                                                            |

---

## How sessions work

- The session ID is 32 random bytes. The database stores only its SHA-256 hash, with the user ID, created, last-seen and expiry times.
- Every login issues a new ID. A session the browser already had is deleted.
- Each request loads the session and re-reads the user, so role changes and deletions apply on the next request.
- Last-seen is written at most once a minute. Expired sessions are deleted when used, and all of them at the next login.
- The cookie is `__Host-ok_session`: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. The app and API must share one origin, and other subdomains can't set or shadow the cookie.
- `Secure` cookies work on `http://localhost` in Chrome and Firefox, but not in Safari.

This package has no CSRF token ([#229](https://github.com/Open-Kingdom-Dev/monorepo/issues/229)) or logout endpoint ([#230](https://github.com/Open-Kingdom-Dev/monorepo/issues/230)) yet.

---

## AuthenticationService

| Method                          | Description                                                                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `validateUser(email, password)` | Returns the user without the password, or throws `UnauthorizedException`.                       |
| `login(user, req, res)`         | Starts a session and sets its cookie. Use it for any sign-in method, once the user is verified. |
| `authenticate(req)`             | Returns the user behind the request's session cookie, or `undefined`.                           |

---

## Migrating from JWT

Sessions replace JWTs; there is no bearer-token mode.

| Before                                    | After                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| `forRoot({ jwtSecret, jwtExpiresIn })`    | `forRoot({ session })`, all optional. Drop `JWT_SECRET` and `JWT_EXPIRES_IN`. |
| `JwtAuthGuard`                            | `SessionAuthGuard`                                                            |
| `JwtStrategy` (module export)             | Removed. Use `AuthenticationService.authenticate(req)`.                       |
| `POST /auth/login` returns `access_token` | Returns `204` and sets a cookie                                               |
| `Authorization: Bearer <token>`           | The session cookie, sent by the browser                                       |
| `AuthenticationService.login(user)`       | `login(user, req, res)`                                                       |

Add the `sessions` table and run a migration. Everyone signs in again after the upgrade. For the frontend, see the `data-access-api-client` README.

Consumers that need bearer JWTs should stay on the previous version or bring their own guard that sets `req.user` (see "External identity" in the `util-rbac` README).

---

## Testing

```bash
nx test @open-kingdom/shared-backend-feature-authentication
```
