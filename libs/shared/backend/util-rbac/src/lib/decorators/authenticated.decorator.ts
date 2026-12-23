import { SetMetadata } from '@nestjs/common';

export const IS_AUTHENTICATED_KEY = 'isAuthenticated';

/**
 * Opens a route to any signed-in user, whatever their role. Use it for
 * routes that only touch the caller's own data; use `@RequirePermission()`
 * for anything else.
 */
export const Authenticated = () => SetMetadata(IS_AUTHENTICATED_KEY, true);
