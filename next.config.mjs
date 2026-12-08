import createNextIntlPlugin from 'next-intl/plugin';

// Cookie-based i18n (no path routing). Request config at src/i18n/request.js.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.js');

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  // Renamed CMS pages keep working.
  async redirects() {
    return [
      { source: '/p/terms-hetzner', destination: '/p/terms-dedicated-hourly', permanent: true },
    ];
  },
  // Standalone UI sandbox: no backend proxy. All /api/* is answered locally by
  // src/app/api/[...path]/route.js with synthetic data (writes are blocked).
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Content-Security-Policy', value: "connect-src 'self'; form-action 'self'; frame-src 'none'; object-src 'none'; img-src 'self' data: blob: https://flagcdn.com; font-src 'self' data: https://fonts.gstatic.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; script-src 'self' 'unsafe-inline' 'unsafe-eval'" },
      ],
    }];
  },
};

export default withNextIntl(nextConfig);
