'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { isAdmin, useCurrentUser } from '@/hooks/use-current-user';
import {
  ChartIcon,
  DocEditIcon,
  ExitIcon,
  FeedbackIcon,
  PawIcon,
  OffersIcon,
  OrdersIcon,
  PeopleIcon,
  StatsIcon,
  UserIcon,
} from '../side-icons';
import { SideBarOption } from '../side-bar-option';
import { useGetOrders } from '@/services/orders/useGetOrders';
import { isActiveOrder } from '@/utils/orders';
import { pluralize } from '@/app/dashboard/_components/shared/ui';

type SideBarProps = {
  /** Only used on small screens, where the sidebar is an off-canvas menu. */
  isOpen?: boolean;
  onClose?: () => void;
};

type NavItem = {
  title: string;
  href: string;
  icon: React.ReactElement;
  adminOnly?: boolean;
};

const ORDERS_HREF = '/dashboard/orders';

const NAV_ITEMS: NavItem[] = [
  { title: 'Pedidos', href: ORDERS_HREF, icon: <OrdersIcon /> },
  { title: 'Métricas', href: '/dashboard/metrics', icon: <ChartIcon /> },
  { title: 'Productos', href: '/dashboard', icon: <StatsIcon /> },
  { title: 'Categorías', href: '/dashboard/categories', icon: <DocEditIcon /> },
  { title: 'Promociones', href: '/dashboard/offers', icon: <OffersIcon /> },
  { title: 'Opiniones', href: '/dashboard/feedback', icon: <FeedbackIcon /> },
  { title: 'Mascotas', href: '/dashboard/pets', icon: <PawIcon /> },
  { title: 'Consentimientos', href: '/dashboard/consents', icon: <UserIcon /> },
  { title: 'Usuarios', href: '/dashboard/users', icon: <PeopleIcon />, adminOnly: true },
];

export const SideBar = ({ isOpen = false, onClose }: SideBarProps) => {
  const { logout } = useAuth();
  const user = useCurrentUser();
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin(user));
  // Same query as the orders screen (shared cache, refetched every minute), so the
  // counter updates on its own and right after a status change.
  const { data: orders } = useGetOrders();
  const activeOrders = orders?.filter(isActiveOrder).length ?? 0;

  return (
    <>
      {isOpen ? (
        <div className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={onClose} aria-hidden />
      ) : null}
      <aside
        id="sidebar-multi-level-sidebar"
        className={`fixed left-0 top-0 z-50 h-screen w-64 border-r border-gray-200 bg-surface transition-transform md:top-16 md:z-20 md:h-[calc(100vh-4rem)] md:translate-x-0 md:border-r-0 md:bg-transparent ${
          isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
        aria-label="Menú principal"
      >
        <nav className="h-full overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {items.map(({ title, href, icon }) => (
              <SideBarOption
                key={href}
                title={title}
                href={href}
                component={icon}
                isActive={pathname === href}
                {...(href === ORDERS_HREF && {
                  badge: activeOrders,
                  badgeLabel: pluralize(activeOrders, 'pedido pendiente', 'pedidos pendientes'),
                })}
              />
            ))}
            <SideBarOption
              title="Salir"
              href="/login"
              component={<ExitIcon />}
              onClick={(event) => {
                event.preventDefault();
                logout();
              }}
            />
          </ul>
        </nav>
      </aside>
    </>
  );
};
