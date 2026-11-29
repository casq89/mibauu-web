import 'server-only';
import { hashPassword } from '@/server/auth/password';
import type { CurrentUser } from '@/server/auth/session';
import { badRequest, conflict, forbidden, notFound } from '@/server/http/errors';
import type { CreateUserInput, UpdateUserInput } from './users.schemas';
import { usersRepository } from './users.repository';

// Rules:
// - Users created here are always `staff`; admins are created with `yarn admin:create`.
// - Admin accounts cannot be disabled or deleted, and only their owner can edit them.
// - Nobody can disable or delete their own account (it would lock them out).
// Single-record responses are arrays, like the rest of the API.

const getOrFail = async (id: number) => {
  const user = await usersRepository.findById(id);
  if (!user) throw notFound(`User id: ${id} does not exist`);
  return user;
};

const ensureEmailIsFree = async (email: string) => {
  if (await usersRepository.findByEmail(email)) throw conflict('Email is already in use');
};

export const usersService = {
  list: () => usersRepository.findAll(),

  getById: (id: number) => usersRepository.findPublicById(id),

  create: async ({ email, name, password, enable }: CreateUserInput) => {
    await ensureEmailIsFree(email);
    return usersRepository.insert({
      email,
      name,
      enable,
      password_hash: await hashPassword(password),
    });
  },

  update: async (current: CurrentUser, id: number, input: UpdateUserInput) => {
    const target = await getOrFail(id);
    const isSelf = target.id === current.id;

    if (target.role === 'admin' && !isSelf) {
      throw forbidden('Admin accounts can only be edited by their owner');
    }
    if (input.enable === false && isSelf) {
      throw badRequest('You cannot disable your own account');
    }
    if (input.email !== undefined && input.email !== target.email) {
      await ensureEmailIsFree(input.email);
    }

    return usersRepository.update(id, {
      email: input.email,
      name: input.name,
      enable: input.enable,
      password_hash: input.password ? await hashPassword(input.password) : undefined,
    });
  },

  remove: async (current: CurrentUser, id: number) => {
    const target = await getOrFail(id);
    if (target.id === current.id) throw badRequest('You cannot delete your own account');
    if (target.role === 'admin') throw forbidden('Admin accounts cannot be deleted');

    await usersRepository.delete(id);
    return { success: true };
  },
};
