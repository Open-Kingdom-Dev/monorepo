import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import {
  UsersService,
  User,
} from '@open-kingdom/shared-backend-data-access-users';

import { AuthenticationService } from './authentication.service';
import { DEFAULT_SESSION_OPTIONS, SESSION_OPTIONS } from './session.options';
import { SessionsService } from './sessions.service';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthenticationService;
  let usersService: jest.Mocked<UsersService>;
  const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;

  const mockUser: User = {
    id: 1,
    email: 'test@example.com',
    password: 'hashed-password',
    firstName: 'John',
    lastName: 'Doe',
  };

  beforeEach(async () => {
    const mockUsersService = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthenticationService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: SessionsService, useValue: {} },
        { provide: SESSION_OPTIONS, useValue: DEFAULT_SESSION_OPTIONS },
      ],
    }).compile();

    service = module.get<AuthenticationService>(AuthenticationService);
    usersService = module.get(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validating credentials', () => {
    it('authenticates a user with valid credentials', async () => {
      usersService.findOne.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);

      const result = await service.validateUser(mockUser.email, 'password');

      const { password: _, ...userWithoutPassword } = mockUser;
      expect(result).toEqual(userWithoutPassword);
    });

    it('rejects externally-provisioned users (null password) without comparing', async () => {
      usersService.findOne.mockResolvedValue({ ...mockUser, password: null });

      await expect(
        service.validateUser(mockUser.email, 'anything')
      ).rejects.toThrow('Invalid credentials');
      expect(mockedBcrypt.compare).not.toHaveBeenCalled();
    });

    it('rejects invalid passwords', async () => {
      usersService.findOne.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(false as never);

      await expect(
        service.validateUser(mockUser.email, 'wrong-password')
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects unknown users', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      usersService.findOne.mockResolvedValue(null as any);

      await expect(
        service.validateUser('unknown@example.com', 'password')
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
