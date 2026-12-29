import {
  Controller,
  Request,
  Res,
  Post,
  UseGuards,
  Get,
  Header,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiCookieAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import {
  Public,
  RequirePermission,
} from '@open-kingdom/shared-backend-util-rbac';
import type { Response } from 'express';

import { AuthenticationService } from './authentication.service';
import { LoginDto, ProfileResponseDto } from './auth.dto';
import type { RequestWithUser } from './auth.types';

@ApiTags('Authentication')
@Controller()
export class AuthController {
  /* c8 ignore next */
  constructor(private authenticationService: AuthenticationService) {}

  @ApiOperation({
    summary: 'User login',
    description:
      'Authenticate with email and password. Sets the session as an httpOnly cookie; the response has no body.',
  })
  @ApiBody({
    type: LoginDto,
    description: 'User login credentials',
    examples: {
      admin: {
        summary: 'Admin login',
        value: {
          email: 'admin@admin.com',
          password: 'admin',
        },
      },
    },
  })
  @ApiResponse({
    status: 204,
    description: 'Login successful; the session cookie is set',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid credentials - email or password is incorrect',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 401 },
        message: { type: 'string', example: 'Invalid credentials' },
        error: { type: 'string', example: 'Unauthorized' },
      },
    },
  })
  @Public()
  @UseGuards(AuthGuard('local'))
  @HttpCode(204)
  @Post('auth/login')
  /* c8 ignore next */
  async login(
    @Request() req: RequestWithUser,
    @Res({ passthrough: true }) res: Response
  ): Promise<void> {
    await this.authenticationService.login(req.user, req, res);
  }

  // No permission declared: any signed-in user may read their own account.
  @ApiCookieAuth()
  @Header('Cache-Control', 'no-store')
  @Get('auth/me')
  @ApiOperation({
    summary: 'Get the current user',
    description:
      'Returns the signed-in user with their role and permissions, or 401 when signed out.',
  })
  @ApiResponse({
    status: 200,
    description: 'The current user',
    type: ProfileResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Signed out - missing, unknown or expired session',
  })
  /* c8 ignore next */
  getMe(@Request() req: RequestWithUser) {
    return req.user;
  }

  @ApiCookieAuth()
  @RequirePermission('profile', 'read')
  @Get('profile')
  @ApiOperation({
    summary: 'Get user profile',
    description:
      'Returns the authenticated user profile. Requires a valid session cookie.',
  })
  @ApiResponse({
    status: 200,
    description: 'User profile retrieved successfully',
    type: ProfileResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Unauthorized - Missing, unknown or expired session',
    schema: {
      type: 'object',
      properties: {
        statusCode: { type: 'number', example: 401 },
        message: { type: 'string', example: 'Unauthorized' },
      },
    },
  })
  /* c8 ignore next */
  getProfile(@Request() req: RequestWithUser) {
    return req.user;
  }
}
