import type { NextConfig } from 'next';

// React's development build needs eval and a socket for hot reload. Neither is allowed in the production build.
const dev = process.env.NODE_ENV === 'development';

/** The owner's own map service, checked when the site is built, so that a wrong address stops the build and not the map. */
function ownTiles(): string {
  const url = process.env.NEXT_PUBLIC_TILE_URL;
  if (!url) return '';
  const u = URL.canParse(url) ? new URL(url) : null;
  if (u?.protocol !== 'https:' || !['{z}', '{x}', '{y}'].every((k) => url.includes(k))) throw new Error('NEXT_PUBLIC_TILE_URL must be an https address that contains {z}, {x} and {y}.');
  return ` ${u.origin}`;
}

/** What a page may load. Only the map services are outside this site; see BASEMAPS in src/config/siteConfig.ts before adding one. */
const policy = {
  'default-src': "'self'",
  // Next.js starts each page with inline scripts. Pages are static, so a per-request nonce is not possible without rendering all of them on demand.
  'script-src': `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  'style-src': "'self' 'unsafe-inline'",
  'img-src': `'self' data: blob: https://tile.openstreetmap.org https://basemaps.cartocdn.com${ownTiles()}`,
  'font-src': "'self'",
  'connect-src': `'self'${dev ? ' ws:' : ''}`,
  // The studio shows the user's own PDF beside the entry form. The file never leaves the browser.
  'frame-src': "'self' blob:",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'self'",
  'frame-ancestors': "'self'",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: Object.entries(policy).map(([k, v]) => `${k} ${v}`).join('; ') },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // OpenStreetMap refuses requests that do not say which site they come from, so the origin is still sent.
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};

export default nextConfig;
