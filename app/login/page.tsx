'use client';

import { Button } from '@/components/button';
import { Input } from '@/components/input';
import { InputPassword } from '@/components/input-password';
import { LogoHeader } from '@/components/logo-header';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth } from '@/hooks/use-auth';
import { loginDefaultState, loginValidationSchema } from '@/utils/validation-schema';
import { useFormik } from 'formik';
import { useRouter } from 'next/navigation';

export default function Page() {
  const { login, isLoadingAuth } = useAuth();
  const router = useRouter();

  const formik = useFormik({
    initialValues: loginDefaultState,
    validationSchema: loginValidationSchema,
    onSubmit: async (formData) => {
      const wasLogged = await login(formData);

      if (wasLogged) router.push('/dashboard');
    },
  });

  return (
    <>
      <ThemeToggle className="fixed right-4 top-4" />
      <div className="relative mx-auto mt-[100px] max-w-sm rounded-xl border border-gray-200 bg-surface p-5 shadow-lg">
        <LogoHeader text="Login" />
        <form onSubmit={formik.handleSubmit}>
          <div className="relative py-3 sm:max-w-xl sm:mx-auto">
            <Input
              label="Correo electrónico"
              name="email"
              id="email"
              onChange={formik.handleChange}
              value={formik.values.email}
              error={formik.errors.email}
            />
            <InputPassword
              label="Contraseña"
              name="password"
              id="password"
              onChange={formik.handleChange}
              value={formik.values.password}
              error={formik.errors.password}
            />
            <Button label="Iniciar sesión" isLoading={isLoadingAuth} />
          </div>
        </form>
      </div>
    </>
  );
}
