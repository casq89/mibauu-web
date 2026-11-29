'use client';
import React from 'react';
import Link from 'next/link';

type SideBarOptionProps = {
  title: string;
  href: string;
  component: React.ReactElement;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => void;
  isActive?: boolean;
  /** Notification-style counter shown at the right; hidden when 0 or missing. */
  badge?: number;
  /** Accessible description of the badge, e.g. "3 pedidos pendientes". */
  badgeLabel?: string;
};

export const SideBarOption = ({
  title,
  href,
  component,
  onClick,
  isActive = false,
  badge,
  badgeLabel,
}: SideBarOptionProps) => (
  <li>
    <Link
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-secondary/50 ${
        isActive
          ? 'bg-primary/60 font-semibold text-on-primary dark:bg-primary/15 dark:text-primary'
          : 'font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
      href={href}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
    >
      {component}
      <span>{title}</span>
      {badge ? (
        <span
          className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold leading-none text-white tabular-nums dark:text-gray-50"
          title={badgeLabel}
        >
          <span aria-hidden>{badge > 99 ? '99+' : badge}</span>
          {badgeLabel ? <span className="sr-only">{badgeLabel}</span> : null}
        </span>
      ) : null}
    </Link>
  </li>
);
