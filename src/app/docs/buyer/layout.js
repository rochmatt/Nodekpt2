import { pageMetadata } from '../../lib/seo';

// Server layout purely to give this route its own canonical + title. Without it
// the page inherits the root layout's `canonical: '/'`, which tells Google the
// page is a duplicate of the homepage and should be dropped from the index.
export const metadata = pageMetadata({
  path: '/docs/buyer',
  title: 'Panduan Buyer',
  description: 'Cara membeli, mengaktifkan, dan mengelola VPS di NodeKPT.',
});

export default function Layout({ children }) {
  return children;
}
