import { RequestMethod } from '@nestjs/common';
import type { INestApplicationContext, Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, ModulesContainer, Reflector } from '@nestjs/core';

import { resolveAccessRule } from './access-rule.js';

function asList(value: unknown): string[] {
  if (value === undefined) return [''];
  return (Array.isArray(value) ? value : [value]).map(String);
}

function joinPaths(controllerPath: string, handlerPath: string): string {
  const joined = [controllerPath, handlerPath]
    .map((part) => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
  return `/${joined}`;
}

/** Methods on the class and its base classes, without invoking getters. */
function* ownAndInheritedMethods(
  controller: Type
): Generator<[string, (...args: unknown[]) => unknown]> {
  const seen = new Set<string>();
  for (
    let proto = controller.prototype;
    proto && proto !== Object.prototype;
    proto = Object.getPrototypeOf(proto)
  ) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      if (name === 'constructor' || seen.has(name)) continue;
      seen.add(name);
      const { value } = Object.getOwnPropertyDescriptor(proto, name) ?? {};
      if (typeof value === 'function') yield [name, value];
    }
  }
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
 * Paths are as declared on the controllers; a global prefix or URI version is
 * not included.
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

    const controllerPaths = asList(reflector.get(PATH_METADATA, controller));

    for (const [name, handler] of ownAndInheritedMethods(controller)) {
      const handlerPath = reflector.get(PATH_METADATA, handler);
      if (handlerPath === undefined) continue; // not a route

      const rule = resolveAccessRule(reflector, handler, controller);
      if (rule.kind !== 'missing' && rule.kind !== 'conflicting') continue;

      const method: RequestMethod =
        reflector.get(METHOD_METADATA, handler) ?? RequestMethod.GET;
      for (const controllerPath of controllerPaths) {
        for (const path of asList(handlerPath)) {
          problems.add(
            `${RequestMethod[method]} ${joinPaths(controllerPath, path)} ` +
              `(${controller.name}.${name}): ${rule.kind}`
          );
        }
      }
    }
  }

  return [...problems].sort();
}
