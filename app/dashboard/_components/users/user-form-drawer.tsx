'use client';

import React from 'react';
import { useFormik } from 'formik';
import { toast } from 'react-toastify';
import { useAuth } from '@/hooks/use-auth';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useCurrentUser, useSetCurrentUser } from '@/hooks/use-current-user';
import { useDeleteUsers } from '@/services/users/useDeleteUsers';
import { usePostUsers } from '@/services/users/usePostUsers';
import { usePutUsers } from '@/services/users/usePutUsers';
import { User, UserFormValues } from '@/types/users';
import { emptyUserForm, MIN_PASSWORD_LENGTH, userFormSchema, userToFormValues } from '@/utils/users';
import { Field, inputClass, SwitchRow, visibleError } from '../shared/form';
import { FormDrawer } from '../shared/form-drawer';
import { deleteUserMessage } from './users-table';
import { userPermissions } from './use-user-filters';

type UserFormDrawerProps = {
  /** User to edit, or null to create a new one. */
  user: User | null;
  onClose: () => void;
};

export const UserFormDrawer = ({ user, onClose }: UserFormDrawerProps) => {
  const isEdit = user !== null;
  const currentUser = useCurrentUser();
  const setCurrentUser = useSetCurrentUser();
  const { logout } = useAuth();
  const permissions = user ? userPermissions(user, currentUser) : null;
  const [showPassword, setShowPassword] = React.useState(false);
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: createUser, isPending: isCreating } = usePostUsers();
  const { mutate: updateUser, isPending: isUpdating } = usePutUsers();
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUsers();

  const formik = useFormik<UserFormValues>({
    initialValues: user ? userToFormValues(user) : emptyUserForm,
    validationSchema: userFormSchema(isEdit),
    onSubmit: (values) => {
      if (!user) {
        createUser(values, { onSuccess: onClose });
        return;
      }

      const isSelf = permissions?.isSelf ?? false;
      const changesOwnPassword = isSelf && values.password !== '';
      // Locked accounts (yourself, admins) have no status switch, so status is not sent.
      const changes: Partial<UserFormValues> = { ...values };
      if (!permissions?.canToggle) delete changes.enable;
      updateUser(
        {
          id: user.id,
          values: changes,
          successMessage: changesOwnPassword ? null : undefined,
        },
        {
          onSuccess: (updated) => {
            if (changesOwnPassword) {
              // A new password signs out every session, including this one.
              toast.success('Contraseña actualizada. Inicia sesión de nuevo.');
              logout();
              return;
            }
            if (isSelf && currentUser) {
              setCurrentUser({ ...currentUser, name: updated.name, email: updated.email });
            }
            onClose();
          },
        }
      );
    },
  });
  const errorOf = (field: keyof UserFormValues) => visibleError(formik, field);

  const handleDelete =
    user && permissions?.canDelete
      ? () =>
          handleConfirmAlert({
            title: 'Eliminar usuario',
            message: deleteUserMessage(user),
            onclick: async () => deleteUser(user.id, { onSuccess: onClose }),
          })
      : undefined;

  const subtitle = !user
    ? 'Podrá entrar al dashboard y gestionar todo excepto los usuarios.'
    : user.role === 'admin'
      ? 'Administrador: puede gestionar usuarios.'
      : 'Usuario: acceso a todo excepto la gestión de usuarios.';

  return (
    <FormDrawer
      title={isEdit ? (permissions?.isSelf ? 'Mi cuenta' : 'Editar usuario') : 'Nuevo usuario'}
      subtitle={subtitle}
      isDirty={formik.dirty}
      isBusy={isCreating || isUpdating || isDeleting}
      isSubmitting={isCreating || isUpdating}
      submitLabel={isEdit ? 'Guardar cambios' : 'Crear usuario'}
      submitDisabled={isEdit && !formik.dirty}
      onSubmit={formik.handleSubmit}
      onClose={onClose}
      onDelete={handleDelete}
    >
      <Field label="Nombre (opcional)" htmlFor="name" error={errorOf('name')}>
        <input
          id="name"
          name="name"
          autoFocus
          maxLength={100}
          value={formik.values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={inputClass(Boolean(errorOf('name')))}
          placeholder="Ej: Laura Gómez"
        />
      </Field>

      <Field label="Correo" htmlFor="email" error={errorOf('email')} hint="Lo usará para iniciar sesión.">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="off"
          value={formik.values.email}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className={inputClass(Boolean(errorOf('email')))}
          placeholder="nombre@correo.com"
        />
      </Field>

      <Field
        label={isEdit ? 'Nueva contraseña' : 'Contraseña'}
        htmlFor="password"
        error={errorOf('password')}
        hint={
          isEdit
            ? `Déjala vacía para mantener la actual. Si la cambias, ${permissions?.isSelf ? 'tendrás' : 'tendrá'} que iniciar sesión de nuevo.`
            : `Mínimo ${MIN_PASSWORD_LENGTH} caracteres. Compártela con la persona por un canal seguro.`
        }
      >
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={formik.values.password}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className={`${inputClass(Boolean(errorOf('password')))} pr-20`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-medium text-secondary hover:bg-primary/30"
          >
            {showPassword ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </Field>

      {!permissions || permissions.canToggle ? (
        <div className="rounded-xl border border-gray-200 p-4">
          <SwitchRow
            id="enable"
            title="Activo"
            description="Los usuarios inactivos no pueden iniciar sesión."
            enabled={formik.values.enable}
            onToggle={(enable) => formik.setFieldValue('enable', enable)}
          />
        </div>
      ) : (
        <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">{permissions.lockReason}.</p>
      )}
    </FormDrawer>
  );
};
