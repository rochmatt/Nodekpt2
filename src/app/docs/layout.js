import { pageMetadata } from '../lib/seo';
import DocsShell from './DocsShell';

// This layout used to be a client component (it renders a usePathname-driven
// nav), which meant /docs and everything under it could not export metadata and
// inherited the root `canonical: '/'` — telling Google the docs are a duplicate
// of the homepage. The interactive shell moved to DocsShell.js so this file can
// stay a server component and own the metadata.
export const metadata = pageMetadata({
  path: '/docs',
  title: 'Dokumentasi',
  description: 'Panduan lengkap NodeKPT untuk buyer, seller, dan integrasi API.',
});

export default function DocsLayout({ children }) {
  return <DocsShell>{children}</DocsShell>;
}
