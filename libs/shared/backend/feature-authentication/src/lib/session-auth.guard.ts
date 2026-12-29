import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '@open-kingdom/shared-backend-util-rbac';

import { AuthenticationService } from './authentication.service';

/**
 * Requires a live session on every route not marked `@Public()`, and sets
 * `req.user` to its user, re-read from the database on each request.
 */
@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticationService: AuthenticationService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const user = await this.authenticationService.authenticate(request);
    if (!user) throw new UnauthorizedException();

    request.user = user;
    return true;
  }
}
