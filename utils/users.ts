import axios from 'axios';
import { toast } from 'react-toastify';
import * as Yup from 'yup';
import { User, UserFormValues } from '@/types/users';
import { handleError } from './requests';

/** Minimum password length (same rule as the backend). */
export const MIN_PASSWORD_LENGTH = 8;

export const emptyUserForm: UserFormValues = {
  name: '',
  email: '',
  password: '',
  enable: true,
};

export const userToFormValues = (user: User): UserFormValues => ({
  name: user.name ?? '',
  email: user.email,
  password: '',
  enable: user.enable,
});

export const userFormSchema = (isEdit: boolean) =>
  Yup.object({
    name: Yup.string().trim().max(100, 'Máximo 100 caracteres'),
    email: Yup.string()
      .trim()
      .required('El correo es obligatorio')
      .email('Escribe un correo válido'),
    password: isEdit
      ? Yup.string()
          .test(
            'min-if-present',
            `Mínimo ${MIN_PASSWORD_LENGTH} caracteres`,
            (value) => !value || value.length >= MIN_PASSWORD_LENGTH
          )
          .max(128, 'Máximo 128 caracteres')
      : Yup.string()
          .required('La contraseña es obligatoria')
          .min(MIN_PASSWORD_LENGTH, `Mínimo ${MIN_PASSWORD_LENGTH} caracteres`)
          .max(128, 'Máximo 128 caracteres'),
    enable: Yup.boolean(),
  });

/** JSON body for POST/PUT /api/users. On edit, an empty password is not sent (kept). */
export const toUserBody = (values: Partial<UserFormValues>) => {
  const body: Partial<UserFormValues> = { ...values };
  if (body.name !== undefined) body.name = body.name.trim();
  if (body.email !== undefined) body.email = body.email.trim().toLowerCase();
  if (!body.password) delete body.password;
  return body;
};

// Backend messages (English, API contract) -> user-facing Spanish.
const USER_ERROR_MESSAGES: Record<string, string> = {
  'Email is already in use': 'Ya existe un usuario con ese correo.',
  'You cannot disable your own account': 'No puedes desactivar tu propia cuenta.',
  'You cannot delete your own account': 'No puedes eliminar tu propia cuenta.',
  'Admin accounts cannot be deleted': 'Las cuentas de administrador no se pueden eliminar.',
  'Admin accounts can only be edited by their owner':
    'Solo el propio administrador puede editar su cuenta.',
  'Only administrators can do this': 'Solo los administradores pueden gestionar usuarios.',
};

export const handleUserError = (error: unknown) => {
  const message = axios.isAxiosError(error) ? error.response?.data?.error : undefined;
  if (typeof message === 'string' && USER_ERROR_MESSAGES[message]) {
    toast.error(USER_ERROR_MESSAGES[message]);
    return false;
  }
  return handleError(error);
};
