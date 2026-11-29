import type { Metadata } from 'next';
import 'react-confirm-alert/src/react-confirm-alert.css';
import './globals.css';
import './landing.css';
import { Toast } from '@/components/toast';
import { THEME_INIT_SCRIPT } from '@/hooks/use-theme';

export const metadata: Metadata = {
  title: 'mibauu',
  description: 'Tienda de productos para mascotas',
  // Served from public/ (an app/favicon.ico next to public/favicon.ico makes Next answer 500).
  icons: { icon: '/favicon.ico', apple: '/logo.png' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The init script sets the `dark` class before React hydrates.
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Toast />
      </body>
    </html>
  );
}
