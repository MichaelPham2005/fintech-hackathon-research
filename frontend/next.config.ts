import './src/infrastructure/config/load-root-env';
import type { NextConfig } from 'next';
import { env } from './src/infrastructure/config/env';

const development = process.env.NODE_ENV === 'development';
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "script-src 'self' 'unsafe-inline'" + (development ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self' " +
    new URL(env.NEXT_PUBLIC_API_BASE_URL).origin +
    ' ' +
    new URL(env.NEXT_PUBLIC_WS_BASE_URL).origin +
    (development ? ' ws://localhost:*' : ''),
  "form-action 'self'",
].join('; ');
const config: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_ENV: env.NEXT_PUBLIC_APP_ENV,
    NEXT_PUBLIC_API_BASE_URL: env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_WS_BASE_URL: env.NEXT_PUBLIC_WS_BASE_URL,
    NEXT_PUBLIC_DEFAULT_EXECUTION_MODE: env.NEXT_PUBLIC_DEFAULT_EXECUTION_MODE,
    NEXT_PUBLIC_ENABLE_SELF_TEST: String(env.NEXT_PUBLIC_ENABLE_SELF_TEST),
    NEXT_PUBLIC_ENABLE_LIVE_TEST: String(env.NEXT_PUBLIC_ENABLE_LIVE_TEST),
    NEXT_PUBLIC_ENABLE_DEMO_STAGE: String(env.NEXT_PUBLIC_ENABLE_DEMO_STAGE),
  },
  output:
    process.env.CALLSHIELD_STANDALONE === 'true' ? 'standalone' : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};
export default config;
