import { RequestMethod } from '@nestjs/common';
import type { INestApplicationContext, Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, ModulesContainer, Reflector } from '@nestjs/core';

import { resolveAccessRule } from './access-rule.js';

function joinPaths(controllerPath: unknown, handlerPath: unknown): string {
  const first = (value: unknown) =>
    String(Array.isArray(value) ? value[0] ?? '' : value ?? '');
  const joined = [first(controllerPath), first(handlerPath)]
    .map((part) => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
  return `/${joined}`;
}

/**
 * Lists every route in a compiled Nest app that declares none, or more than
 * one, of `@Public()`, `@Authenticated()` and `@RequirePermission()`.
 * `PermissionGuard` denies those routes, so each entry is a bug.
 *
 * Run it in a test against the app's root module:
 *
 * ```ts
 * const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
 * expect(findRoutesWithoutAccessRule(moduleRef)).toEqual([]);
 * ```
 *
 * Entries read like `POST /email/send (EmailController.sendEmail): missing`.
 */
export function findRoutesWithoutAccessRule(
  app: INestApplicationContext
): string[] {
  const discovery = new DiscoveryService(app.get(ModulesContainer));
  const reflector = new Reflector();
  const problems = new Set<string>();

  for (const wrapper of discovery.getControllers()) {
    const controller = wrapper.metatype as Type | null;
    if (!controller) continue;

    const controllerPath = Reflect.getMetadata(PATH_METADATA, controller);
    const prototype = controller.prototype;

    for (const name of Object.getOwnPropertyNames(prototype)) {
      const handler = prototype[name];
      if (name === 'constructor' || typeof handler !== 'function') continue;

      const handlerPath = Reflect.getMetadata(PATH_METADATA, handler);
      if (handlerPath === undefined) continue; // not a route

      const rule = resolveAccessRule(reflector, handler, controller);
      if (rule.kind !== 'missing' && rule.kind !== 'conflicting') continue;

      const method: RequestMethod =
        Reflect.getMetadata(METHOD_METADATA, handler) ?? RequestMethod.GET;
      problems.add(
        `${RequestMethod[method]} ${joinPaths(controllerPath, handlerPath)} ` +
          `(${controller.name}.${name}): ${rule.kind}`
      );
    }
  }

  return [...problems].sort();
}
