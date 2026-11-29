'use client';
import React from 'react';
import Link from 'next/link';

type SideBarOptionProps = {
  title: string;
  href: string;
  component: React.ReactElement;
  onClick?: (event: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => void;
  isActive?: boolean;
};

export const SideBarOption = ({
  title,
  href,
  component,
  onClick,
  isActive = false,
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
    </Link>
  </li>
);
