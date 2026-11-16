
import { previewFetch } from '@/preview/api.mjs';
/**
 * /sitemap.xml — dynamic. Streams:
 *   - Curated static pages (home, marketplace, proxy catalog, install, docs, legal)
 *   - Every active VPS package (`/marketplace/<slug>`)
 *   - Every active proxy product (`/marketplace/proxy/<slug>` falls back to /marketplace/proxy)
 *   - Every approved seller store page (`/marketplace/store/<slug>`)
 *
 * Re-generated every hour via `revalidate`. Each entry carries a sensible
 * `changefreq` + `priority` so crawl budget skews toward listings + products,
 * away from legal pages.
 *
 * `API_BASE` is read from the same env that powers the rest of the frontend
 * so this works in dev (talks to localhost:4000) and prod (talks to the same
 * origin via reverse proxy) without code changes.
 */
import { SITE_URL } from './lib/seo';

const API_BASE = '';

export const revalidate = 3600; // 1 hour

const STATIC_PAGES = [
  { path: '/',                  changefreq: 'daily',   priority: 1.0 },
  { path: '/marketplace',       changefreq: 'daily',   priority: 0.9 },
  { path: '/marketplace/proxy', changefreq: 'daily',   priority: 0.8 },
  { path: '/blog',              changefreq: 'daily',   priority: 0.7 },
  { path: '/install-hypervisor', changefreq: 'monthly', priority: 0.6 },
  { path: '/status',            changefreq: 'hourly',  priority: 0.4 },
  { path: '/about',             changefreq: 'monthly', priority: 0.5 },
  { path: '/contact',           changefreq: 'monthly', priority: 0.5 },
  { path: '/docs',              changefreq: 'monthly', priority: 0.5 },
  { path: '/docs/buyer',        changefreq: 'monthly', priority: 0.5 },
  { path: '/docs/seller',       changefreq: 'monthly', priority: 0.5 },
  { path: '/docs/api',          changefreq: 'monthly', priority: 0.5 },
  { path: '/marketplace/dedicated', changefreq: 'daily', priority: 0.8 },
  { path: '/legal/tos',         changefreq: 'yearly',  priority: 0.3 },
  { path: '/legal/privacy',     changefreq: 'yearly',  priority: 0.3 },
  { path: '/legal/refund-policy', changefreq: 'yearly', priority: 0.3 },
  { path: '/legal/faq',         changefreq: 'monthly', priority: 0.4 },
];

async function safeFetch(path) {
  try {
    const r = await previewFetch(`${API_BASE}${path}`, { next: { revalidate } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

/**
 * Walk a paginated list endpoint to the end.
 *
 * The old code asked for `limit=5000` in one shot, but the API clamps limit to
 * 50 (`Math.min(..., 50)` in backend routes/marketplace.js and routes/blog.js),
 * so the sitemap silently contained at most 50 packages and 50 posts — every
 * item past that was invisible to search engines. `maxPages` is a runaway guard.
 */
async function fetchAll(path, key, { maxPages = 40, perPage = 50 } = {}) {
  const out = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const sep = path.includes('?') ? '&' : '?';
    // eslint-disable-next-line no-await-in-loop -- pagination is inherently serial
    const res = await safeFetch(`${path}${sep}limit=${perPage}&page=${page}`);
    const rows = res?.[key] || [];
    out.push(...rows);
    if (rows.length < perPage) break;
  }
  return out;
}

export default async function sitemap() {
  const now = new Date();

  // Pull lists in parallel so a slow query doesn't serialise the build.
  const [packagesAll, proxyRes, sellersRes, blogAll, pagesRes, blogHead] = await Promise.all([
    fetchAll('/api/marketplace/packages?sortBy=newest', 'packages'),
    safeFetch('/api/marketplace/proxy'),
    safeFetch('/api/marketplace/sellers'),
    fetchAll('/api/blog', 'posts'),
    safeFetch('/api/pages'),
    safeFetch('/api/blog?limit=1'),
  ]);
  // An empty /blog (no published post) is not listed; it comes back with the first post.
  // If the blog API could not be reached, keep it rather than guess.
  const blogEmpty = !!blogHead && (blogHead.pagination?.total ?? (blogHead.posts || []).length) === 0;

  const packages = packagesAll;
  const proxyProducts = proxyRes?.products || [];
  const sellers = sellersRes?.sellers || [];
  const blogPosts = blogAll;
  const cmsPages = pagesRes?.pages || [];

  const entries = [];

  for (const p of STATIC_PAGES) {
    if (p.path === '/blog' && blogEmpty) continue;
    entries.push({
      url: `${SITE_URL}${p.path}`,
      lastModified: now,
      changeFrequency: p.changefreq,
      priority: p.priority,
    });
  }

  for (const pkg of packages) {
    const slug = pkg.slug || pkg.id;
    entries.push({
      url: `${SITE_URL}/marketplace/${slug}`,
      lastModified: pkg.updatedAt ? new Date(pkg.updatedAt) : now,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  // Proxy products each have their own detail/purchase page now.
  for (const pp of proxyProducts) {
    entries.push({
      url: `${SITE_URL}/marketplace/proxy/${pp.slug || pp.id}`,
      lastModified: pp.updatedAt ? new Date(pp.updatedAt) : now,
      changeFrequency: 'weekly',
      priority: 0.6,
    });
  }

  for (const s of sellers) {
    entries.push({
      url: `${SITE_URL}/marketplace/store/${s.slug || s.id}`,
      lastModified: s.updatedAt ? new Date(s.updatedAt) : now,
      changeFrequency: 'weekly',
      priority: 0.5,
    });
  }

  for (const post of blogPosts) {
    entries.push({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.publishedAt ? new Date(post.publishedAt) : now,
      changeFrequency: 'monthly',
      priority: 0.6,
    });
  }

  for (const pg of cmsPages) {
    entries.push({
      url: `${SITE_URL}/p/${pg.slug}`,
      lastModified: pg.updatedAt ? new Date(pg.updatedAt) : now,
      changeFrequency: 'monthly',
      priority: 0.5,
    });
  }

  return entries;
}
