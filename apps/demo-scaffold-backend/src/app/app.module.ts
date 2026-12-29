import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import {
  createConfigService,
  nodeEnvAdapter,
} from '@open-kingdom/shared-poly-util-env-config';

import { OpenKingdomFeatureRootSchemaModule } from '@open-kingdom/demo-scaffold-backend-feature-root-schema';
import {
  OpenKingdomFeatureBackendAuthModule,
  SessionAuthGuard,
} from '@open-kingdom/shared-backend-feature-authentication';
import { EmailModule } from '@open-kingdom/shared-backend-feature-email';
import {
  FeatureUserManagementModule,
  UserRolesService,
} from '@open-kingdom/shared-backend-feature-user-management';
import { FeatureGcpResourcesModule } from '@open-kingdom/shared-backend-feature-gcp-resources';
import { FeatureYoutubeModule } from '@open-kingdom/shared-backend-feature-youtube';
import { FeatureCrmModule } from '@open-kingdom/crm-backend-feature-crm';
import { TwinModule } from './twin/twin.module';
import { YouTubeTwinModule } from './youtube-twin/youtube-twin.module.js';
import { AppleMusicTwinModule } from './apple-music-twin/apple-music-twin.module.js';
import { GoogleAuthEmulateModule } from './google-auth-emulate/google-auth-emulate.module';
import { PortLeaseModule } from './port-lease/port-lease.module';
import {
  PermissionGuard,
  ROLE_RESOLVER,
} from '@open-kingdom/shared-backend-util-rbac';
import { GcsErrorSimulationInterceptor } from '@open-kingdom/shared-backend-integration-test-doubles';
import {
  LoggingModule,
  UnexpectedErrorFilter,
} from '@open-kingdom/shared-backend-util-logging';
import { loggingConfig } from '../config/logging.config';

// Define the environment keys that this app uses
const envKeys = [
  'PORT',
  'SESSION_IDLE_TIMEOUT_MINUTES',
  'SESSION_LIFETIME_HOURS',
  'BASE_URL',
  'INVITATION_TOKEN_SECRET',
  'GMAIL_CLIENT_EMAIL',
  'GMAIL_PRIVATE_KEY',
  'GMAIL_IMPERSONATE_EMAIL',
  'EMAIL_PROVIDER',
] as const;

// Create typed config service for this app
const configService = createConfigService(envKeys, nodeEnvAdapter);

function getEmailModule() {
  const provider = configService.get('EMAIL_PROVIDER', 'gmail') as
    | 'gmail'
    | 'gmail-twin'
    | 'off';
  if (provider === 'gmail') {
    return EmailModule.forRoot({
      provider: 'gmail',
      config: {
        clientEmail: configService.get('GMAIL_CLIENT_EMAIL', ''),
        privateKey: configService.get('GMAIL_PRIVATE_KEY', ''),
        impersonateEmail: configService.get('GMAIL_IMPERSONATE_EMAIL', ''),
      },
    });
  } else if (provider === 'gmail-twin') {
    return EmailModule.forRoot({
      provider: 'gmail-twin',
    });
  } else {
    return EmailModule.forRoot({
      provider: 'off',
    });
  }
}

/** Undefined when unset, so the library's default applies. */
function durationFromEnv(
  key: 'SESSION_IDLE_TIMEOUT_MINUTES' | 'SESSION_LIFETIME_HOURS',
  unitMs: number
): number | undefined {
  const value = configService.get(key);
  return value === undefined ? undefined : Number(value) * unitMs;
}

@Module({
  imports: [
    OpenKingdomFeatureRootSchemaModule,
    OpenKingdomFeatureBackendAuthModule.forRoot({
      session: {
        idleTimeoutMs: durationFromEnv('SESSION_IDLE_TIMEOUT_MINUTES', 60_000),
        absoluteLifetimeMs: durationFromEnv(
          'SESSION_LIFETIME_HOURS',
          3_600_000
        ),
      },
    }),
    getEmailModule(),
    FeatureUserManagementModule.forRoot({
      invitationTokenSecret: configService.get(
        'INVITATION_TOKEN_SECRET',
        'default-invitation-secret'
      ),
      frontendBaseUrl: configService.get('BASE_URL', 'http://localhost:3000'),
    }),
    FeatureGcpResourcesModule,
    FeatureYoutubeModule,
    FeatureCrmModule.forRoot({ seedDefaults: true }),
    TwinModule,
    YouTubeTwinModule,
    AppleMusicTwinModule,
    GoogleAuthEmulateModule,
    PortLeaseModule,
    LoggingModule.forRoot({ ...loggingConfig, domainFields: [] }),
  ],
  controllers: [],
  providers: [
    { provide: APP_FILTER, useClass: UnexpectedErrorFilter },
    { provide: ROLE_RESOLVER, useExisting: UserRolesService },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_INTERCEPTOR, useClass: GcsErrorSimulationInterceptor },
  ],
})
export class AppModule {}
