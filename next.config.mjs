import createNextIntlPlugin from 'next-intl/plugin';

// Cookie-based i18n (no path routing). Request config at src/i18n/request.js.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.js');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Renamed CMS pages: old links (emails, search engines) land on the new slug. The dedicated-server
  // terms used to name the supplier in their URL (white-label).
  async redirects() {
    return [
      { source: '/p/terms-hetzner', destination: '/p/terms-dedicated-hourly', permanent: true },
    ];
  },
  // Proxy API requests to backend in development
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);
