import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { getEnv } from '@/server/config/env';

/** Claims carried by an access token. */
export type TokenClaims = {
  id: number;
  email: string;
  /** `admin_user.token_version` when the token was issued. */
  version: number;
};

const ISSUER = 'mibauu';
const AUDIENCE = 'mibauu-admin';

const getSecret = () => new TextEncoder().encode(getEnv().JWT_SECRET);

export const signAccessToken = (claims: TokenClaims) =>
  new SignJWT({ email: claims.email, ver: claims.version })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(claims.id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(getEnv().JWT_EXPIRES_IN)
    .sign(getSecret());

/** Returns the token's claims, or null if the token is invalid or expired. */
export const verifyAccessToken = async (token: string): Promise<TokenClaims | null> => {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ['HS256'],
    });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || typeof payload.email !== 'string') return null;
    const version = typeof payload.ver === 'number' ? payload.ver : 0;
    return { id, email: payload.email, version };
  } catch {
    return null;
  }
};
