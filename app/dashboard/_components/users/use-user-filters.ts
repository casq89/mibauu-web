import { SessionUser, User } from '@/types/users';
import { normalizeText } from '@/utils/format';
import { matchesStatus, StatusFilter } from '../shared/toolbar';
import { useListState } from '../shared/use-list-state';

export type UserFilters = {
  search: string;
  status: StatusFilter;
  role: 'all' | 'admin' | 'staff';
  sort: 'name' | 'newest';
};

const DEFAULT_FILTERS: UserFilters = { search: '', status: 'all', role: 'all', sort: 'name' };

const displayName = (user: User) => user.name || user.email;

const comparators: Record<UserFilters['sort'], (a: User, b: User) => number> = {
  name: (a, b) => displayName(a).localeCompare(displayName(b), 'es'),
  newest: (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
};

const filterAndSort = (users: User[], filters: UserFilters) => {
  const search = normalizeText(filters.search);
  return users
    .filter(
      (user) =>
        (!search || normalizeText(`${user.name} ${user.email}`).includes(search)) &&
        matchesStatus(user.enable, filters.status) &&
        (filters.role === 'all' || user.role === filters.role)
    )
    .sort(comparators[filters.sort]);
};

export const useUserFilters = (users: User[]) => useListState(users, DEFAULT_FILTERS, filterAndSort);

/**
 * What the logged-in admin can do with a user (mirrors the backend rules):
 * admin accounts cannot be disabled or deleted and only their owner edits them;
 * nobody disables or deletes their own account.
 */
export const userPermissions = (target: User, current: SessionUser | null) => {
  const isSelf = target.id === current?.id;
  const isAdminAccount = target.role === 'admin';
  return {
    isSelf,
    canEdit: isSelf || !isAdminAccount,
    canToggle: !isSelf && !isAdminAccount,
    canDelete: !isSelf && !isAdminAccount,
    /** Why the status/delete actions are locked, for tooltips. */
    lockReason: isSelf
      ? 'No puedes desactivar ni eliminar tu propia cuenta'
      : isAdminAccount
        ? 'Las cuentas de administrador no se pueden desactivar ni eliminar'
        : undefined,
  };
};
