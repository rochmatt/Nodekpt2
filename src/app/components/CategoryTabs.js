'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useMarketplaceBase } from '../lib/marketplaceBase';

/**
 * Marketplace category navigation tabs — Lovable-style horizontal underline
 * bar. Active tab has an accent gradient underline and a filled count chip;
 * inactive tabs are muted. Horizontal scrollable on very narrow screens so
 * every tab stays reachable without wrapping.
 */
export default function CategoryTabs({ active = 'all', style }) {
  const t = useTranslations('marketplace');
  // Base prefix follows the surface: '/marketplace' (buyer) or '/seller/marketplace'
  // (seller mirror) — keeps tab clicks inside the current context, no mode flip.
  const base = useMarketplaceBase();
  const [c, setC] = useState({ all: null, vps: null, hostkey: 0, bare: null, dedicated: null, proxy: null });

  useEffect(() => {
    // "All products" counts exactly what its grid lists (GET /api/marketplace/feed, cloud regions included).
    api.get('/api/marketplace/feed?limit=1').then((d) => setC((p) => ({ ...p, all: d.pagination?.total ?? null }))).catch(() => {});
    api.get('/api/marketplace/packages?limit=1').then((d) => setC((p) => ({ ...p, vps: d.pagination?.total ?? 0 }))).catch(() => {});
    api.get('/api/bare-metal/inventory?pageSize=1').then((d) => setC((p) => ({ ...p, bare: d.total ?? 0 }))).catch(() => {});
    // Seller-owned dedicated / bare-metal — a PARALLEL catalog (/marketplace/dedicated),
    // separate from the reseller auction feed above. Returns { servers: [...] }.
    api.get('/api/marketplace/dedicated').then((d) => setC((p) => ({ ...p, dedicated: (d.servers || []).length }))).catch(() => {});
    // Proxy tab now covers BOTH lines on /marketplace/proxy — sum 9proxy + 711Proxy.
    Promise.all([
      api.get('/api/marketplace/proxy').then((d) => (d.products || d.packages || d.proxies || d.items || []).length).catch(() => 0),
      api.get('/api/marketplace/proxy711').then((d) => (d.products || []).length).catch(() => 0),
    ]).then(([a, b]) => setC((p) => ({ ...p, proxy: a + b }))).catch(() => {});
    api.get('/api/hostkey/inventory').then((d) => setC((p) => ({ ...p, hostkey: d.enabled ? (d.inventory || []).length : 0 }))).catch(() => {});
  }, []);

  const vps = c.vps == null ? null : c.vps + c.hostkey;
  const all = c.all ?? ((c.vps == null && c.bare == null && c.proxy == null && c.dedicated == null)
    ? null : (c.vps || 0) + c.hostkey + (c.bare || 0) + (c.proxy || 0) + (c.dedicated || 0));
  const tabs = [
    { key: 'all', label: t('catAll'), href: base, count: all },
    { key: 'vps', label: t('catVps'), href: `${base}?cat=vps`, count: vps },
    { key: 'bare', label: t('catBare'), href: `${base}/bare-metal`, count: c.bare },
    { key: 'dedicated', label: t('catDedicated'), href: `${base}/dedicated`, count: c.dedicated },
    { key: 'proxy', label: t('catProxy'), href: `${base}/proxy`, count: c.proxy },
  ];

  return (
    <div className="catTabsScroll" style={style}>
      <div className="catTabsRow">
        {tabs.map((tb) => {
          const a = tb.key === active;
          return (
            <Link key={tb.key} href={tb.href} className={`catTab ${a ? 'catTabActive' : ''}`}>
              <span className="catTabLabel">{tb.label}</span>
              <span className={`catTabCount ${a ? 'catTabCountActive' : ''}`}>
                {tb.count == null ? '·' : tb.count}
              </span>
              {a && <span className="catTabUnderline" aria-hidden="true" />}
            </Link>
          );
        })}
      </div>
      <style>{`
        .catTabsScroll {
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .catTabsScroll::-webkit-scrollbar { display: none; }
        .catTabsRow {
          display: flex;
          min-width: max-content;
          align-items: center;
          gap: 24px;
          border-bottom: 1px solid var(--border-color);
        }
        .catTab {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 4px 0 12px;
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
          letter-spacing: -0.005em;
          color: var(--text-tertiary);
          transition: color 0.15s ease;
        }
        .catTab:hover { color: var(--text-primary); }
        .catTabActive { color: var(--text-primary); }
        .catTabLabel { white-space: nowrap; }
        .catTabCount {
          display: inline-grid;
          place-items: center;
          min-width: 20px;
          padding: 1px 6px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          background: rgba(148, 163, 184, 0.14);
          color: var(--status-neutral-fg);
        }
        .catTabCountActive {
          background: rgba(13, 148, 136, 0.14);
          color: var(--tint-accent-fg, #0f766e);
        }
        .catTabUnderline {
          position: absolute;
          left: 0;
          right: 0;
          bottom: -1px;
          height: 2px;
          border-radius: 999px;
          background: linear-gradient(90deg, #14b8a6 0%, #0d9488 100%);
        }
      `}</style>
    </div>
  );
}
