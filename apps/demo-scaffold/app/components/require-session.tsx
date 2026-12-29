import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { useAuthControllerGetMeQuery } from '@open-kingdom/shared-frontend-data-access-api-client';
import { Card, CardContent } from '@open-kingdom/shared-frontend-ui-primitives';
import { LoginForm } from './login-form';

/**
 * Shows login in place of its children when signed out. Any other failure is
 * left to the children, which show their own errors.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { isLoading, error } = useAuthControllerGetMeQuery();

  if (isLoading) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="p-6">
          <p className="text-muted-foreground">Loading...</p>
        </CardContent>
      </Card>
    );
  }

  // Ignores `data`: RTK Query keeps the last user after a failed refetch
  if (error && 'status' in error && error.status === 401) {
    return <LoginForm />;
  }

  return children;
}

/** Layout route for pages that need a signed-in user. */
export function SignedInRoutes() {
  return (
    <RequireSession>
      <Outlet />
    </RequireSession>
  );
}
