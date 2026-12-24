import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { resolveAccessRule } from '@open-kingdom/shared-backend-util-rbac';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    // Same rule resolution as PermissionGuard, so a method rule overrides a
    // class-level @Public() here too.
    const rule = resolveAccessRule(
      this.reflector,
      context.getHandler(),
      context.getClass()
    );

    if (rule.kind === 'public') {
      return true;
    }

    return super.canActivate(context);
  }
}
