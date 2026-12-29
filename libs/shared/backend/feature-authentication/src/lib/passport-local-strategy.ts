import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import type { UserWithoutPassword } from '@open-kingdom/shared-backend-data-access-users';

import { AuthenticationService } from './authentication.service';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authenticationService: AuthenticationService) {
    super({
      usernameField: 'email', // Tell passport to use 'email' field as username
    });
  }

  async validate(
    username: string,
    password: string
  ): Promise<UserWithoutPassword> {
    const user = await this.authenticationService.validateUser(
      username,
      password
    );
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
