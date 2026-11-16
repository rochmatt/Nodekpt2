'use client';

/**
 * Admin → Marketplace Ranking: the "Recommended" order of All products (/marketplace), the order buyers
 * see, with each product's score breakdown so staff can see why a card sits where it does
 * (GET /api/admin/marketplace/ranking ← services/marketplaceRank). Read-only.
 */
import { useEffect, useMemo, useState } from 'react';
import { ListOrdered, RefreshCw, Search, ExternalLink, Star } from 'lucide-react';
import { api } from '../../lib/api';
import styles from '../../components/dashboard.module.css';

// [key, label, short label under the bars]
const PARTS = [
  ['demand', 'Demand', 'Demand'], ['buyers', 'Buyers', 'Buyers'], ['retention', 'Retention', 'Retain'], ['quality', 'Quality', 'Quality'],
  ['interest', 'Interest', 'Interest'], ['value', 'Value', 'Value'], ['freshness', 'Fresh', 'Fresh'],
];
const KINDS = [['all', 'All'], ['package', 'VPS'], ['cloud', 'Cloud'], ['proxy', 'Proxy'], ['dedicated', 'Dedicated'], ['baremetal', 'Bare metal']];
const kindOf = (k) => (k === 'proxy711' ? 'proxy' : k);
const KIND_LABEL = { package: 'VPS', cloud: 'Cloud', proxy: '9proxy', proxy711: '711Proxy', dedicated: 'Dedicated', baremetal: 'Bare metal' };
const TIER = { 0: ['Premium', '#b45309', '#fef3c7'], 1: ['Listed', '#0f766e', '#ccfbf1'], 2: ['Unavailable', '#b91c1c', '#fee2e2'] };
const PAGE = 100;
const rupiah = (n) => (n == null ? '—' : `Rp ${Number(n).toLocaleString('id-ID')}`);
const pct = (w) => `${Math.round(w * 100)}%`;

function fetchRanking() {
  return api.get('/api/admin/marketplace/ranking');
}

function Chip({ children, color, bg }) {
  return <span style={{ display: 'inline-block', padding: '1px 7px', borderRadius: 6, fontSize: 11, fontWeight: 700, color, background: bg, whiteSpace: 'nowrap' }}>{children}</span>;
}

/** Seven 0..1 bars; the tooltip shows what each part adds to the score (weight × part × 100). */
function Breakdown({ parts, weights }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 34px)', gap: 4 }}>
      {PARTS.map(([k, label, short]) => {
        const v = Number(parts?.[k] || 0);
        const w = Number(weights?.[k] || 0);
        return (
          <div key={k} title={`${label}: ${v.toFixed(2)} × ${pct(w)} = ${(v * w * 100).toFixed(1)} pts`}>
            <div style={{ height: 30, background: '#f1f5f9', borderRadius: 4, display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
              <div style={{ width: '100%', height: `${Math.round(v * 100)}%`, background: '#14b8a6' }} />
            </div>
            <div style={{ fontSize: 9.5, color: '#64748b', textAlign: 'center', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden' }}>{short}</div>
          </div>
        );
      })}
    </div>
  );
}

function Signals({ item }) {
  const s = item.explain?.signals;
  if (item.kind === 'baremetal') return <span style={{ color: '#64748b' }}>Scored on value among reseller boxes</span>;
  if (!s) return <span style={{ color: '#94a3b8' }}>—</span>;
  const rating = s.ratingCount > 0 ? (s.ratingSum / s.ratingCount).toFixed(1) : null;
  return (
    <span style={{ color: '#334155', lineHeight: 1.6 }}>
      {s.buyers90} buyers (90d) · {s.live} live · {s.paidOrders} paid orders
      {s.renewals90 > 0 && <> · {s.renewals90} returning</>}
      {s.problems > 0 && <> · <span style={{ color: '#b91c1c' }}>{s.problems} cancelled/disputed</span></>}
      {rating && <> · <Star size={11} fill="#f59e0b" color="#f59e0b" style={{ verticalAlign: '-1px' }} /> {rating} ({s.ratingCount})</>}
      {s.interest > 0 && <> · {s.interest} wishlist/alerts</>}
      {s.ageDays != null && s.ageDays <= 30 && <> · new ({s.ageDays}d)</>}
    </span>
  );
}

export default function MarketplaceRankingPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState('all');
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let alive = true;
    fetchRanking()
      .then((d) => { if (alive) { setData(d); setError(null); } })
      .catch((e) => { if (alive) setError(e.message || 'Failed to load the ranking'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  function refresh() {
    setLoading(true);
    fetchRanking()
      .then((d) => { setData(d); setError(null); })
      .catch((e) => setError(e.message || 'Failed to load the ranking'))
      .finally(() => setLoading(false));
  }

  const items = useMemo(() => data?.items || [], [data]);
  const counts = useMemo(() => {
    const c = { all: items.length };
    for (const it of items) c[kindOf(it.kind)] = (c[kindOf(it.kind)] || 0) + 1;
    return c;
  }, [items]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((it) => (kind === 'all' || kindOf(it.kind) === kind)
      && (!needle || `${it.name} ${it.store || ''}`.toLowerCase().includes(needle)));
  }, [items, kind, q]);
  const weights = data?.weights || {};

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <ListOrdered size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Marketplace Ranking
        </h1>
        <p className={styles.pageSubtitle}>
          How &quot;Recommended&quot; orders All products on /marketplace: the same order buyers see. Read-only; scores refresh about every 10 minutes.
        </p>
      </div>

      <div className={styles.card} style={{ marginBottom: 14, fontSize: 12.5, color: '#334155', lineHeight: 1.7 }}>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Score (0–100)</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
          {PARTS.map(([k, label]) => <Chip key={k} color="#0f766e" bg="#f0fdfa">{label} {pct(weights[k] || 0)}</Chip>)}
        </div>
        Demand = new purchases (a sale 30 days ago counts half) · Buyers = distinct paying buyers in 90 days · Retention = live services, renewals and returning buyers · Quality = reviews (Bayesian) and the share of paid orders cancelled or disputed · Interest = wishlists and restock alerts · Value = price per resource vs similar products · Fresh = boost for new listings, halving every 14 days.
        <br />
        Orders by staff, @nodekpt.com accounts and the store itself don&apos;t count. Products checkout would refuse are always last; seller-paid Premium stays first; Featured adds +{data?.featuredBonus ?? 10}; each further product of the same store line is multiplied by {data?.storeRepeatFactor ?? 0.85}{' '}(so the &quot;rank&quot; can be lower than the raw score).
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => { setKind(k); setShown(PAGE); }}
            className={`btn btn-sm ${kind === k ? 'btn-primary' : 'btn-secondary'}`}>
            {label} <span style={{ opacity: 0.75 }}>({counts[k] || 0})</span>
          </button>
        ))}
        <div style={{ position: 'relative', marginLeft: 'auto', minWidth: 200, flex: '0 1 260px' }}>
          <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: '#94a3b8' }} />
          <input className="form-input" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Search product or store" style={{ paddingLeft: 28, width: '100%' }} />
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={refresh} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div className={styles.card} style={{ color: '#b91c1c', marginBottom: 12 }}>{error}</div>}

      {loading && !data ? <div className="spinner" /> : (
        <div className={styles.card} style={{ overflowX: 'auto', padding: 0 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th style={{ padding: '10px 8px', width: 44 }}>#</th>
                <th style={{ padding: '10px 8px' }}>Product</th>
                <th style={{ padding: '10px 8px' }}>Status</th>
                <th style={{ padding: '10px 8px' }}>Rank</th>
                <th style={{ padding: '10px 8px' }}>Breakdown</th>
                <th style={{ padding: '10px 8px', minWidth: 220 }}>Why</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((it) => {
                const [tierLabel, tierColor, tierBg] = TIER[it.rank?.tier ?? 1];
                return (
                  <tr key={it.key} style={{ borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: '#64748b' }}>{it.position}</td>
                    <td style={{ padding: '10px 8px', minWidth: 220 }}>
                      <a href={it.href} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, color: '#0f172a', textDecoration: 'none' }}>
                        {it.name} <ExternalLink size={11} style={{ verticalAlign: '-1px', color: '#94a3b8' }} />
                      </a>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 3, color: '#64748b' }}>
                        <Chip color="#334155" bg="#f1f5f9">{KIND_LABEL[it.kind] || it.kind}</Chip>
                        {it.store && <span>{it.store}</span>}
                        {it.price != null && <span>· {rupiah(it.price)}{it.per === 'one-time' ? ' one-time' : '/mo'}</span>}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <Chip color={tierColor} bg={tierBg}>{tierLabel}</Chip>
                      {it.explain?.featured && <div style={{ marginTop: 4 }}><Chip color="#7c3aed" bg="#ede9fe">Featured +{data?.featuredBonus ?? 10}</Chip></div>}
                    </td>
                    <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{it.rank?.score ?? '—'}</div>
                      {it.explain && it.explain.score !== it.rank?.score && <div style={{ fontSize: 11, color: '#64748b' }}>raw {it.explain.score}</div>}
                    </td>
                    <td style={{ padding: '10px 8px' }}><Breakdown parts={it.explain?.parts} weights={weights} /></td>
                    <td style={{ padding: '10px 8px' }}><Signals item={it} /></td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={6} style={{ padding: 30, textAlign: 'center', color: '#64748b' }}>No products match.</td></tr>
              )}
            </tbody>
          </table>
          {rows.length > shown && (
            <div style={{ padding: 12, textAlign: 'center', borderTop: '1px solid #f1f5f9' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShown((n) => n + PAGE)}>
                Show {Math.min(PAGE, rows.length - shown)} more ({rows.length - shown} left)
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
