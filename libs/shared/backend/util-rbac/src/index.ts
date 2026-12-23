export {
  RequirePermission,
  REQUIRED_PERMISSION_KEY,
} from './lib/decorators/require-permission.decorator.js';
export { Public, IS_PUBLIC_KEY } from './lib/decorators/public.decorator.js';
export {
  Authenticated,
  IS_AUTHENTICATED_KEY,
} from './lib/decorators/authenticated.decorator.js';
export { resolveAccessRule } from './lib/access-rule.js';
export type { AccessRule } from './lib/access-rule.js';
export { findRoutesWithoutAccessRule } from './lib/find-routes-without-access-rule.js';
export { PermissionGuard } from './lib/guards/permission.guard.js';
export { ROLE_RESOLVER } from './lib/role-resolver.js';
export type { RoleResolver } from './lib/role-resolver.js';
export type {
  AuthenticatedUser,
  AuthenticatedRequest,
} from './lib/authenticated-request.js';
