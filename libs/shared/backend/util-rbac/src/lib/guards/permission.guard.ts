import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  OnModuleInit,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { resolveAccessRule } from '../access-rule.js';
import { ROLE_RESOLVER } from '../role-resolver.js';
import type { RoleResolver } from '../role-resolver.js';

@Injectable()
export class PermissionGuard implements CanActivate, OnModuleInit {
  private resolvedRoleResolver!: RoleResolver;

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(ROLE_RESOLVER)
    private readonly roleResolver?: RoleResolver
  ) {}

  onModuleInit() {
    if (!this.roleResolver) {
      throw new Error(
        'PermissionGuard requires ROLE_RESOLVER to be provided. ' +
          'Register a provider: { provide: ROLE_RESOLVER, useExisting: YourRoleResolverService }'
      );
    }
    this.resolvedRoleResolver = this.roleResolver;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = resolveAccessRule(
      this.reflector,
      context.getHandler(),
      context.getClass()
    );

    if (rule.kind === 'public') return true;

    // Deny by default: a route that forgot its access rule, or declares more
    // than one, is closed to everyone, admins included.
    if (rule.kind === 'missing' || rule.kind === 'conflicting') {
      throw new ForbiddenException('Route has no valid access rule');
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user?.id) {
      throw new UnauthorizedException();
    }

    const [role, permissions] = await Promise.all([
      this.resolvedRoleResolver.findPrimaryRole(user.id),
      this.resolvedRoleResolver.findPermissions(user.id),
    ]);

    user.role = role;
    user.permissions = permissions;

    if (rule.kind === 'permission' && !permissions.includes(rule.permission)) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
