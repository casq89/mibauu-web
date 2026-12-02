import type { NextConfig } from 'next';

// CORS for the public API (the mobile app and other clients).
const CORS_HEADERS = [
  { key: 'Access-Control-Allow-Origin', value: '*' },
  {
    key: 'Access-Control-Allow-Headers',
    value: 'authorization, x-client-info, apikey, content-type, x-order-token',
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

  async headers() {
    return [{ source: '/api/:path*', headers: CORS_HEADERS }];
  },
};

export default nextConfig;
