import 'server-only';
import { usersRepository, type UserRole } from '@/server/modules/users/users.repository';
import { verifyAccessToken } from './jwt';

/** The authenticated user, as loaded from the database on every request. */
export type CurrentUser = {
  id: number;
  email: string;
  name: string;
  role: UserRole;
};

/**
 * Resolves an access token to its user. The token alone is not enough: the user must
 * still exist, be enabled and not have changed its password since the token was issued,
 * so disabling, deleting or resetting a user takes effect immediately.
 */
export const resolveSession = async (token: string): Promise<CurrentUser | null> => {
  const claims = await verifyAccessToken(token);
  if (!claims) return null;

  const user = await usersRepository.findById(claims.id);
  if (!user || !user.enable || user.token_version !== claims.version) return null;

  return { id: user.id, email: user.email, name: user.name, role: user.role };
};
