import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { Request, Response } from 'express';

import {
  UsersService,
  User,
} from '@open-kingdom/shared-backend-data-access-users';

import { readCookie, SESSION_COOKIE_OPTIONS } from './session-cookie';
import { SESSION_OPTIONS } from './session.options';
import type { SessionOptions } from './session.options';
import { SessionsService } from './sessions.service';

@Injectable()
export class AuthenticationService {
  constructor(
    private readonly usersService: UsersService,
    private readonly sessionsService: SessionsService,
    @Inject(SESSION_OPTIONS) private readonly options: SessionOptions
  ) {}

  async validateUser(
    email: string,
    password: string
  ): Promise<Omit<User, 'password'>> {
    const user = await this.usersService.findOne(email);
    // A null password marks an externally-provisioned identity — it must never
    // authenticate through the credential path.
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const { password: _, ...result } = user;
    return result;
  }

  /**
   * Signs the user in: always a new session ID, set as an httpOnly cookie. A
   * session the browser already had is deleted, not reused.
   */
  async login(
    user: Pick<User, 'id'>,
    req: Pick<Request, 'headers'>,
    res: Pick<Response, 'cookie'>
  ): Promise<void> {
    const previousId = readCookie(req, this.options.cookieName);
    if (previousId) await this.sessionsService.delete(previousId);

    const sessionId = await this.sessionsService.create(user.id);
    res.cookie(this.options.cookieName, sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: this.options.absoluteLifetimeMs,
    });
  }

  /** The user behind the request's session cookie, or undefined if none. */
  async authenticate(
    req: Pick<Request, 'headers'>
  ): Promise<Omit<User, 'password'> | undefined> {
    const sessionId = readCookie(req, this.options.cookieName);
    if (!sessionId) return undefined;

    const session = await this.sessionsService.findActive(sessionId);
    if (!session) return undefined;

    const user = await this.usersService.findById(session.userId);
    if (!user) return undefined;

    const { password: _, ...result } = user;
    return result;
  }
}
