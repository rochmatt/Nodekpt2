import { pageMetadata } from '../../lib/seo';

// Server layout purely to give this route its own canonical + title. Without it
// the page inherits the root layout's `canonical: '/'`, which tells Google the
// page is a duplicate of the homepage and should be dropped from the index.
export const metadata = pageMetadata({
  path: '/docs/api',
  title: 'Dokumentasi API',
  description: 'Referensi REST API NodeKPT untuk otomatisasi order, provisioning, dan manajemen VPS.',
});

export default function Layout({ children }) {
  return children;
}
