'use client';

/**
 * Affiliate dashboard (any verified user): join, share links, see clicks / orders / commissions,
 * browse products whose stores pay a commission. Commission lands in the wallet once the
 * store's funds for the order are released. Dark-mode ready (theme tokens only).
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { Share2, Copy, Link2, MousePointerClick, ShoppingBag, Hourglass, Wallet, Search, ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';
import { affiliateLink } from '../../lib/promo';

const rupiah = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const STAGE = {
  AWAITING_PAYMENT: { fg: 'var(--status-neutral-fg)', bg: 'var(--status-neutral-bg)', bd: 'var(--status-neutral-bd)' },
  HELD: { fg: 'var(--status-warn-fg)', bg: 'var(--status-warn-bg)', bd: 'var(--status-warn-bd)' },
  PAID: { fg: 'var(--status-paid-fg)', bg: 'var(--status-paid-bg)', bd: 'var(--status-paid-bd)' },
  VOID: { fg: 'var(--status-unpaid-fg)', bg: 'var(--status-unpaid-bg)', bd: 'var(--status-unpaid-bd)' },
};

export default function BuyerAffiliatePage() {
  const t = useTranslations('affiliate');
  const locale = useLocale();
  const { addToast } = useToast();
  const [me, setMe] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [accept, setAccept] = useState(false);
  const [joining, setJoining] = useState(false);
  const [catalog, setCatalog] = useState(null);
  const [q, setQ] = useState('');
  const [genUrl, setGenUrl] = useState('');

  useEffect(() => {
    let alive = true;
    api.get('/api/affiliate/me').then((d) => { if (alive) setMe(d); }).catch((e) => { if (alive) setLoadError(e.message || '-'); });
    return () => { alive = false; };
  }, []);

  const joined = !!me?.affiliate;
  useEffect(() => {
    if (!joined) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      api.get(`/api/affiliate/catalog?take=60${q ? `&q=${encodeURIComponent(q)}` : ''}`)
        .then((d) => { if (alive) setCatalog(d); })
        .catch(() => { if (alive) setCatalog({ items: [], total: 0 }); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [joined, q]);

  async function join() {
    setJoining(true);
    try {
      const d = await api.post('/api/affiliate/join', { acceptTerms: true });
      setMe({ ...d, enabled: true });
      addToast(t('joined'), 'success');
    } catch (e) {
      addToast(e.message || t('joinFailed'), 'error');
    } finally { setJoining(false); }
  }

  async function copy(text, okKey = 'copied') {
    try { await navigator.clipboard.writeText(text); addToast(t(okKey), 'success'); }
    catch { addToast(t('copyManual'), 'info'); }
  }

  const code = me?.affiliate?.code;
  const generated = useMemo(() => {
    if (!code || !genUrl.trim()) return '';
    try {
      const u = new URL(genUrl.trim(), typeof window !== 'undefined' ? window.location.origin : 'https://nodekpt.com');
      if (typeof window !== 'undefined' && u.host !== window.location.host) return 'FOREIGN';
      return affiliateLink(u.pathname + u.search, code);
    } catch { return ''; }
  }, [genUrl, code]);

  if (loadError) return <div className={styles.card} style={{ color: 'var(--status-unpaid-fg)' }}>{loadError === '-' ? t('loadError') : loadError}</div>;
  if (!me) return <div className="spinner" />;

  const header = (
    <div className={styles.pageHeader}>
      <div>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Share2 size={22} /> {t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>
    </div>
  );

  if (!me.enabled && !joined) {
    return <>{header}<div className={styles.card} style={{ textAlign: 'center', padding: 32, color: 'var(--text-secondary)' }}>{t('platformOff')}</div></>;
  }

  if (!joined) {
    return (
      <>
        {header}
        <div className={styles.card} style={{ maxWidth: 820 }}>
          <h3 className={styles.cardTitle} style={{ marginTop: 0 }}>{t('howTitle')}</h3>
          <ol style={{ margin: '0 0 14px', paddingLeft: 20, color: 'var(--text-primary)', fontSize: 14, lineHeight: 1.7 }}>
            <li>{t('how1')}</li>
            <li>{t('how2')}</li>
            <li>{t('how3')}</li>
          </ol>
          <Terms t={t} />
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, color: 'var(--text-primary)', margin: '14px 0' }}>
            <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} style={{ marginTop: 3 }} />
            <span>{t('acceptTerms')}</span>
          </label>
          <button type="button" className="btn btn-primary" disabled={!accept || joining} onClick={join}>{joining ? t('joining') : t('joinBtn')}</button>
        </div>
      </>
    );
  }

  const a = me.affiliate;
  const s = me.stats || {};
  return (
    <>
      {header}
      {a.status === 'SUSPENDED' && (
        <div style={{ display: 'flex', gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--status-unpaid-bg)', border: '1px solid var(--status-unpaid-bd)', color: 'var(--status-unpaid-fg)', marginBottom: 14, fontSize: 13 }}>
          <ShieldAlert size={18} style={{ flexShrink: 0 }} />
          <span>{t('suspended')}{a.suspendedReason ? ` ${t('suspendedReason', { reason: a.suspendedReason })}` : ''}</span>
        </div>
      )}
      {!me.enabled && <div className={styles.card} style={{ color: 'var(--status-warn-fg)', marginBottom: 14 }}>{t('platformPaused')}</div>}

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{t('yourCode')}</div>
          <code style={{ fontSize: 20, fontWeight: 800, letterSpacing: 2, padding: '4px 12px', borderRadius: 8, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)' }}>{a.code}</code>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(affiliateLink('/marketplace', a.code), 'linkCopied')} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Copy size={14} /> {t('copyMarketLink')}</button>
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>{t('genLabel')}</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="form-input" value={genUrl} onChange={(e) => setGenUrl(e.target.value)} placeholder="https://nodekpt.com/marketplace/…" style={{ flex: 1, minWidth: 220 }} />
            <button type="button" className="btn btn-primary btn-sm" disabled={!generated || generated === 'FOREIGN'} onClick={() => copy(generated, 'linkCopied')} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Link2 size={14} /> {t('copyLink')}</button>
          </div>
          {generated === 'FOREIGN' && <div style={{ fontSize: 12, color: 'var(--status-unpaid-fg)', marginTop: 6 }}>{t('genForeign')}</div>}
          {generated && generated !== 'FOREIGN' && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6, wordBreak: 'break-all' }}>{generated}</div>}
          <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 6 }}>{t('genHint')}</div>
        </div>
      </div>

      <div className={styles.statsGrid} style={{ marginBottom: 16 }}>
        <StatTile Icon={MousePointerClick} label={t('stClicks')} value={String(s.clicks30 || 0)} sub={t('stClicksAll', { n: s.clicksAll || 0 })} />
        <StatTile Icon={ShoppingBag} label={t('stOrders')} value={String(s.orders || 0)} sub={t('stOrdersSub')} />
        <StatTile Icon={Hourglass} label={t('stHeld')} value={rupiah(s.held)} sub={t('stAwaiting', { amount: rupiah(s.awaitingPayment) })} />
        <StatTile Icon={Wallet} label={t('stPaid')} value={rupiah(s.paid)} sub={<Link href="/buyer/wallet" style={{ color: 'var(--tint-accent-fg)' }}>{t('stWallet')}</Link>} />
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('catalogTitle')}</h3>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 9, top: 10, color: 'var(--text-tertiary)' }} />
            <input className="form-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('catalogSearch')} style={{ paddingLeft: 28, width: 240 }} />
          </div>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', margin: '6px 0 10px' }}>{t('catalogHint')}</p>
        {!catalog ? <div className="spinner" /> : catalog.items.length === 0 ? (
          <div className={styles.emptyState}><div className={styles.emptyTitle}>{q ? t('catalogNoMatch') : t('catalogEmpty')}</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead><tr><th>{t('colProduct')}</th><th>{t('colStore')}</th><th>{t('colFrom')}</th><th>{t('colRate')}</th><th>{t('colExample')}</th><th /></tr></thead>
              <tbody>
                {catalog.items.map((it) => (
                  <tr key={it.packageId}>
                    <td><Link href={`/marketplace/${it.slug || it.packageId}`} style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{it.name}</Link></td>
                    <td style={{ color: 'var(--text-secondary)' }}>{it.storeName}</td>
                    <td>{it.fromPrice ? `${rupiah(it.fromPrice)}${t('perMonth')}` : '—'}</td>
                    <td><b>{it.commissionPercent}%</b> <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{t('cookieDays', { n: it.cookieDays })}</span></td>
                    <td>{it.exampleCommission ? rupiah(it.exampleCommission) : '—'}</td>
                    <td><button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(affiliateLink(`/marketplace/${it.slug || it.packageId}`, a.code), 'linkCopied')} style={{ display: 'inline-flex', gap: 4, alignItems: 'center', whiteSpace: 'nowrap' }}><Copy size={12} /> {t('copyLink')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginTop: 0 }}>{t('historyTitle')}</h3>
        {(me.commissions || []).length === 0 ? (
          <div className={styles.emptyState}><div className={styles.emptyTitle}>{t('historyEmpty')}</div></div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className={styles.table}>
              <thead><tr><th>{t('colDate')}</th><th>{t('colProduct')}</th><th>{t('colOrderAmount')}</th><th>{t('colCommission')}</th><th>{t('colStatus')}</th></tr></thead>
              <tbody>
                {me.commissions.map((c) => {
                  const st = STAGE[c.stage] || STAGE.AWAITING_PAYMENT;
                  return (
                    <tr key={c.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{new Date(c.createdAt).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td>{c.productName || '—'}<div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{c.storeName}</div></td>
                      <td>{rupiah(c.orderAmount)}</td>
                      <td><b>{rupiah(c.paidAmount ?? c.commissionAmount)}</b> <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>({c.commissionPercent}%)</span></td>
                      <td>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700, color: st.fg, background: st.bg, border: `1px solid ${st.bd}` }}>{t(`stage_${c.stage}`)}</span>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>
                          {c.stage === 'HELD' && c.releaseExpectedAt ? t('releaseEta', { date: new Date(c.releaseExpectedAt).toLocaleDateString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short' }) }) : null}
                          {c.stage === 'VOID' && c.voidReason ? (c.voidReason.startsWith('ADMIN: ') ? t('void_ADMIN') : (t.has(`void_${c.voidReason}`) ? t(`void_${c.voidReason}`) : '')) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '10px 0 0' }}>{t('historyNote', { days: me.holdingDays ?? 3 })}</p>
      </div>

      <div className={styles.card}><Terms t={t} /></div>
    </>
  );
}

function StatTile({ Icon, label, value, sub }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statIcon} style={{ background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)' }}><Icon size={18} /></div>
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{sub}</div>}
    </div>
  );
}

function Terms({ t }) {
  return (
    <details>
      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>{t('termsTitle')}</summary>
      <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
        {['term1', 'term2', 'term3', 'term4', 'term5', 'term6'].map((k) => <li key={k}>{t(k)}</li>)}
      </ul>
    </details>
  );
}
