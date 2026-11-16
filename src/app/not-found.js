import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SearchX } from 'lucide-react';

/**
 * 404 for unmatched URLs and for notFound() thrown by any segment without its
 * own not-found (e.g. a deleted marketplace package link). Server component;
 * copy from i18n ns `notFoundPage` so EN/ID follow the NEXT_LOCALE cookie.
 */
export default async function NotFound() {
  const t = await getTranslations('notFoundPage');
  return (
    <main style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 16px', background: 'var(--bg-primary)' }}>
      <div style={{ maxWidth: 460, textAlign: 'center' }}>
        <SearchX size={44} strokeWidth={1.6} color="var(--text-tertiary)" aria-hidden="true" />
        <p style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600, color: 'var(--accent-primary)', margin: '14px 0 6px', letterSpacing: '0.08em' }}>404</p>
        <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{t('title')}</h1>
        <p style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.6, margin: '10px 0 24px' }}>{t('desc')}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/marketplace" className="btn btn-primary">{t('browse')}</Link>
          <Link href="/" className="btn btn-secondary">{t('home')}</Link>
        </div>
      </div>
    </main>
  );
}
