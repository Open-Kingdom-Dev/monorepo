import type { UserWithoutPassword } from '@open-kingdom/shared-backend-data-access-users';
import { Request } from 'express';

export interface RequestWithUser extends Request {
  user: UserWithoutPassword & { role: string | null; permissions: string[] };
  logout: () => void;
}
