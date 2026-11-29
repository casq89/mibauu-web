import type { NextConfig } from 'next';

// Legacy backend function paths -> new API routes. Lets the mobile app switch
// by changing only its base URL (it calls `${BFF_URL}/functions/v1/<function>`).
const LEGACY_FUNCTION_ROUTES: Record<string, string> = {
  login: '/api/auth/login',
  products: '/api/products',
  categories: '/api/categories',
  offers: '/api/offers',
  consents: '/api/consents',
  'mobile-products': '/api/mobile/products',
  'mobile-categories': '/api/mobile/categories',
  'mobile-offer': '/api/mobile/offers',
  'mobile-consents': '/api/mobile/consents',
  'mobile-orders': '/api/mobile/orders',
};

// Same CORS policy as the legacy backend.
const CORS_HEADERS = [
  { key: 'Access-Control-Allow-Origin', value: '*' },
  {
    key: 'Access-Control-Allow-Headers',
    value: 'authorization, x-client-info, apikey, content-type',
  },
  { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
];

const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  // Lets the API test server run next to a regular `next dev` without sharing `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  images: {
    // Absolute image URLs served by the local storage driver (see server/storage).
    remotePatterns: [new URL(`${APP_URL}/api/images/**`)],
  },

  async rewrites() {
    return Object.entries(LEGACY_FUNCTION_ROUTES).map(([name, destination]) => ({
      source: `/functions/v1/${name}/:path*`,
      destination: `${destination}/:path*`,
    }));
  },

  async headers() {
    return [
      { source: '/api/:path*', headers: CORS_HEADERS },
      { source: '/functions/v1/:path*', headers: CORS_HEADERS },
    ];
  },
};

export default nextConfig;
