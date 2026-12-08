/**
 * Public CMS page surface + per-page SEO. Wraps in SessionChrome (public
 * header/footer for guests, dashboard chrome for logged-in users).
 */
import SessionChrome from '../../components/SessionChrome';
import { hasSessionCookie } from '../../lib/sessionCookie';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000';

async function fetchPage(slug) {
  try {
    const r = await fetch(`${API_BASE}/api/pages/${encodeURIComponent(slug)}`, { next: { revalidate: 120 } });
    if (!r.ok) return null;
    const d = await r.json();
    return d?.page || null;
  } catch { return null; }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = await fetchPage(slug);
  if (!page) return { title: 'Halaman tidak ditemukan', robots: { index: false, follow: false } };
  // Root layout appends "· NodeKPT" via title.template, so don't add brand here.
  // A custom seoTitle is treated as absolute (admin gets exactly what they typed).
  const title = page.seoTitle ? { absolute: page.seoTitle } : page.title;
  const description = (page.seoDescription || page.title).slice(0, 280);
  const url = `/p/${slug}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: page.title, description, url, type: 'article' },
  };
}

export default async function PageLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
