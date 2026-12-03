import 'server-only';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import { getEnv } from '@/server/config/env';

// Customers of the mobile app sign in with Firebase. Their ID token is an RS256 JWT signed by
// Google: it is verified against Google's public keys (cached by `jose`), with this project as
// issuer and audience. No service account or `firebase-admin` is needed. These tokens are a
// different world from the dashboard's (`server/auth/jwt.ts`, HS256, another audience): neither
// is accepted where the other is expected.

const GOOGLE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export type FirebaseClaims = {
  uid: string;
  isAnonymous: boolean;
  email: string | null;
  name: string | null;
  provider: string;
};

export type FirebaseVerification =
  | { ok: true; claims: FirebaseClaims }
  /** `invalid`: the token is not good (bad, expired, other project). `unavailable`: Google's keys could not be fetched. */
  | { ok: false; reason: 'invalid' | 'unavailable' };

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
const getKeys = () => (keys ??= createRemoteJWKSet(new URL(getEnv().FIREBASE_JWKS_URL ?? GOOGLE_JWKS_URL)));

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);

/** A bad token is `invalid`; failing to fetch Google's keys (network, timeout) is `unavailable`. */
export const verifyFirebaseToken = async (token: string): Promise<FirebaseVerification> => {
  const projectId = getEnv().FIREBASE_PROJECT_ID;
  try {
    const { payload } = await jwtVerify(token, getKeys(), {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      clockTolerance: 5,
    });

    const uid = text(payload.sub);
    if (!uid || uid.length > 128) return { ok: false, reason: 'invalid' };

    const firebase = (payload.firebase ?? {}) as { sign_in_provider?: unknown };
    const provider = text(firebase.sign_in_provider) ?? 'unknown';
    return {
      ok: true,
      claims: {
        uid,
        isAnonymous: provider === 'anonymous',
        email: text(payload.email)?.toLowerCase() ?? null,
        name: text(payload.name),
        provider,
      },
    };
  } catch (error) {
    const unavailable =
      error instanceof errors.JWKSTimeout ||
      !(error instanceof errors.JOSEError) ||
      error.code === 'ERR_JOSE_GENERIC';
    if (unavailable) console.error('[auth] could not fetch the Firebase public keys', error);
    return { ok: false, reason: unavailable ? 'unavailable' : 'invalid' };
  }
};
