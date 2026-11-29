'use client';

import React from 'react';
import { ToggleSwitch } from '@/components/toggle-switch/indext';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useDeleteUsers } from '@/services/users/useDeleteUsers';
import { usePutUsers } from '@/services/users/usePutUsers';
import { User } from '@/types/users';
import { formatDateTime } from '@/utils/format';
import { Badge, DeleteIcon, EditIcon, IconButton } from '../shared/ui';
import { userPermissions } from './use-user-filters';

type UsersTableProps = {
  users: User[];
  onEdit: (user: User) => void;
};

export const deleteUserMessage = (user: User) =>
  `¿Seguro que quieres eliminar a "${user.name || user.email}"? Perderá el acceso de inmediato y esta acción no se puede deshacer.`;

const useRowActions = (user: User) => {
  const currentUser = useCurrentUser();
  const permissions = userPermissions(user, currentUser);
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: updateUser, isPending: isToggling, variables } = usePutUsers();
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUsers();

  // Optimistic value while the request is in flight.
  const enabled =
    isToggling && variables?.values.enable !== undefined ? variables.values.enable : user.enable;

  const toggleEnable = (enable: boolean) =>
    updateUser({
      id: user.id,
      values: { enable },
      successMessage: enable ? 'Usuario activado' : 'Usuario desactivado: ya no puede entrar',
    });

  const remove = () =>
    handleConfirmAlert({
      title: 'Eliminar usuario',
      message: deleteUserMessage(user),
      onclick: async () => deleteUser(user.id),
    });

  return { ...permissions, enabled, isToggling, isDeleting, toggleEnable, remove };
};

const UserIdentity = ({ user, isSelf, onEdit, canEdit }: { user: User; isSelf: boolean; onEdit: () => void; canEdit: boolean }) => (
  <div className="min-w-0">
    <div className="flex flex-wrap items-center gap-2">
      {canEdit ? (
        <button
          type="button"
          onClick={onEdit}
          className="truncate text-left font-medium text-gray-900 hover:text-secondary hover:underline focus:outline-none focus-visible:underline"
        >
          {user.name || user.email}
        </button>
      ) : (
        <span className="truncate font-medium text-gray-900">{user.name || user.email}</span>
      )}
      {isSelf ? <Badge tone="pink">Tú</Badge> : null}
      {!user.enable ? <Badge tone="gray">Inactivo</Badge> : null}
    </div>
    {user.name ? <p className="truncate text-sm text-gray-500">{user.email}</p> : null}
  </div>
);

const RoleBadge = ({ user }: { user: User }) =>
  user.role === 'admin' ? <Badge tone="amber">Administrador</Badge> : <Badge tone="gray">Usuario</Badge>;

const Actions = ({
  user,
  canEdit,
  canDelete,
  lockReason,
  isDeleting,
  onEdit,
  onDelete,
}: {
  user: User;
  canEdit: boolean;
  canDelete: boolean;
  lockReason?: string;
  isDeleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const name = user.name || user.email;
  return (
    <div className="flex justify-end gap-1">
      <IconButton
        label={canEdit ? `Editar ${name}` : 'Solo el propio administrador puede editar su cuenta'}
        onClick={onEdit}
        disabled={!canEdit}
      >
        <EditIcon />
      </IconButton>
      <IconButton
        label={canDelete ? `Eliminar ${name}` : (lockReason ?? 'No se puede eliminar')}
        onClick={onDelete}
        disabled={!canDelete || isDeleting}
        tone="danger"
      >
        <DeleteIcon />
      </IconButton>
    </div>
  );
};

const StatusToggle = ({
  user,
  enabled,
  canToggle,
  lockReason,
  isToggling,
  onToggle,
}: {
  user: User;
  enabled: boolean;
  canToggle: boolean;
  lockReason?: string;
  isToggling: boolean;
  onToggle: (enable: boolean) => void;
}) => (
  <span title={canToggle ? undefined : lockReason} className="inline-flex">
    <ToggleSwitch
      enabled={enabled}
      onToggle={onToggle}
      disabled={!canToggle || isToggling}
      label={`${enabled ? 'Desactivar' : 'Activar'} ${user.name || user.email}`}
    />
  </span>
);

const UserTableRow = ({ user, onEdit }: { user: User; onEdit: (user: User) => void }) => {
  const actions = useRowActions(user);
  return (
    <tr className={`transition-colors hover:bg-gray-50 ${user.enable ? '' : 'bg-gray-50/60'}`}>
      <td className="py-3 pl-4 pr-3">
        <div className={user.enable ? '' : 'opacity-60'}>
          <UserIdentity user={user} isSelf={actions.isSelf} canEdit={actions.canEdit} onEdit={() => onEdit(user)} />
        </div>
      </td>
      <td className="px-3 py-3 text-sm">
        <RoleBadge user={user} />
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-sm text-gray-600">{formatDateTime(user.created_at)}</td>
      <td className="px-3 py-3 text-center">
        <StatusToggle
          user={user}
          enabled={actions.enabled}
          canToggle={actions.canToggle}
          lockReason={actions.lockReason}
          isToggling={actions.isToggling}
          onToggle={actions.toggleEnable}
        />
      </td>
      <td className="py-3 pl-3 pr-4">
        <Actions
          user={user}
          canEdit={actions.canEdit}
          canDelete={actions.canDelete}
          lockReason={actions.lockReason}
          isDeleting={actions.isDeleting}
          onEdit={() => onEdit(user)}
          onDelete={actions.remove}
        />
      </td>
    </tr>
  );
};

const UserCard = ({ user, onEdit }: { user: User; onEdit: (user: User) => void }) => {
  const actions = useRowActions(user);
  return (
    <li className="space-y-2 p-4">
      <div className={user.enable ? '' : 'opacity-60'}>
        <UserIdentity user={user} isSelf={actions.isSelf} canEdit={actions.canEdit} onEdit={() => onEdit(user)} />
        <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
          <RoleBadge user={user} />
          <span>Creado {formatDateTime(user.created_at)}</span>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs text-gray-600">
          <StatusToggle
            user={user}
            enabled={actions.enabled}
            canToggle={actions.canToggle}
            lockReason={actions.lockReason}
            isToggling={actions.isToggling}
            onToggle={actions.toggleEnable}
          />
          {actions.enabled ? 'Activo' : 'Inactivo'}
        </span>
        <Actions
          user={user}
          canEdit={actions.canEdit}
          canDelete={actions.canDelete}
          lockReason={actions.lockReason}
          isDeleting={actions.isDeleting}
          onEdit={() => onEdit(user)}
          onDelete={actions.remove}
        />
      </div>
    </li>
  );
};

export const UsersTable = ({ users, onEdit }: UsersTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Usuario</th>
            <th scope="col" className="px-3 py-3">Rol</th>
            <th scope="col" className="px-3 py-3">Creado</th>
            <th scope="col" className="px-3 py-3 text-center">Activo</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {users.map((user) => (
            <UserTableRow key={user.id} user={user} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {users.map((user) => (
        <UserCard key={user.id} user={user} onEdit={onEdit} />
      ))}
    </ul>
  </>
);
