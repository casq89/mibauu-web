import 'server-only';
import { verifyFirebaseToken, type FirebaseClaims } from '@/server/auth/firebase';
import { withTransaction } from '@/server/db/pool';
import { badRequest, conflict, serviceUnavailable } from '@/server/http/errors';
import { customersRepository, type CustomerRow, type MovedCounts } from './customers.repository';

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

  /**
   * Deletes the customer's personal data (their orders stay, anonymized). Refused while an order
   * is in progress: the shop still needs its shipping data (409).
   */
  deleteAccount: (customerId: number) =>
    withTransaction(async (tx) => {
      await customersRepository.lock(tx, customerId);
      if (await customersRepository.hasOrdersInProgress(tx, customerId)) {
        throw conflict('You have orders in progress');
      }
      await customersRepository.deleteAccount(tx, customerId);
    }),

  /**
   * Moves what a guest session created into the account that just signed in. The caller proves
   * they own the guest session with its token, and only an anonymous session can be merged: a
   * real account can never be taken over this way.
   */
  mergeGuestInto: async (target: CurrentCustomer, previousToken: string): Promise<MovedCounts> => {
    const verified = await verifyFirebaseToken(previousToken);
    if (!verified.ok) {
      if (verified.reason === 'unavailable') throw serviceUnavailable('Authentication is unavailable');
      throw badRequest('Invalid previous token');
    }
    if (!verified.claims.isAnonymous) throw badRequest('Only a guest session can be merged');

    return withTransaction(async (tx) => {
      const source = await customersRepository.findByUidIn(tx, verified.claims.uid);
      if (source && source.id === target.id) throw badRequest('Only a guest session can be merged');
      // A guest that never made a request has nothing to move.
      if (!source) return { orders: 0, pets: 0, consents: 0, feedback: 0, contact_messages: 0 };
      return customersRepository.moveAndRemove(tx, source.id, target.id);
    });
  },

  updateName: async (id: number, displayName: string) => toCurrent(await customersRepository.updateName(id, displayName)),
};
