
import { previewFetch } from '@/preview/api.mjs';
/**
 * /robots.txt — let crawlers index every public page but keep dashboards,
 * auth, and the API surface out of the index. Sitemap reference points
 * directly at /sitemap.xml so first-visit crawlers (Bing, etc.) find it
 * without hunting through Search Console.
 *
 * Two admin toggles (settings, /admin/seo) reshape the output at runtime:
 *   - seo.blockAiCrawlers → adds a Disallow block for the LLM training bots
 *   - seo.noindexSite     → Disallow: / for everyone (migration / private beta)
 * The base disallow list stays HARDCODED — a free-text, admin-editable disallow
 * is the easiest way to accidentally de-index your own store.
 */
import { SITE_URL } from './lib/seo';

const API_BASE = '';

export const revalidate = 300;

// The well-known LLM training / scraping user agents. Blocking these does NOT
// affect Google or Bing search indexing (Googlebot ≠ Google-Extended).
const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-Web',
  'anthropic-ai', 'CCBot', 'Google-Extended', 'Bytespider', 'Amazonbot',
  'Applebot-Extended', 'PerplexityBot', 'Meta-ExternalAgent', 'cohere-ai',
];

async function readFlags() {
  try {
    const res = await previewFetch(`${API_BASE}/api/public/branding`, { next: { revalidate } });
    if (!res.ok) return {};
    const b = (await res.json()).branding || {};
    return { blockAi: !!b['seo.blockAiCrawlers'], noindex: !!b['seo.noindexSite'] };
  } catch { return {}; }
}

export default async function robots() {
  const { blockAi, noindex } = await readFlags();
  const baseDisallow = ['/admin/', '/seller/', '/buyer/', '/auth/', '/api/', '/_next/'];

  // Whole-site noindex: refuse everyone. Everything else is moot.
  if (noindex) {
    return { rules: [{ userAgent: '*', disallow: '/' }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
  }

  const rules = [{ userAgent: '*', allow: '/', disallow: baseDisallow }];
  if (blockAi) rules.push({ userAgent: AI_BOTS, disallow: '/' });

  return { rules, sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
}
