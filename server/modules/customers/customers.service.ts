import 'server-only';
import type { FirebaseClaims } from '@/server/auth/firebase';
import { customersRepository, type CustomerRow } from './customers.repository';

/** The signed-in customer of a request (see `handleCustomer`). */
export type CurrentCustomer = Pick<CustomerRow, 'id' | 'email' | 'display_name' | 'is_anonymous'> & {
  created_at: Date;
};

const toCurrent = (row: CustomerRow): CurrentCustomer => ({
  id: row.id,
  email: row.email,
  display_name: row.display_name,
  is_anonymous: row.is_anonymous,
  created_at: row.created_at,
});

export const customersService = {
  /**
   * The customer of a verified token, created the first time its uid is seen. The email and the
   * anonymous flag follow the token (an anonymous session that becomes an account keeps its
   * row); the name is taken from the token only at creation, then it is the customer's.
   */
  resolve: async (claims: FirebaseClaims): Promise<CurrentCustomer> => {
    const existing = await customersRepository.findByUid(claims.uid);
    if (!existing) {
      return toCurrent(
        await customersRepository.insert(claims.uid, claims.email, claims.name ?? '', claims.isAnonymous)
      );
    }
    if (existing.email !== claims.email || existing.is_anonymous !== claims.isAnonymous) {
      return toCurrent(await customersRepository.syncFromToken(existing.id, claims.email, claims.isAnonymous));
    }
    return toCurrent(existing);
  },

  updateName: async (id: number, displayName: string) => toCurrent(await customersRepository.updateName(id, displayName)),
};
