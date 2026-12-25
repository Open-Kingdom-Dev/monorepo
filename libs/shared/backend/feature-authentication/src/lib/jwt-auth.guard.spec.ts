import { Controller, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Authenticated, Public } from '@open-kingdom/shared-backend-util-rbac';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let parentCheck: jest.SpyInstance;

  function contextFor(
    controller: new () => object,
    method: string
  ): ExecutionContext {
    return {
      getHandler: () =>
        (controller.prototype as Record<string, unknown>)[method],
      getClass: () => controller,
      switchToHttp: jest.fn(),
    } as unknown as ExecutionContext;
  }

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [JwtAuthGuard, Reflector],
    }).compile();

    guard = module.get(JwtAuthGuard);
    parentCheck = jest
      .spyOn(Object.getPrototypeOf(JwtAuthGuard.prototype), 'canActivate')
      .mockReturnValue(true);
  });

  afterEach(() => {
    parentCheck.mockRestore();
  });

  it('lets anyone access routes marked as public', () => {
    @Controller()
    class OpenController {
      @Public()
      list() {
        return [];
      }
    }

    expect(guard.canActivate(contextFor(OpenController, 'list'))).toBe(true);
    expect(parentCheck).not.toHaveBeenCalled();
  });

  it('requires a valid token for routes that are not public', () => {
    @Controller()
    class MineController {
      @Authenticated()
      mine() {
        return [];
      }
    }
    const context = contextFor(MineController, 'mine');

    guard.canActivate(context);

    expect(parentCheck).toHaveBeenCalledWith(context);
  });

  it('requires a token when a route overrides a public controller', () => {
    @Public()
    @Controller()
    class MixedController {
      catalog() {
        return [];
      }

      @Authenticated()
      mine() {
        return [];
      }
    }

    guard.canActivate(contextFor(MixedController, 'catalog'));
    expect(parentCheck).not.toHaveBeenCalled();

    const context = contextFor(MixedController, 'mine');
    guard.canActivate(context);
    expect(parentCheck).toHaveBeenCalledWith(context);
  });

  it('requires a token for routes with no access rule', () => {
    @Controller()
    class ForgotController {
      oops() {
        return [];
      }
    }
    const context = contextFor(ForgotController, 'oops');

    guard.canActivate(context);

    expect(parentCheck).toHaveBeenCalledWith(context);
  });
});
