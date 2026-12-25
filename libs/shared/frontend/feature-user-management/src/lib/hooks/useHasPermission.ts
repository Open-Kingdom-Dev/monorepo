import { useAuthControllerGetMeQuery } from '@open-kingdom/shared-frontend-data-access-api-client';

export function useHasPermission(resource: string, action: string): boolean {
  const { data: user } = useAuthControllerGetMeQuery();

  if (!user?.permissions) return false;

  return user.permissions.includes(`${resource}:${action}`);
}
