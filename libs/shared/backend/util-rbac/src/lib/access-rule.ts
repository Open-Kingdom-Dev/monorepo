import type { Type } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';

import { IS_AUTHENTICATED_KEY } from './decorators/authenticated.decorator.js';
import { IS_PUBLIC_KEY } from './decorators/public.decorator.js';
import { REQUIRED_PERMISSION_KEY } from './decorators/require-permission.decorator.js';

/**
 * Who may call a route, as declared by `@Public()`, `@Authenticated()` or
 * `@RequirePermission()`.
 *
 * - `missing`: no declaration at all. The route is denied.
 * - `conflicting`: more than one declaration at the same level. The route is
 *   denied.
 */
export type AccessRule =
  | { kind: 'public' }
  | { kind: 'authenticated' }
  | { kind: 'permission'; permission: string }
  | { kind: 'missing' }
  | { kind: 'conflicting' };

// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
type MetadataTarget = Function | Type;

function ruleAt(reflector: Reflector, target: MetadataTarget): AccessRule {
  const rules: AccessRule[] = [];

  if (reflector.get<boolean>(IS_PUBLIC_KEY, target)) {
    rules.push({ kind: 'public' });
  }
  if (reflector.get<boolean>(IS_AUTHENTICATED_KEY, target)) {
    rules.push({ kind: 'authenticated' });
  }
  const permission = reflector.get<string>(REQUIRED_PERMISSION_KEY, target);
  if (permission) {
    rules.push({ kind: 'permission', permission });
  }

  if (rules.length > 1) return { kind: 'conflicting' };
  return rules[0] ?? { kind: 'missing' };
}

/**
 * Resolves the access rule for a route handler. A declaration on the method
 * replaces one on the controller class.
 */
export function resolveAccessRule(
  reflector: Reflector,
  handler: MetadataTarget,
  controller: MetadataTarget
): AccessRule {
  const onHandler = ruleAt(reflector, handler);
  if (onHandler.kind !== 'missing') return onHandler;
  return ruleAt(reflector, controller);
}
