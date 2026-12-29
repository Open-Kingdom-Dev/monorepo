import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { Request, Response } from 'express';

import {
  UsersService,
  User,
  UserWithoutPassword,
} from '@open-kingdom/shared-backend-data-access-users';

import {
  readCookie,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from './session-cookie';
import { SESSION_OPTIONS } from './session.options';
import type { SessionOptions } from './session.options';
import { SessionsService } from './sessions.service';

function withoutPassword({ password: _, ...user }: User): UserWithoutPassword {
  return user;
}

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
  ): Promise<UserWithoutPassword> {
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
    return withoutPassword(user);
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
    const previousId = readCookie(req, SESSION_COOKIE_NAME);
    if (previousId) await this.sessionsService.delete(previousId);

    const sessionId = await this.sessionsService.create(user.id);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: this.options.absoluteLifetimeMs,
    });
  }

  /** The user behind the request's session cookie, or undefined if none. */
  async authenticate(
    req: Pick<Request, 'headers'>
  ): Promise<UserWithoutPassword | undefined> {
    const sessionId = readCookie(req, SESSION_COOKIE_NAME);
    if (!sessionId) return undefined;

    const session = await this.sessionsService.findActive(sessionId);
    if (!session) return undefined;

    const user = await this.usersService.findById(session.userId);
    if (!user) return undefined;

    return withoutPassword(user);
  }
}
