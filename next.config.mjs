// Vercel sets VERCEL_ENV at build time. Its toolbar only appears on preview
// deployments, so only preview builds allow the toolbar's hosts.
const isPreview = process.env.VERCEL_ENV === 'preview';
// React needs eval in development only.
const isDev = process.env.NODE_ENV === 'development';

const sources = (...list) => list.filter(Boolean).join(' ');

// Without nonces, Next.js needs 'unsafe-inline' for its own inline scripts,
// and react-spinners sets inline styles. Amplitude sends analytics and
// session replays to its own servers, and session replay runs a blob: worker.
// HSTS isn't set here: Vercel already sends it.
const contentSecurityPolicy = [
  `default-src 'self'`,
  `script-src ${sources(`'self'`, `'unsafe-inline'`, isDev && `'unsafe-eval'`, isPreview && 'https://vercel.live')}`,
  `style-src ${sources(`'self'`, `'unsafe-inline'`, isPreview && 'https://vercel.live')}`,
  `img-src ${sources(`'self'`, 'data:', 'blob:', isPreview && 'https://vercel.live https://vercel.com')}`,
  `font-src ${sources(`'self'`, isPreview && 'https://vercel.live https://assets.vercel.com')}`,
  `connect-src ${sources(`'self'`, 'https://*.amplitude.com', isPreview && 'https://vercel.live wss://ws-us3.pusher.com')}`,
  `worker-src 'self' blob:`,
  `frame-src ${sources(`'self'`, isPreview && 'https://vercel.live')}`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Maia doesn't use next/image, so turn off the Image Optimization API
  // (the source of several critical RCE advisories, e.g. CVE-2026-96889).
  images: { unoptimized: true },

  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
