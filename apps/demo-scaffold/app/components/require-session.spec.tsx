import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useAuthControllerGetMeQuery } from '@open-kingdom/shared-frontend-data-access-api-client';
import { SignedInRoutes } from './require-session';

jest.mock('@open-kingdom/shared-frontend-data-access-api-client', () => ({
  useAuthControllerGetMeQuery: jest.fn(),
  useAuthControllerLoginMutation: () => [jest.fn(), { isLoading: false }],
}));

function renderPage(me: {
  isLoading?: boolean;
  data?: object;
  error?: object;
}) {
  jest.mocked(useAuthControllerGetMeQuery).mockReturnValue(me as never);
  const router = createMemoryRouter([
    {
      Component: SignedInRoutes,
      children: [{ path: '/', element: <p>Private page</p> }],
    },
  ]);
  render(<RouterProvider router={router} />);
}

describe('SignedInRoutes', () => {
  it('shows the page when signed in', () => {
    renderPage({ data: { id: 1 } });
    expect(screen.getByText('Private page')).toBeTruthy();
  });

  it('shows login, not the page, when signed out', () => {
    renderPage({ error: { status: 401 } });
    expect(screen.getByRole('heading', { name: 'Login' })).toBeTruthy();
    expect(screen.queryByText('Private page')).toBeNull();
  });

  it('holds the page back until the session is known', () => {
    renderPage({ isLoading: true });
    expect(screen.getByText('Loading...')).toBeTruthy();
    expect(screen.queryByText('Private page')).toBeNull();
  });

  it('leaves other failures to the page', () => {
    renderPage({ error: { status: 500 } });
    expect(screen.getByText('Private page')).toBeTruthy();
  });
});
