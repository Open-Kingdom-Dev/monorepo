/* eslint-disable @typescript-eslint/no-explicit-any */
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './app.module';

jest.mock('@open-kingdom/demo-scaffold-backend-feature-root-schema', () => ({
  OpenKingdomFeatureRootSchemaModule: class MockFeatureRootSchemaModule {},
}));

jest.mock('@open-kingdom/shared-backend-feature-authentication', () => {
  class MockSessionAuthGuard {
    canActivate() {
      return true;
    }
  }
  return {
    OpenKingdomFeatureBackendAuthModule: {
      forRoot: jest.fn().mockReturnValue({
        module: class MockFeatureBackendAuthModule {},
        imports: [],
        providers: [],
        controllers: [],
        exports: [],
      }),
    },
    SessionAuthGuard: MockSessionAuthGuard,
  };
});

jest.mock('@open-kingdom/shared-backend-feature-email', () => {
  class MockEmailService {
    send = jest.fn().mockResolvedValue({ success: true });
  }
  return {
    EmailModule: {
      forRoot: jest.fn().mockReturnValue({
        module: class MockEmailModule {},
        imports: [],
        providers: [{ provide: MockEmailService, useClass: MockEmailService }],
        controllers: [],
        exports: [MockEmailService],
      }),
    },
    EmailService: MockEmailService,
  };
});

jest.mock('@open-kingdom/shared-backend-feature-user-management', () => {
  class MockUserRolesService {
    findPrimaryRole = jest.fn().mockResolvedValue(null);
    findPermissions = jest.fn().mockResolvedValue([]);
  }
  return {
    FeatureUserManagementModule: {
      forRoot: jest.fn().mockReturnValue({
        module: class MockFeatureUserManagementModule {},
        imports: [],
        providers: [
          { provide: MockUserRolesService, useClass: MockUserRolesService },
        ],
        controllers: [],
        exports: [MockUserRolesService],
      }),
    },
    UserRolesService: MockUserRolesService,
  };
});

jest.mock('@open-kingdom/shared-backend-feature-gcp-resources', () => {
  const { Module, Injectable } = require('@nestjs/common');
  @Injectable()
  class MockGcsStorageService {
    setErrorMode = jest
      .fn()
      .mockReturnValue({ active: true, type: null, description: null });
    clearErrorMode = jest
      .fn()
      .mockReturnValue({ active: false, type: null, description: null });
    getErrorModeState = jest
      .fn()
      .mockReturnValue({ active: false, type: null, description: null });
    resetErrorMode = jest.fn();
    resetBuckets = jest.fn().mockResolvedValue(undefined);
    uploadFile = jest.fn();
    listFiles = jest.fn().mockResolvedValue([]);
    downloadFile = jest.fn();
    generateDownloadUrl = jest.fn();
    deleteFile = jest.fn();
  }
  @Module({
    providers: [MockGcsStorageService],
    exports: [MockGcsStorageService],
  })
  class MockFeatureGcpResourcesModule {}
  return {
    FeatureGcpResourcesModule: MockFeatureGcpResourcesModule,
    GcsStorageService: MockGcsStorageService,
  };
});

jest.mock('@open-kingdom/shared-backend-feature-youtube', () => {
  const { Module, Injectable } = require('@nestjs/common');
  @Injectable()
  class MockYoutubeSearchService {
    setErrorMode = jest.fn();
    clearErrorMode = jest.fn();
    getErrorModeState = jest
      .fn()
      .mockReturnValue({ active: false, type: null, description: null });
    resetErrorMode = jest.fn();
    search = jest.fn();
  }
  @Module({
    providers: [MockYoutubeSearchService],
    exports: [MockYoutubeSearchService],
  })
  class MockFeatureYoutubeModule {}
  return {
    FeatureYoutubeModule: MockFeatureYoutubeModule,
    YoutubeSearchService: MockYoutubeSearchService,
    YoutubeErrorModeStateDto: class {},
    YoutubeActivateErrorModeDto: class {},
  };
});

jest.mock('@open-kingdom/shared-backend-integration-test-doubles', () => {
  const { Injectable } = require('@nestjs/common');
  @Injectable()
  class MockGcsErrorSimulationInterceptor {
    intercept(_context: any, next: any) {
      return next.handle();
    }
  }
  @Injectable()
  class MockGcsErrorModeManager {
    getMode = jest.fn().mockReturnValue(null);
    setMode = jest.fn();
    clearMode = jest.fn();
    reset = jest.fn();
    matchRequest = jest.fn().mockReturnValue(null);
  }
  return {
    GcsErrorSimulationInterceptor: MockGcsErrorSimulationInterceptor,
    GcsErrorModeManager: MockGcsErrorModeManager,
  };
});

jest.mock('@open-kingdom/crm-backend-feature-crm', () => ({
  FeatureCrmModule: {
    forRoot: jest.fn().mockReturnValue({
      module: class MockFeatureCrmModule {},
      imports: [],
      providers: [],
      controllers: [],
      exports: [],
    }),
  },
}));

jest.mock('@open-kingdom/shared-backend-util-rbac', () => {
  class MockPermissionGuard {
    canActivate() {
      return true;
    }
    onModuleInit() {
      return;
    }
  }
  return {
    PermissionGuard: MockPermissionGuard,
    ROLE_RESOLVER: 'ROLE_RESOLVER',
    Public: () => () => undefined,
    IS_PUBLIC_KEY: 'isPublic',
    RequirePermission: () => () => undefined,
    REQUIRED_PERMISSION_KEY: 'requiredPermission',
  };
});

describe('assembling the application', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider('EMAIL_SENDER')
      .useValue({ send: jest.fn().mockResolvedValue({ success: true }) })
      .compile();
  });

  afterEach(async () => {
    await module.close();
  });

  it('starts up without errors', () => {
    expect(module).toBeDefined();
  });

  it('wires up imports, controllers, and providers', () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const controllers = Reflect.getMetadata('controllers', AppModule);
    const providers = Reflect.getMetadata('providers', AppModule);

    expect(imports).toBeDefined();
    expect(controllers).toBeDefined();
    expect(providers).toBeDefined();
  });

  describe('session lifetimes', () => {
    const originalEnv = process.env;

    afterEach(() => {
      process.env = originalEnv;
    });

    function sessionOptionsWith(env: Record<string, string>) {
      process.env = { ...originalEnv, ...env };
      let session: unknown;
      jest.isolateModules(() => {
        require('./app.module');
        const { OpenKingdomFeatureBackendAuthModule } = jest.requireMock(
          '@open-kingdom/shared-backend-feature-authentication'
        );
        session =
          OpenKingdomFeatureBackendAuthModule.forRoot.mock.lastCall[0].session;
      });
      return session;
    }

    it('come from the environment', () => {
      expect(
        sessionOptionsWith({
          SESSION_IDLE_TIMEOUT_MINUTES: '5',
          SESSION_LIFETIME_HOURS: '2',
        })
      ).toEqual({
        idleTimeoutMs: 5 * 60 * 1000,
        absoluteLifetimeMs: 2 * 60 * 60 * 1000,
      });
    });

    it('are left to the library when unset', () => {
      expect(sessionOptionsWith({})).toEqual({
        idleTimeoutMs: undefined,
        absoluteLifetimeMs: undefined,
      });
    });
  });
});
