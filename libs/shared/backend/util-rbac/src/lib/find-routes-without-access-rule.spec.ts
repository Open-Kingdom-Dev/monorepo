import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { Authenticated } from './decorators/authenticated.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { RequirePermission } from './decorators/require-permission.decorator.js';
import { findRoutesWithoutAccessRule } from './find-routes-without-access-rule.js';

describe('finding routes without an access rule', () => {
  async function auditControllers(...controllers: (new () => unknown)[]) {
    @Module({ controllers })
    class FeatureModule {}

    @Module({ imports: [FeatureModule] })
    class AppModule {}

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    try {
      return findRoutesWithoutAccessRule(moduleRef);
    } finally {
      await moduleRef.close();
    }
  }

  it('reports nothing when every route declares one access rule', async () => {
    @Controller('things')
    class ThingsController {
      @Public()
      @Get()
      list() {
        return [];
      }

      @Authenticated()
      @Get('mine')
      mine() {
        return [];
      }

      @RequirePermission('things', 'delete')
      @Delete(':id')
      remove() {
        return;
      }

      helper() {
        return 'not a route';
      }
    }

    await expect(auditControllers(ThingsController)).resolves.toEqual([]);
  });

  it('accepts a rule declared on the controller class', async () => {
    @RequirePermission('things', 'read')
    @Controller('things')
    class ThingsController {
      @Get()
      list() {
        return [];
      }
    }

    await expect(auditControllers(ThingsController)).resolves.toEqual([]);
  });

  it('names every route that declares no rule, in nested modules too', async () => {
    @Controller('email')
    class EmailController {
      @Post('send')
      send() {
        return;
      }
    }

    @Controller()
    class HealthController {
      @Get('health')
      health() {
        return 'ok';
      }
    }

    await expect(
      auditControllers(EmailController, HealthController)
    ).resolves.toEqual([
      'GET /health (HealthController.health): missing',
      'POST /email/send (EmailController.send): missing',
    ]);
  });

  it('names routes that declare more than one rule', async () => {
    @Controller('things')
    class ThingsController {
      @Public()
      @RequirePermission('things', 'read')
      @Get()
      list() {
        return [];
      }
    }

    await expect(auditControllers(ThingsController)).resolves.toEqual([
      'GET /things (ThingsController.list): conflicting',
    ]);
  });
});
