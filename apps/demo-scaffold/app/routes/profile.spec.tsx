import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import {
  configureStore,
  type Middleware,
  type Reducer,
  type EnhancedStore,
  type UnknownAction,
} from '@reduxjs/toolkit';
import type { Action } from '@reduxjs/toolkit';
import {
  LoggerKey,
  loggerReducer,
  createConsoleLoggerMiddleware,
} from '@open-kingdom/shared-frontend-data-access-logger';
import {
  NotificationKey,
  notificationReducer,
} from '@open-kingdom/shared-frontend-data-access-notifications';
import { baseApi } from '@open-kingdom/shared-frontend-data-access-api-client';
import Profile from './profile';

jest.mock('@open-kingdom/shared-frontend-data-access-api-client', () => {
  const identityMiddleware: Middleware = () => (next) => (action) =>
    next(action);
  const mockReducer: Reducer<unknown, Action> = (state = {}) => state;
  const loginMock = jest.fn();
  const meMock = jest.fn();
  const sendEmailMock = jest.fn();

  return {
    baseApi: {
      reducerPath: 'api',
      reducer: mockReducer,
      middleware: identityMiddleware,
    },
    useAuthControllerLoginMutation: loginMock,
    useAuthControllerGetMeQuery: meMock,
    useEmailControllerSendEmailMutation: sendEmailMock,
    __mockedHooks: {
      loginMock,
      meMock,
      sendEmailMock,
    },
  };
});

const { __mockedHooks } = jest.requireMock(
  '@open-kingdom/shared-frontend-data-access-api-client'
) as {
  __mockedHooks: {
    loginMock: ReturnType<typeof jest.fn>;
    meMock: ReturnType<typeof jest.fn>;
    sendEmailMock: ReturnType<typeof jest.fn>;
  };
};
const mockLoginHook = __mockedHooks.loginMock;
const mockMeHook = __mockedHooks.meMock;
const mockSendEmailHook = __mockedHooks.sendEmailMock;

const signedOut = {
  data: undefined,
  isLoading: false,
  error: { status: 401 },
};

interface TestState {
  [key: string]: unknown;
}

describe('Profile Component', () => {
  let store: EnhancedStore<TestState, UnknownAction>;

  beforeEach(() => {
    jest.clearAllMocks();

    type MockApi = {
      reducerPath: string;
      reducer: Reducer<unknown, Action>;
      middleware: Middleware;
    };
    const api = baseApi as unknown as MockApi;

    store = configureStore({
      reducer: {
        [LoggerKey]: loggerReducer,
        [NotificationKey]: notificationReducer,
        [api.reducerPath]: api.reducer,
      } as Parameters<typeof configureStore>[0]['reducer'],
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware()
          .concat(createConsoleLoggerMiddleware())
          .concat(api.middleware),
    }) as unknown as EnhancedStore<TestState, UnknownAction>;

    const defaultTrigger = jest.fn().mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({}),
    });
    mockLoginHook.mockReturnValue([
      defaultTrigger,
      { isLoading: false, error: null },
    ]);

    mockMeHook.mockReturnValue(signedOut);

    const defaultSendEmailTrigger = jest.fn().mockReturnValue({
      unwrap: jest
        .fn()
        .mockResolvedValue({ success: true, messageId: 'msg-123' }),
    });
    mockSendEmailHook.mockReturnValue([
      defaultSendEmailTrigger,
      { isLoading: false },
    ]);
  });

  const renderProfile = () => {
    return render(
      <Provider store={store}>
        <Profile />
      </Provider>
    );
  };

  it('should render successfully', () => {
    renderProfile();
    expect(screen.getByRole('heading', { name: 'Login' })).toBeTruthy();
  });

  it('should show login form when not logged in', () => {
    renderProfile();
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Login' })).toBeTruthy();
  });

  it('submits the credentials', () => {
    const loginTrigger = jest
      .fn()
      .mockReturnValue({ unwrap: jest.fn().mockResolvedValue(null) });
    mockLoginHook.mockReturnValue([
      loginTrigger,
      { isLoading: false, error: null },
    ]);

    renderProfile();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'user@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    expect(loginTrigger).toHaveBeenCalledWith({
      loginDto: { email: 'user@example.com', password: 'secret' },
    });
  });

  it('shows login, not the old account, once the session has ended', () => {
    mockMeHook.mockReturnValue({
      ...signedOut,
      data: { id: 1, email: 'user@example.com' },
    });

    renderProfile();

    expect(screen.getByRole('heading', { name: 'Login' })).toBeTruthy();
    expect(screen.queryByText('user@example.com')).toBeNull();
  });

  it('shows loading state while logging in', () => {
    mockLoginHook.mockReturnValue([
      jest.fn(),
      { isLoading: true, error: null },
    ]);

    renderProfile();

    const button = screen.getByRole('button', { name: 'Logging in...' });
    expect(button).toBeTruthy();
    expect(button).toBeDisabled();
  });

  it('shows login error message', () => {
    mockLoginHook.mockReturnValue([
      jest.fn(),
      { isLoading: false, error: { status: 401 } },
    ]);

    renderProfile();
    expect(screen.getByText('Invalid credentials')).toBeTruthy();
  });

  it('renders profile loading state', () => {
    mockMeHook.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });

    renderProfile();
    expect(screen.getByText('Loading...')).toBeTruthy();
  });

  it('renders profile error state', () => {
    mockMeHook.mockReturnValue({
      data: null,
      isLoading: false,
      error: { status: 500 },
    });

    renderProfile();
    expect(screen.getByText('Error loading profile')).toBeTruthy();
  });

  it('renders the signed-in user', () => {
    mockMeHook.mockReturnValue({
      data: {
        id: 2,
        email: 'user@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'user',
      },
      isLoading: false,
      error: null,
    });

    renderProfile();
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeTruthy();
    expect(screen.getByText('user@example.com')).toBeTruthy();
  });

  it('shows N/A when profile names are missing', () => {
    mockMeHook.mockReturnValue({
      data: {
        id: 3,
        email: 'missing@example.com',
        firstName: null,
        lastName: null,
        role: 'guest',
      },
      isLoading: false,
      error: null,
    });

    renderProfile();
    const fallbackValues = screen.getAllByText('N/A');
    expect(fallbackValues.length).toBeGreaterThanOrEqual(2);
  });

  describe('Email Form', () => {
    it('shows email form', () => {
      renderProfile();
      expect(screen.getByRole('heading', { name: 'Send Email' })).toBeTruthy();
      expect(screen.getByLabelText('To')).toBeTruthy();
      expect(screen.getByLabelText('Subject')).toBeTruthy();
      expect(screen.getByLabelText('Body')).toBeTruthy();
    });

    it('sends email with form data', async () => {
      const unwrap = jest.fn().mockResolvedValue({ success: true });
      const sendEmailTrigger = jest.fn().mockReturnValue({ unwrap });
      mockSendEmailHook.mockReturnValue([
        sendEmailTrigger,
        { isLoading: false, isSuccess: false, isError: false },
      ]);

      renderProfile();

      fireEvent.change(screen.getByLabelText('To'), {
        target: { value: 'recipient@example.com' },
      });
      fireEvent.change(screen.getByLabelText('Subject'), {
        target: { value: 'Test Subject' },
      });
      fireEvent.change(screen.getByLabelText('Body'), {
        target: { value: 'Hello, this is a test.' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Send Email' }));

      await waitFor(() => {
        expect(sendEmailTrigger).toHaveBeenCalledWith({
          sendEmailDto: {
            to: 'recipient@example.com',
            subject: 'Test Subject',
            body: 'Hello, this is a test.',
          },
        });
      });
    });

    it('shows success message after sending', () => {
      mockSendEmailHook.mockReturnValue([
        jest.fn(),
        { isLoading: false, isSuccess: true, isError: false },
      ]);

      renderProfile();
      expect(screen.getByText('Email sent successfully!')).toBeTruthy();
    });

    it('shows error message on failure', () => {
      mockSendEmailHook.mockReturnValue([
        jest.fn(),
        {
          isLoading: false,
          isSuccess: false,
          isError: true,
          error: { message: 'Failed to send' },
        },
      ]);

      renderProfile();
      expect(screen.getByText('Failed to send')).toBeTruthy();
    });

    it('disables button while sending', () => {
      mockSendEmailHook.mockReturnValue([
        jest.fn(),
        { isLoading: true, isSuccess: false, isError: false },
      ]);

      renderProfile();

      const button = screen.getByRole('button', { name: 'Sending...' });
      expect(button).toBeDisabled();
    });
  });
});
