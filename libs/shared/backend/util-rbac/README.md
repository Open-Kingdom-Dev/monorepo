# @open-kingdom/shared-backend-util-rbac

Decorators, guards, and tokens for role-based access control in NestJS.

## Setup

Register both guards globally in `AppModule`. `JwtAuthGuard` must run first to populate `req.user`.

```typescript
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '@open-kingdom/shared-backend-feature-authentication';
import { PermissionGuard, ROLE_RESOLVER } from '@open-kingdom/shared-backend-util-rbac';
import { UserRolesService } from '@open-kingdom/shared-backend-feature-user-management';

providers: [
  { provide: APP_GUARD, useClass: JwtAuthGuard },
  { provide: APP_GUARD, useClass: PermissionGuard },
  { provide: ROLE_RESOLVER, useExisting: UserRolesService },
];
```

### External identity (embedded hosts)

The identity contract every OpenKingdom controller relies on is just
`req.user: { id: number; email?: string }` (`AuthenticatedUser` / `AuthenticatedRequest`,
exported here). Hosts with their own auth perimeter register NO OpenKingdom guards and stamp
that shape from their own middleware:

```typescript
app.use((req, res, next) => {
  req.user = { id: localUserId, email }; // verified by the host's own auth
  next();
});
```

`@RequirePermission` decorators are inert without `PermissionGuard`. A host that wants the
guard's RBAC enforcement keeps it and binds `ROLE_RESOLVER` to its own `RoleResolver`
implementation instead of `UserRolesService`.

## Usage

Every route must declare exactly one access rule, on the method or on the controller class:

| Decorator                              | Who can call the route                        |
| -------------------------------------- | --------------------------------------------- |
| `@Public()`                            | Anyone, signed in or not                      |
| `@Authenticated()`                     | Any signed-in user, whatever their role       |
| `@RequirePermission(resource, action)` | Signed-in users whose role has the permission |

```typescript
import { Authenticated, Public, RequirePermission } from '@open-kingdom/shared-backend-util-rbac';

@Controller('users')
export class UsersController {
  @Public()
  @Post('login')
  login() { ... }

  @Authenticated()
  @Get('me')
  me() { ... }

  @RequirePermission('users', 'read')
  @Get()
  findAll() { ... }
}
```

A rule on a method replaces the controller's rule for that method.

### Deny by default

`PermissionGuard` returns 403 for a route with no access rule, or with more than one at the same level, even for an admin. A forgotten decorator closes the route instead of opening it to every account. Visitors without a token get 401 from `JwtAuthGuard` first.

`JwtAuthGuard` resolves rules the same way, so it skips the token check only when the route's effective rule is `@Public()`. A public controller can therefore hold an `@Authenticated()` or `@RequirePermission()` route.

### Checking every route in a test

`findRoutesWithoutAccessRule` walks every controller in a compiled app and lists the routes the guard would deny. Add this test to each backend app:

```typescript
import { Test } from '@nestjs/testing';
import { DB_TAG } from '@open-kingdom/shared-poly-util-constants';
import { findRoutesWithoutAccessRule } from '@open-kingdom/shared-backend-util-rbac';
import { AppModule } from './app.module';

it('every route declares an access rule', async () => {
  // compile() does not run lifecycle hooks, so nothing touches the database
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DB_TAG)
    .useValue({})
    .compile();

  expect(findRoutesWithoutAccessRule(moduleRef)).toEqual([]);
  await moduleRef.close();
});
```

A failure lists each route, for example `POST /email/send (EmailController.sendEmail): missing`. Routes inherited from base controllers are included; paths are shown as declared, without the global prefix. See `apps/demo-scaffold-backend/src/app/route-access.spec.ts`.

Permissions are checked against the database on every request via `ROLE_RESOLVER.findPermissions(userId)` — not from the JWT.
