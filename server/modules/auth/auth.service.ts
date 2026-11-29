import 'server-only';
import { signAccessToken } from '@/server/auth/jwt';
import { verifyPassword } from '@/server/auth/password';
import type { CurrentUser } from '@/server/auth/session';
import { unauthorized } from '@/server/http/errors';
import { usersRepository } from '@/server/modules/users/users.repository';
import type { LoginInput } from './auth.schemas';

const INVALID_CREDENTIALS = 'Invalid login credentials';

export const authService = {
  /** Returns `{ token, user }` unwrapped (legacy login contract). */
  login: async ({ email, password }: LoginInput) => {
    const user = await usersRepository.findByEmail(email);
    // Same message for unknown email, wrong password and disabled user (no account enumeration).
    if (!user || !user.enable) throw unauthorized(INVALID_CREDENTIALS);
    if (!(await verifyPassword(password, user.password_hash))) {
      throw unauthorized(INVALID_CREDENTIALS);
    }

    const token = await signAccessToken({
      id: user.id,
      email: user.email,
      version: user.token_version,
    });
    return { token, user: toSessionUser(user) };
  },
};

/** User fields the dashboard needs about the logged-in user. */
export const toSessionUser = (user: CurrentUser) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
});
