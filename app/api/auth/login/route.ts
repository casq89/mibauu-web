import { handle } from '@/server/http/handler';
import { readJson, validate } from '@/server/http/validation';
import { loginSchema } from '@/server/modules/auth/auth.schemas';
import { authService } from '@/server/modules/auth/auth.service';
import { NextResponse } from 'next/server';

// The legacy login responded with `{ token, user }` (not wrapped in `data`); kept as-is.
export const POST = handle(async (req) => {
  const input = validate(loginSchema, await readJson(req));
  return NextResponse.json(await authService.login(input));
});
