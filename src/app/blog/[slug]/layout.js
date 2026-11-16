
import { previewFetch } from '@/preview/api.mjs';
/**
 * Per-post SEO. Fetches the published post server-side and emits title /
 * description / canonical / OG + Article (BlogPosting) & BreadcrumbList
 * JSON-LD. Gone posts (deleted, draft, missing) get noindex. The shell
 * (header/footer) comes from the parent blog/layout.js.
 */
import JsonLd from '../../components/JsonLd';
import { articleJsonLd, breadcrumbJsonLd } from '../../lib/seo';

const API_BASE = '';

async function fetchPost(slug) {
  try {
    const r = await previewFetch(`${API_BASE}/api/blog/${encodeURIComponent(slug)}`, { next: { revalidate: 120 } });
    if (!r.ok) return null;
    const d = await r.json();
    return d?.post || null;
  } catch { return null; }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await fetchPost(slug);
  if (!post) {
    return { title: 'Artikel tidak ditemukan', robots: { index: false, follow: false } };
  }
  // Root layout appends "· NodeKPT" via title.template; avoid double-branding.
  const title = post.seoTitle ? { absolute: post.seoTitle } : post.title;
  const description = (post.seoDescription || post.excerpt || post.title).slice(0, 280);
  const url = `/blog/${post.slug}`;
  const cover = post.coverImage
    ? (post.coverImage.startsWith('http') ? post.coverImage : `${API_BASE}${post.coverImage}`)
    : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title, description, url, type: 'article',
      images: cover ? [{ url: cover, width: 1200, height: 630, alt: post.title }] : undefined,
    },
    twitter: { card: 'summary_large_image', title: post.title, description, images: cover ? [cover] : undefined },
  };
}

export default async function BlogPostLayout({ children, params }) {
  const { slug } = await params;
  const post = await fetchPost(slug);
  const ld = [];
  if (post) {
    ld.push(articleJsonLd(post));
    ld.push(breadcrumbJsonLd([
      { name: 'Home', url: '/' },
      { name: 'Blog', url: '/blog' },
      { name: post.title, url: `/blog/${post.slug}` },
    ]));
  }
  return (
    <>
      {ld.length > 0 && <JsonLd data={ld} />}
      {children}
    </>
  );
}
