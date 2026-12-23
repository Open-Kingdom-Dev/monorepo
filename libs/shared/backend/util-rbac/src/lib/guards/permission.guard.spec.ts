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

  function markRoute(
    opts: {
      isPublic?: boolean;
      authenticated?: boolean;
      permission?: string;
    },
    level: 'handler' | 'controller' = 'handler'
  ) {
    const decorators: Decorate[] = [];
    if (opts.isPublic) decorators.push(Public() as Decorate);
    if (opts.authenticated) decorators.push(Authenticated() as Decorate);
    if (opts.permission) {
      const [resource, action] = opts.permission.split(':');
      decorators.push(RequirePermission(resource, action) as Decorate);
    }

    class Controller {
      handle() {
        return;
      }
    }
    const handler = Controller.prototype.handle;
    for (const decorate of decorators) {
      if (level === 'controller') {
        decorate(Controller);
      } else {
        const descriptor = Object.getOwnPropertyDescriptor(
          Controller.prototype,
          'handle'
        ) as PropertyDescriptor;
        decorate(Controller.prototype, 'handle', descriptor);
      }
    }
    route = { handler, controller: Controller };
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

    it('turns away a visitor from a route with no access rule', async () => {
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
      markRoute({ permission: 'users:read' }, 'controller');
      mockRoleResolver.findPermissions.mockResolvedValue([]);
      const { context } = simulateRequest({ id: 1 });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ForbiddenException
      );
    });

    it('lets a rule on the route replace the one on the controller', async () => {
      markRoute({ permission: 'users:read' }, 'controller');
      const handlerDescriptor = Object.getOwnPropertyDescriptor(
        route.controller.prototype,
        'handle'
      ) as PropertyDescriptor;
      (Public() as Decorate)(
        route.controller.prototype as object,
        'handle',
        handlerDescriptor
      );
      const { context } = simulateRequest(undefined);

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('requires a signed-in user for a route marked as authenticated', async () => {
      markRoute({ authenticated: true }, 'controller');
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
