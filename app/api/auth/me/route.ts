import { handleAuthed } from '@/server/http/handler';
import { ok } from '@/server/http/responses';
import { toSessionUser } from '@/server/modules/auth/auth.service';

// Used by the dashboard to verify the stored session and read the user's role.
// `handleAuthed` already checked that the user exists, is enabled and the token is current.
export const GET = handleAuthed(async (_req, { user }) => ok({ user: toSessionUser(user) }));
