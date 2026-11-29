'use client';

import { SideBar } from '@/components/side-bar';
import { ExitIcon } from '@/components/side-icons';
import { Spinner } from '@/components/spinner';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth } from '@/hooks/use-auth';
import { CurrentUserProvider } from '@/hooks/use-current-user';
import { queryClient } from '@/services/common/react-query-client';
import { SessionUser } from '@/types/users';
import { QueryClientProvider } from '@tanstack/react-query';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import React from 'react';

type DashboardLayoutProps = {
  children: React.ReactNode;
};

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { logout, verifyToken } = useAuth();
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const pathname = usePathname();

  // Verify the session (and load the user's role) once when entering the dashboard.
  React.useEffect(() => {
    verifyToken().then(setUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close the mobile menu after navigating.
  React.useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  if (!user) return <Spinner />;
  return (
    <CurrentUserProvider value={{ user, setUser }}>
      <QueryClientProvider client={queryClient}>
        <section>
          <header className="sticky top-0 z-30 flex h-16 w-full items-center gap-3 border-b border-gray-200 bg-surface px-3 md:px-5">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Abrir menú"
              aria-expanded={isMenuOpen}
              aria-controls="sidebar-multi-level-sidebar"
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 md:hidden"
            >
              <svg aria-hidden className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              </svg>
            </button>
            <div className="flex-1 md:w-1/4 md:flex-none">
              <Image
                width={200}
                height={67}
                src={'/logo_mibauu.png'}
                alt="mibauu"
                className="h-auto w-28 md:w-36"
                priority
              />
            </div>
            <div className="hidden flex-1 text-center sm:block">
              <p className="font-medium text-gray-900">{user.name || user.email}</p>
              <p className="text-xs text-gray-500">
                {user.role === 'admin' ? 'Administrador' : 'Usuario'}
                {user.name ? ` · ${user.email}` : ''}
              </p>
            </div>
            <div className="flex items-center justify-end gap-1 md:w-1/4">
              <ThemeToggle />
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50"
                onClick={logout}
              >
                <ExitIcon />
                <span>Salir</span>
              </button>
            </div>
          </header>
          <SideBar isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} />
          <main className="min-h-[calc(100vh-4rem)] pt-2 md:ml-64">{children}</main>
        </section>
      </QueryClientProvider>
    </CurrentUserProvider>
  );
}
