/**
 * Blog surface layout. Uses SessionChrome so the blog gets the public
 * site header + footer for guests, and the dashboard chrome for logged-in
 * users. Server component → can export index metadata. Per-post metadata is
 * overridden by blog/[slug]/layout.js.
 */
import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export const metadata = {
  title: 'Blog — Tips, Tutorial & Update VPS',
  description: 'Artikel, tutorial, dan update seputar VPS, hosting, dan infrastruktur dari tim NodeKPT.',
  alternates: { canonical: '/blog' },
  openGraph: {
    title: 'Blog NodeKPT',
    description: 'Tips, tutorial, dan update seputar VPS & hosting.',
    url: '/blog',
    type: 'website',
  },
};

export default async function BlogLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
