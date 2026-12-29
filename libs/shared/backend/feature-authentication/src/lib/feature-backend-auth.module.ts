import { Module, DynamicModule } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { OpenKingdomDataAccessBackendUsersModule } from '@open-kingdom/shared-backend-data-access-users';

import { AuthenticationService } from './authentication.service';
import { LocalStrategy } from './passport-local-strategy';
import { AuthController } from './auth.controller';
import { resolveSessionOptions, SESSION_OPTIONS } from './session.options';
import type { SessionOptions } from './session.options';
import { SessionsService } from './sessions.service';

export interface AuthModuleOptions {
  session?: Partial<SessionOptions>;
}

@Module({})
export class OpenKingdomFeatureBackendAuthModule {
  static forRoot(options: AuthModuleOptions = {}): DynamicModule {
    return {
      module: OpenKingdomFeatureBackendAuthModule,
      imports: [OpenKingdomDataAccessBackendUsersModule, PassportModule],
      controllers: [AuthController],
      providers: [
        AuthenticationService,
        LocalStrategy,
        SessionsService,
        {
          provide: SESSION_OPTIONS,
          useValue: resolveSessionOptions(options.session),
        },
      ],
      exports: [AuthenticationService, SessionsService],
    };
  }
}
