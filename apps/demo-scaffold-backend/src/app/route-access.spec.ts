import { Test, TestingModule } from '@nestjs/testing';
import { DB_TAG } from '@open-kingdom/shared-poly-util-constants';
import { findRoutesWithoutAccessRule } from '@open-kingdom/shared-backend-util-rbac';

import { AppModule } from './app.module';

// Only route metadata is read here; nothing hashes a password, so the native
// bcrypt binding is not needed.
jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));

describe('route access rules', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    // compile() builds every controller without running lifecycle hooks, so
    // no database work, seeding or emulators happen here.
    moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB_TAG)
      .useValue({})
      .compile();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('every route declares @Public(), @Authenticated() or @RequirePermission()', () => {
    expect(findRoutesWithoutAccessRule(moduleRef)).toEqual([]);
  });
});
