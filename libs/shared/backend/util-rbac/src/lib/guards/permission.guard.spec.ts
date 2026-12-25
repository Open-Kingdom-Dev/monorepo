import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Authenticated } from '../decorators/authenticated.decorator.js';
import { Public } from '../decorators/public.decorator.js';
import { RequirePermission } from '../decorators/require-permission.decorator.js';
import { PermissionGuard } from './permission.guard.js';

describe('checking permissions', () => {
  let guard: PermissionGuard;
  let reflector: Reflector;
  let mockRoleResolver: {
    findPrimaryRole: jest.Mock;
    findPermissions: jest.Mock;
  };

  beforeEach(() => {
    reflector = new Reflector();
    mockRoleResolver = {
      findPrimaryRole: jest.fn().mockResolvedValue(null),
      findPermissions: jest.fn().mockResolvedValue([]),
    };
    guard = new PermissionGuard(reflector, mockRoleResolver);
    guard.onModuleInit();
  });

  type Decorate = MethodDecorator & ClassDecorator;

  let route: { handler: () => void; controller: new () => unknown };

  function simulateRequest(user?: { id?: number }): {
    context: ExecutionContext;
    getUser: () => Record<string, unknown>;
  } {
    const requestUser = user ? { ...user } : user;
    return {
      context: {
        getHandler: () => route.handler,
        getClass: () => route.controller,
        switchToHttp: () => ({
          getRequest: () => ({ user: requestUser }),
        }),
      } as unknown as ExecutionContext,
      getUser: () => requestUser as Record<string, unknown>,
    };
  }

  type Rules = {
    isPublic?: boolean;
    authenticated?: boolean;
    permission?: string;
  };

  function decoratorsFor(rules: Rules): Decorate[] {
    const decorators: Decorate[] = [];
    if (rules.isPublic) decorators.push(Public() as Decorate);
    if (rules.authenticated) decorators.push(Authenticated() as Decorate);
    if (rules.permission) {
      const [resource, action] = rules.permission.split(':');
      decorators.push(RequirePermission(resource, action) as Decorate);
    }
    return decorators;
  }

  /** Builds a route with the given rules on its handler and its controller. */
  function markRoute(onHandler: Rules, onController: Rules = {}) {
    class Controller {
      handle() {
        return;
      }
    }
    const descriptor = Object.getOwnPropertyDescriptor(
      Controller.prototype,
      'handle'
    ) as PropertyDescriptor;
    for (const decorate of decoratorsFor(onHandler)) {
      decorate(Controller.prototype, 'handle', descriptor);
    }
    for (const decorate of decoratorsFor(onController)) {
      decorate(Controller);
    }
    route = { handler: Controller.prototype.handle, controller: Controller };
  }

  describe('allowing access', () => {
    it('lets anyone reach a public endpoint without signing in', async () => {
      markRoute({ isPublic: true });
      const { context } = simulateRequest();

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(mockRoleResolver.findPermissions).not.toHaveBeenCalled();
    });

    it('lets any signed-in user through an endpoint marked as authenticated', async () => {
      markRoute({ authenticated: true });
      mockRoleResolver.findPrimaryRole.mockResolvedValue('user');
      mockRoleResolver.findPermissions.mockResolvedValue(['profile:read']);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('lets a user through when they hold the required permission', async () => {
      markRoute({ permission: 'users:read' });
      mockRoleResolver.findPermissions.mockResolvedValue([
        'users:read',
        'profile:read',
      ]);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });

  describe('denying access', () => {
    it('turns away a user who lacks the required permission', async () => {
      markRoute({ permission: 'users:delete' });
      mockRoleResolver.findPermissions.mockResolvedValue([
        'users:read',
        'profile:read',
      ]);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('turns away a user who has no permissions at all', async () => {
      markRoute({ permission: 'users:read' });
      mockRoleResolver.findPermissions.mockResolvedValue([]);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('turns away a visitor who is not signed in', async () => {
      markRoute({ permission: 'users:read' });
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException
      );
    });
  });

  describe('denying routes without a valid access rule', () => {
    it('turns away even an admin from a route with no access rule', async () => {
      markRoute({});
      mockRoleResolver.findPrimaryRole.mockResolvedValue('admin');
      mockRoleResolver.findPermissions.mockResolvedValue(['users:read']);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
      expect(mockRoleResolver.findPermissions).not.toHaveBeenCalled();
    });

    it('turns away a visitor from a route with no access rule (JwtAuthGuard answers 401 first in the full stack)', async () => {
      markRoute({});
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('turns away callers from a route that declares two access rules', async () => {
      markRoute({ isPublic: true, permission: 'users:read' });
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });
  });

  describe('reading access rules from the controller', () => {
    it('applies a permission declared on the controller to its routes', async () => {
      markRoute({}, { permission: 'users:read' });
      mockRoleResolver.findPermissions.mockResolvedValue([]);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('lets a rule on the route replace the one on the controller', async () => {
      markRoute({ isPublic: true }, { permission: 'users:read' });
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('lets a signed-in user reach an authenticated route on a public controller', async () => {
      markRoute({ authenticated: true }, { isPublic: true });
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('requires a signed-in user for a route marked as authenticated', async () => {
      markRoute({}, { authenticated: true });
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).rejects.toThrow(
        UnauthorizedException
      );
    });
  });

  describe('enriching the request with role data', () => {
    it('attaches the role and permissions to the request user', async () => {
      markRoute({ authenticated: true });
      mockRoleResolver.findPrimaryRole.mockResolvedValue('admin');
      mockRoleResolver.findPermissions.mockResolvedValue([
        'users:read',
        'profile:read',
      ]);
      const { context, getUser } = simulateRequest({ id: 42 });

      await guard.canActivate(context);

      const user = getUser();
      expect(user['role']).toBe('admin');
      expect(user['permissions']).toEqual(['users:read', 'profile:read']);
    });

    it('sets role to null when the user has no role assigned', async () => {
      markRoute({ authenticated: true });
      mockRoleResolver.findPrimaryRole.mockResolvedValue(null);
      mockRoleResolver.findPermissions.mockResolvedValue([]);
      const { context, getUser } = simulateRequest({ id: 1 });

      await guard.canActivate(context);

      const user = getUser();
      expect(user['role']).toBeNull();
      expect(user['permissions']).toEqual([]);
    });

    it('skips enrichment for public endpoints', async () => {
      markRoute({ isPublic: true });
      const { context } = simulateRequest();

      await guard.canActivate(context);

      expect(mockRoleResolver.findPrimaryRole).not.toHaveBeenCalled();
      expect(mockRoleResolver.findPermissions).not.toHaveBeenCalled();
    });
  });

  describe('verifying permissions come from the database', () => {
    it('looks up the current permissions for the signed-in user', async () => {
      markRoute({ permission: 'users:read' });
      mockRoleResolver.findPermissions.mockResolvedValue(['users:read']);
      const { context } = simulateRequest({ id: 42 });

      await guard.canActivate(context);

      expect(mockRoleResolver.findPermissions).toHaveBeenCalledWith(42);
      expect(mockRoleResolver.findPrimaryRole).toHaveBeenCalledWith(42);
    });
  });

  describe('starting up', () => {
    it('prevents the application from starting without a way to look up permissions', () => {
      const incomplete = new PermissionGuard(reflector);

      expect(() => incomplete.onModuleInit()).toThrow(
        'PermissionGuard requires ROLE_RESOLVER'
      );
    });
  });
});
