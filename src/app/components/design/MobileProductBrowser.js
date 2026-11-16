'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import MobileCatalog from './MobileCatalog';
import { hasMobileCards, mobileProductWindow, usesCompactMobileHeader, mobileCardConfig } from '../../lib/mobileCatalog';
import MobileCardPresentation from './MobileCardPresentation';
import s from './mobile-product-browser.module.css';

export default function MobileProductBrowser({ products, config, catalogItem, renderProducts, moreHref, catalogFailed = false, anchorId }) {
  const t = useTranslations('siteDesign');
  const [position, setPosition] = useState(0);
  const root = useRef(null);
  const sentinel = useRef(null);
  const { mode, count, start, end, page, pages, hasMore } = mobileProductWindow(config, products.length, position);
  const visible = products.slice(start, end);
  const pageNumbers = [...new Set([0, Math.max(1, Math.min(page, pages - 2)), pages - 1])].filter(n => n < pages);

  useEffect(() => {
    if (mode !== 'infinite' || !hasMore || !sentinel.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && window.matchMedia('(max-width: 767px)').matches) {
        observer.disconnect();
        setPosition(previous => previous + 1);
      }
    }, { rootMargin: '0px 0px 120px 0px' });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [mode, hasMore, end]);

  function goToPage(next) {
    setPosition(next);
    root.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  return <div id={anchorId} className={s.root} ref={root} data-mobile-product-browser={mode}
    style={{ scrollMarginTop: usesCompactMobileHeader(config) ? '12px' : 'calc(var(--header-height, 72px) + var(--annc-h, 0px) + 12px)' }}>
    {!products.length ? <div className={s.controls}>
      <p className={s.progress} role="status">{t(catalogFailed ? 'mobileProductCatalogError' : 'mobileProductPublicEmpty')}</p>
      <Link className={s.action} href={moreHref}>{t('mobileMoreMarketplace')}<ArrowRight size={16} /></Link>
    </div> : hasMobileCards(config)
      ? <MobileCatalog items={visible.map(catalogItem)} config={config} />
      : <MobileCardPresentation config={config}>{renderProducts(visible, mobileCardConfig(config))}</MobileCardPresentation>}
    {products.length > 0 && mode !== 'all' && <div className={s.controls}>
      <p className={s.progress} role="status" aria-live="polite">{t('mobileMoreProgress', { shown: visible.length, total: products.length })}</p>
      {mode === 'pagination' && pages > 1 ? <nav className={s.pagination} aria-label={`${t('mobileMorePagination')}: ${t('mobileMorePage', { page: page + 1, pages })}`}>
        <button type="button" disabled={page === 0} onClick={() => goToPage(page - 1)} aria-label={t('mobileMorePrevious')}><ChevronLeft size={17} /></button>
        <div className={s.pageNumbers}>{pageNumbers.map((n, index) => <span key={n}>
          {index > 0 && n - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <button type="button" aria-current={page === n ? 'page' : undefined} aria-label={t('mobileMorePageNumber', { n: n + 1 })} onClick={() => goToPage(n)}>{n + 1}</button>
        </span>)}</div>
        <button type="button" disabled={page === pages - 1} onClick={() => goToPage(page + 1)} aria-label={t('mobileMoreNext')}><ChevronRight size={17} /></button>
      </nav> : mode === 'marketplace' ? <Link className={s.action} href={moreHref}>{t('mobileMoreMarketplace')}<ArrowRight size={16} /></Link>
        : hasMore && <>
          {mode === 'infinite' && <div className={s.sentinel} ref={sentinel} aria-hidden="true" />}
          <button type="button" className={s.action} onClick={() => setPosition(previous => previous + 1)}>
            {mode === 'inherit' ? t('mobileMoreExpand', { n: products.length }) : t('mobileMoreLoad', { n: Math.min(count, products.length - end) })}<ChevronDown size={16} />
          </button>
        </>}
    </div>}
  </div>;
}
