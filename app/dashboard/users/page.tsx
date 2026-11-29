'use client';

import React from 'react';
import { isAdmin, useCurrentUser } from '@/hooks/use-current-user';
import { useGetUsers } from '@/services/users/useGetUsers';
import { User } from '@/types/users';
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  NoMatchesState,
  Pagination,
} from '../_components/shared/states';
import {
  FilterSelect,
  ResetFiltersButton,
  SearchInput,
  StatusSelect,
  Toolbar,
} from '../_components/shared/toolbar';
import { PAGE_SIZE } from '../_components/shared/use-list-state';
import { PageHeader, pluralize, PrimaryButton } from '../_components/shared/ui';
import { UserFormDrawer } from '../_components/users/user-form-drawer';
import { UsersTable } from '../_components/users/users-table';
import { UserFilters, useUserFilters } from '../_components/users/use-user-filters';

/** null = closed, 'new' = create, otherwise the user being edited. */
type DrawerState = null | 'new' | User;

export default function UsersPage() {
  const currentUser = useCurrentUser();
  const canManage = isAdmin(currentUser);
  const [drawer, setDrawer] = React.useState<DrawerState>(null);
  const { data: users = [], isLoading, isError, refetch, isRefetching } = useGetUsers({
    enabled: canManage,
  });
  const list = useUserFilters(users);
  const closeDrawer = React.useCallback(() => setDrawer(null), []);

  // The menu hides this section for non-admins; this covers direct navigation.
  if (!canManage) {
    return (
      <div className="p-3 md:p-4">
        <section className="rounded-2xl border border-gray-200 bg-surface shadow-sm">
          <EmptyState
            title="No tienes acceso a esta sección"
            description="Solo los administradores pueden gestionar usuarios."
          />
        </section>
      </div>
    );
  }

  const createButton = <PrimaryButton label="Crear usuario" onClick={() => setDrawer('new')} />;

  const renderContent = () => {
    if (isLoading) return <ListSkeleton withThumbnail={false} />;
    if (isError) {
      return <ErrorState title="No se pudieron cargar los usuarios" onRetry={refetch} isRetrying={isRefetching} />;
    }
    if (users.length === 0) {
      return <EmptyState title="Aún no hay usuarios" description="Crea usuarios para que puedan entrar al dashboard." action={createButton} />;
    }
    if (list.filteredCount === 0) return <NoMatchesState onReset={list.resetFilters} />;
    return (
      <>
        <UsersTable users={list.pageItems} onEdit={setDrawer} />
        <Pagination
          page={list.page}
          pageCount={list.pageCount}
          pageSize={PAGE_SIZE}
          total={list.filteredCount}
          onChange={list.setPage}
        />
      </>
    );
  };

  return (
    <div className="space-y-4 p-3 md:p-4">
      <PageHeader
        title="Usuarios"
        countLabel={!isLoading && !isError ? `${pluralize(users.length, 'usuario', 'usuarios')} con acceso al dashboard` : null}
        action={createButton}
      />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-surface shadow-sm">
        {users.length > 0 ? (
          <Toolbar>
            <SearchInput
              label="Buscar usuarios"
              placeholder="Buscar por nombre o correo"
              value={list.filters.search}
              onChange={(search) => list.updateFilters({ search })}
            />
            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
              <FilterSelect
                label="Rol"
                value={list.filters.role}
                onChange={(role) => list.updateFilters({ role: role as UserFilters['role'] })}
              >
                <option value="all">Todos los roles</option>
                <option value="admin">Administradores</option>
                <option value="staff">Usuarios</option>
              </FilterSelect>
              <StatusSelect value={list.filters.status} onChange={(status) => list.updateFilters({ status })} />
              <FilterSelect
                label="Ordenar por"
                value={list.filters.sort}
                onChange={(sort) => list.updateFilters({ sort: sort as UserFilters['sort'] })}
              >
                <option value="name">Orden: nombre</option>
                <option value="newest">Más recientes</option>
              </FilterSelect>
              {list.hasActiveFilters ? <ResetFiltersButton onClick={list.resetFilters} /> : null}
            </div>
          </Toolbar>
        ) : null}
        {renderContent()}
      </section>

      {drawer ? (
        <UserFormDrawer key={drawer === 'new' ? 'new' : drawer.id} user={drawer === 'new' ? null : drawer} onClose={closeDrawer} />
      ) : null}
    </div>
  );
}
