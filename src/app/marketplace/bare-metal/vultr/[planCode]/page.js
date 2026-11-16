'use client';

/**
 * Dedicated ORDER page for one Vultr bare-metal box-spec (planCode).
 * Redesigned for modern enterprise UX:
 * - Clean professional hierarchy with dark/light theme integration
 * - Comprehensive 6-grid hardware spec cards
 * - Filterable responsive Datacenter / Region grid with latency badges & stock status
 * - Interactive OS selector & clear Hostname config
 * - Sticky modern checkout summary with hourly breakdown, wallet status, and SLA trust guarantees
 */

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Cpu,
  Database,
  HardDrive,
  Network,
  MapPin,
  ShoppingCart,
  Wallet,
  Check,
  Server,
  Zap,
  ShieldCheck,
  Clock,
  ChevronRight,
  Activity,
  Layers,
  Terminal,
  Info,
  Globe2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { api } from '../../../../lib/api';
import { useAuth } from '../../../../components/AuthProvider';
import { useToast } from '../../../../components/Toast';
import { countryCodeFromLocation, regionName } from '../../../../lib/countryFlag';
import { useLocale, useTranslations } from 'next-intl';
import { useTrackViewContent, trackInitiateCheckout } from '../../../../lib/adEvents';

const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(n) || 0);

const calculateHourly = (monthlyPrice) => {
  const p = Number(monthlyPrice) || 0;
  if (!p) return 0;
  return Math.round(p / 720); // 720 hours / 30 days
};

function Flag({ name, w = 22 }) {
  const code = countryCodeFromLocation(name);
  if (!code) return <span aria-hidden style={{ fontSize: 18 }}>🌐</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={`https://flagcdn.com/w40/${code}.png`}
      alt={name || ''}
      width={w}
      height={Math.round(w * 0.75)}
      style={{
        borderRadius: 3,
        objectFit: 'cover',
        boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
        display: 'inline-block',
        verticalAlign: 'middle'
      }}
    />
  );
}

export default function VultrMetalOrderPage() {
  const params = useParams();
  const planCode = Array.isArray(params.planCode) ? params.planCode[0] : params.planCode;
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const t = useTranslations('vultrMetal');
  const locale = useLocale();
  // API country names are English ("Germany"); show them in the UI language.
  const countryLabel = (name) => regionName(countryCodeFromLocation(name), locale) || name;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [region, setRegion] = useState('');
  const [selectedOs, setSelectedOs] = useState('');
  const [hostname, setHostname] = useState('');
  const [ordering, setOrdering] = useState(false);
  const [regionFilter, setRegionFilter] = useState('all'); // 'all' | 'ready' | 'us' | 'eu'

  useEffect(() => {
    let active = true;
    api.get(`/api/vultr/metal/${encodeURIComponent(planCode)}`)
      .then((d) => {
        if (!active) return;
        setData(d);
        const first = (d.regions || []).find((r) => r.orderable) || (d.regions || [])[0];
        setRegion(first?.region || '');
        const defOs = (d.osOptions || []).find((o) => o.badge) || (d.osOptions || [])[0];
        setSelectedOs(defOs?.id || '');
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [planCode]);

  const { spec, regions } = data || {};

  const filteredRegions = useMemo(() => {
    if (!regions) return [];
    return regions.filter((r) => {
      if (regionFilter === 'ready') return r.orderable;
      if (regionFilter === 'us') return r.country?.toLowerCase().includes('united states') || r.country?.toLowerCase().includes('usa');
      if (regionFilter === 'eu') return !r.country?.toLowerCase().includes('united states');
      return true;
    });
  }, [regions, regionFilter]);

  // Meta Pixel ViewContent — no-op unless the pixel is on. Value = the cheapest region.
  const fromPrice = (regions || []).reduce((m, r) => (r.priceIdr && (!m || r.priceIdr < m) ? r.priceIdr : m), 0);
  useTrackViewContent(spec ? `metal-${planCode}` : null, spec?.name, fromPrice, 'Bare metal');

  if (loading) {
    return (
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '60px 20px', textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 16px' }} />
        <p style={{ color: 'var(--text-tertiary)', fontSize: 14 }}>{t('loading')}</p>
      </div>
    );
  }

  if (notFound || !data || !spec) {
    return (
      <div style={{ maxWidth: 640, margin: '60px auto', padding: '40px 24px', textAlign: 'center', background: 'var(--bg-card)', borderRadius: 16, border: '1px solid var(--border-color)', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--bg-secondary, #f1f5f9)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <Server size={32} color="var(--text-tertiary)" />
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>{t('notFoundTitle')}</h1>
        <p style={{ color: 'var(--text-tertiary)', marginTop: 8, fontSize: 14, lineHeight: 1.6, overflowWrap: 'anywhere' }}>
          {t.rich('notFoundDesc', { code: planCode, c: (ch) => <code>{ch}</code> })}
        </p>
        <button
          onClick={() => router.push('/marketplace/bare-metal')}
          className="btn btn-primary"
          style={{ marginTop: 20, display: 'inline-flex', alignItems: 'center', gap: 8 }}
        >
          <ArrowLeft size={16} /> {t('seeOther')}
        </button>
      </div>
    );
  }

  const sel = (regions || []).find((r) => r.region === region) || (regions || [])[0];
  const price = sel?.priceIdr || 0;
  const hourlyEst = calculateHourly(price);
  const soldOutHere = !!(sel && !sel.orderable);
  const soldLabel = sel?.status === 'oos' ? t('oos') : t('notOpen');
  const osOptions = data?.osOptions || [];
  const selOs = osOptions.find((o) => o.id === selectedOs) || null;
  const installFee = Number(selOs?.fee) || 0;
  const totalCharge = price + installFee;

  async function placeOrder() {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/bare-metal/vultr/${planCode}`)}`);
      return;
    }
    if (!sel || !sel.orderable || !sel.productId) return;
    trackInitiateCheckout({ ids: [`metal-${planCode}`], value: totalCharge });
    setOrdering(true);
    try {
      const r = await api.post('/api/vultr/order', {
        productId: sel.productId,
        hostname: hostname.trim() || undefined,
        os: selectedOs,
      });
      addToast(t('orderOk', { number: r.orderNumber || '' }), 'success');
      router.push('/buyer/bare-metal');
    } catch (e) {
      addToast(e.message || t('orderFailed'), 'error');
    } finally {
      setOrdering(false);
    }
  }

  return (
    <div className="order-container flush-x-sm">
      {/* Breadcrumb Navigation */}
      <nav className="breadcrumb-nav" aria-label="Breadcrumb">
        <Link href="/" className="crumb-link">{t('home')}</Link>
        <ChevronRight size={13} className="crumb-sep" />
        <Link href="/marketplace" className="crumb-link">Marketplace</Link>
        <ChevronRight size={13} className="crumb-sep" />
        <Link href="/marketplace/bare-metal" className="crumb-link">Bare Metal</Link>
        <ChevronRight size={13} className="crumb-sep" />
        <span className="crumb-current">{spec.name}</span>
      </nav>

      {/* Modern Hero Showcase */}
      <header className="metal-hero">
        <div className="hero-content">
          <div className="hero-badges">
            <span className="badge-pill pulse-badge">
              <span className="pulse-dot" />
              100% Dedicated Hardware
            </span>
            <span className="badge-pill">
              <Zap size={12} />
              10 Gbps Redundant Port
            </span>
            <span className="badge-pill">
              <ShieldCheck size={12} />
              Tier-3 Datacenter SLA
            </span>
          </div>
          <h1 className="hero-title">{spec.name}</h1>
          <p className="hero-subtitle">
            {t('heroSubtitle')}
          </p>
        </div>
      </header>

      {/* Main 2-Column Responsive Layout */}
      <div className="metal-layout">
        {/* LEFT COLUMN: Specs & Configuration */}
        <div className="metal-main">
          {/* Hardware Specs Grid (6 Pillars) */}
          <section className="card-box">
            <div className="section-head">
              <div className="section-title-wrap">
                <div className="icon-badge">
                  <Cpu size={18} />
                </div>
                <div>
                  <h2 className="section-title">{t('specsTitle')}</h2>
                  <p className="section-desc">{t('specsDesc')}</p>
                </div>
              </div>
            </div>

            <div className="specs-grid">
              <div className="spec-item">
                <div className="spec-label">
                  <Cpu size={15} className="spec-icon" /> Processor
                </div>
                <div className="spec-val">{spec.cpu || 'Intel Processor'}</div>
                <div className="spec-sub">
                  {spec.cpuCores ? `${spec.cpuCores} Core / ${spec.cpuThreads || spec.cpuCores * 2} Thread` : 'Dedicated Core'}
                </div>
              </div>

              <div className="spec-item">
                <div className="spec-label">
                  <Database size={15} className="spec-icon" /> Memory (RAM)
                </div>
                <div className="spec-val">{spec.ramGb ? `${spec.ramGb} GB` : '32 GB'}</div>
                <div className="spec-sub">DDR4 ECC Registered</div>
              </div>

              <div className="spec-item">
                <div className="spec-label">
                  <HardDrive size={15} className="spec-icon" /> {t('storage')}
                </div>
                <div className="spec-val">{spec.diskGb ? `${spec.diskGb} GB` : '240 GB'}</div>
                <div className="spec-sub">{spec.driveType || 'NVMe Enterprise SSD'}</div>
              </div>

              <div className="spec-item">
                <div className="spec-label">
                  <Network size={15} className="spec-icon" /> Uplink Port
                </div>
                <div className="spec-val">{spec.networkGbps ? `${spec.networkGbps} Gbps` : '10 Gbps'}</div>
                <div className="spec-sub">Unmetered Local Ingress</div>
              </div>

              <div className="spec-item">
                <div className="spec-label">
                  <Activity size={15} className="spec-icon" /> {t('bwQuota')}
                </div>
                <div className="spec-val">
                  {spec.bandwidthGb
                    ? spec.bandwidthGb >= 1024
                      ? `${+(spec.bandwidthGb / 1024).toFixed(1)} TB`
                      : `${spec.bandwidthGb} GB`
                    : '5,120 GB'}
                </div>
                <div className="spec-sub">Premium Global Transit</div>
              </div>

              <div className="spec-item">
                <div className="spec-label">
                  <Layers size={15} className="spec-icon" /> {t('mgmtAccess')}
                </div>
                <div className="spec-val">Full Root / IPMI</div>
                <div className="spec-sub">Web Console & Remote Reboot</div>
              </div>
            </div>
          </section>

          {/* Datacenter Region Picker */}
          <section className="card-box">
            <div className="section-head between">
              <div className="section-title-wrap">
                <div className="icon-badge">
                  <MapPin size={18} />
                </div>
                <div>
                  <h2 className="section-title">{t('regionTitle')}</h2>
                  <p className="section-desc">{t('regionDesc', { n: regions?.length || 0 })}</p>
                </div>
              </div>

              {/* Quick Filter Tabs */}
              <div className="filter-tabs">
                <button
                  type="button"
                  className={`filter-btn ${regionFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setRegionFilter('all')}
                >
                  {t('filterAll', { n: regions?.length || 0 })}
                </button>
                <button
                  type="button"
                  className={`filter-btn ${regionFilter === 'ready' ? 'active' : ''}`}
                  onClick={() => setRegionFilter('ready')}
                >
                  {t('filterReady', { n: regions?.filter((r) => r.orderable).length || 0 })}
                </button>
                <button
                  type="button"
                  className={`filter-btn ${regionFilter === 'us' ? 'active' : ''}`}
                  onClick={() => setRegionFilter('us')}
                >
                  US
                </button>
                <button
                  type="button"
                  className={`filter-btn ${regionFilter === 'eu' ? 'active' : ''}`}
                  onClick={() => setRegionFilter('eu')}
                >
                  {t('filterNonUs')}
                </button>
              </div>
            </div>

            <div className="regions-grid">
              {filteredRegions.map((r) => {
                const can = r.orderable;
                const active = can && r.region === region;
                const oos = r.status === 'oos';

                return (
                  <div
                    key={r.region}
                    role="button"
                    tabIndex={can ? 0 : -1}
                    onClick={() => can && setRegion(r.region)}
                    onKeyDown={(e) => {
                      if (can && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setRegion(r.region);
                      }
                    }}
                    className={`region-card ${active ? 'selected' : ''} ${!can ? 'disabled' : ''}`}
                  >
                    <div className="region-card-top">
                      <div className="flag-wrap">
                        <Flag name={r.country} w={28} />
                      </div>
                      <div className="region-info">
                        <div className="region-city">{r.city || r.region.toUpperCase()}</div>
                        <div className="region-country">{countryLabel(r.country)} ({r.region.toUpperCase()})</div>
                      </div>
                      {active && (
                        <div className="check-indicator">
                          <CheckCircle2 size={18} />
                        </div>
                      )}
                    </div>

                    <div className="region-card-bottom">
                      {can ? (
                        <div className="region-pricing">
                          <span className="price-val">{rupiah(r.priceIdr)}</span>
                          <span className="price-cycle">{t('perMonth')}</span>
                        </div>
                      ) : (
                        <div className="region-status-badge">
                          <span className={`status-pill ${oos ? 'oos' : 'unpriced'}`}>
                            {oos ? t('oos') : t('notOpen')}
                          </span>
                        </div>
                      )}

                      {can && (
                        <span className="stock-pill ready">
                          <span className="green-dot" /> {t('readyStock')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {filteredRegions.length === 0 && (
              <div className="empty-regions">
                <AlertCircle size={20} />
                <span>{t('noRegionMatch')}</span>
              </div>
            )}
          </section>

          {/* System & Hostname Configuration */}
          <section className="card-box">
            <div className="section-head">
              <div className="section-title-wrap">
                <div className="icon-badge">
                  <Terminal size={18} />
                </div>
                <div>
                  <h2 className="section-title">{t('sysTitle')}</h2>
                  <p className="section-desc">{t('sysDesc')}</p>
                </div>
              </div>
            </div>

            <div className="config-form">
              <div className="form-group">
                <label className="form-label">
                  {t('osLabel')}
                  <span className="form-hint">{t('osHint')}</span>
                </label>
                <div className="os-options-grid">
                  {osOptions.map((os) => {
                    const isPicked = selectedOs === os.id;
                    return (
                      <button
                        key={os.id}
                        type="button"
                        onClick={() => setSelectedOs(os.id)}
                        className={`os-pill-btn ${isPicked ? 'active' : ''}`}
                      >
                        <div className="os-name">{os.name}</div>
                        <div className="os-meta">
                          <span>{os.category}</span>
                          {os.badge && <span className="os-tag">{os.badge}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="server-hostname" className="form-label">
                  {t('hostLabel')}
                  <span className="form-hint">{t.rich('hostHint', { c: (ch) => <code>{ch}</code> })}</span>
                </label>
                <div className="input-with-icon">
                  <Terminal size={16} className="input-icon" />
                  <input
                    id="server-hostname"
                    type="text"
                    value={hostname}
                    onChange={(e) => setHostname(e.target.value)}
                    maxLength={64}
                    placeholder={t('hostPh')}
                    className="styled-input"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Sticky Order Summary & Checkout */}
        <aside className="metal-sidebar">
          <div className="summary-card">
            <div className="summary-header">
              <h3 className="summary-title">{t('summaryTitle')}</h3>
              <span className="badge-tier">Tier-1 Bare Metal</span>
            </div>

            {/* Spec breakdown preview */}
            <div className="summary-breakdown">
              <div className="breakdown-row">
                <span className="row-label">{t('serverType')}</span>
                <span className="row-val font-semibold">{spec.name}</span>
              </div>
              <div className="breakdown-row">
                <span className="row-label">Datacenter</span>
                <span className="row-val highlight-location">
                  <Flag name={sel?.country} w={18} />
                  <span>{sel?.city || sel?.region || '—'}, {sel?.country ? countryLabel(sel.country) : ''}</span>
                </span>
              </div>
              <div className="breakdown-row">
                <span className="row-label">{t('os')}</span>
                <span className="row-val">
                  {selOs?.name || 'Ubuntu Linux'}
                </span>
              </div>
              <div className="breakdown-row">
                <span className="row-label">Hostname</span>
                <span className="row-val font-mono">{hostname.trim() || 'Auto-generated'}</span>
              </div>
              <div className="breakdown-row">
                <span className="row-label">{t('billingCycle')}</span>
                <span className="row-val">{t('billingValue')}</span>
              </div>
              <div className="breakdown-row">
                <span className="row-label">{t('renewal')}</span>
                <span className="row-val" style={{ fontWeight: 700, color: spec.renewable === false ? 'var(--tw-amber-700)' : '#0d9488' }}>
                  {spec.renewable === false ? t('oneTime') : t('renewable')}
                </span>
              </div>
              {installFee > 0 && (
                <div className="breakdown-row">
                  <span className="row-label">{t('winFee')}</span>
                  <span className="row-val" style={{ color: '#0d9488', fontWeight: 700 }}>
                    + {rupiah(installFee)} <span style={{ fontSize: 11, opacity: 0.7, fontWeight: 500 }}>{t('once')}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Price Box */}
            <div className="summary-price-box">
              <div className="price-row-main">
                <span className="price-title">{t('totalPayment')}</span>
                {soldOutHere ? (
                  <div className="price-oos-wrap">
                    <span className="price-oos-text">{soldLabel}</span>
                  </div>
                ) : installFee > 0 ? (
                  <div className="price-value-wrap">
                    <span className="price-amount">{rupiah(totalCharge)}</span>
                    <span className="price-period">{t('firstMonth')}</span>
                  </div>
                ) : (
                  <div className="price-value-wrap">
                    <span className="price-amount">{rupiah(price)}</span>
                    <span className="price-period">{t('perMonth')}</span>
                  </div>
                )}
              </div>

              {!soldOutHere && installFee > 0 && spec.renewable !== false && (
                <div className="price-hourly-row">
                  <span>{t('nextRenewal')}</span>
                  <span className="hourly-tag">{t('perMonthSpaced', { price: rupiah(price) })}</span>
                </div>
              )}
              {!soldOutHere && spec.renewable === false && (
                <div className="price-hourly-row">
                  <span>{t('afterMonth')}</span>
                  <span className="hourly-tag" style={{ color: 'var(--tw-amber-700)' }}>{t('autoEnds')}</span>
                </div>
              )}
              {!soldOutHere && installFee === 0 && hourlyEst > 0 && (
                <div className="price-hourly-row">
                  <span>{t('hourlyEst')}</span>
                  <span className="hourly-tag">{t('perHour', { price: rupiah(hourlyEst) })}</span>
                </div>
              )}

              <div className="wallet-notice">
                <Wallet size={15} className="wallet-icon" />
                <span>{t('walletNote')}</span>
              </div>
            </div>

            {/* Action CTA Button */}
            <button
              type="button"
              onClick={placeOrder}
              disabled={ordering || !sel || soldOutHere}
              className={`order-cta-btn ${soldOutHere ? 'disabled' : ''}`}
            >
              {ordering ? (
                <>
                  <div className="mini-spinner" /> {t('processingOrder')}
                </>
              ) : soldOutHere ? (
                <>
                  <AlertCircle size={18} /> {t('locationUnavailable')}
                </>
              ) : user ? (
                <>
                  <ShoppingCart size={18} /> {t('orderDeploy')}
                </>
              ) : (
                <>
                  <ShoppingCart size={18} /> {t('loginContinue')}
                </>
              )}
            </button>

            {/* Trust & Guarantee Highlights */}
            <div className="trust-features">
              <div className="trust-item">
                <Clock size={15} className="trust-icon" />
                <div>
                  <strong>{t('trustFast')}</strong>
                  <p>{t('trustFastDesc')}</p>
                </div>
              </div>

              <div className="trust-item">
                <ShieldCheck size={15} className="trust-icon" />
                <div>
                  <strong>{t('trustSla')}</strong>
                  <p>{t('trustSlaDesc')}</p>
                </div>
              </div>

              <div className="trust-item">
                <Globe2 size={15} className="trust-icon" />
                <div>
                  <strong>Full Dedicated Access</strong>
                  <p>{t('trustAccessDesc')}</p>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Floating Checkout Bar */}
      <div className="mobile-checkout-bar">
        <div className="mobile-checkout-info">
          <div className="mobile-checkout-price">
            {soldOutHere ? (
              <span className="mobile-oos-tag">{soldLabel}</span>
            ) : installFee > 0 ? (
              <>
                <span className="mobile-price-val">{rupiah(totalCharge)}</span>
                <span className="mobile-price-period">{t('month1')}</span>
              </>
            ) : (
              <>
                <span className="mobile-price-val">{rupiah(price)}</span>
                <span className="mobile-price-period">{t('perMo')}</span>
              </>
            )}
          </div>
          <div className="mobile-checkout-meta">
            <Flag name={sel?.country} w={16} />
            <span className="mobile-loc-text">{sel?.city || sel?.region?.toUpperCase() || t('pickLocation')}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={placeOrder}
          disabled={ordering || !sel || soldOutHere}
          className={`mobile-cta-btn ${soldOutHere ? 'disabled' : ''}`}
        >
          {ordering ? (
            <>
              <div className="mini-spinner" /> {t('processing')}
            </>
          ) : soldOutHere ? (
            <>
              <AlertCircle size={16} /> {t('oos')}
            </>
          ) : user ? (
            <>
              <ShoppingCart size={16} /> {t('orderNow')}
            </>
          ) : (
            <>
              <ShoppingCart size={16} /> Login & Order
            </>
          )}
        </button>
      </div>

      {/* Styled JSX Scoped Styles */}
      <style jsx>{`
        .order-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 18px 20px 60px;
          color: var(--text-primary);
        }

        /* Breadcrumbs */
        .breadcrumb-nav {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          margin-bottom: 20px;
          color: var(--text-tertiary);
          overflow-x: auto;
          white-space: nowrap;
        }
        .crumb-link {
          color: var(--text-tertiary);
          text-decoration: none;
          transition: color 0.15s ease;
        }
        .crumb-link:hover {
          color: #0d9488;
        }
        .crumb-sep {
          opacity: 0.5;
        }
        .crumb-current {
          color: var(--text-primary);
          font-weight: 600;
        }

        /* Hero */
        .metal-hero {
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f766e 100%);
          border-radius: 20px;
          padding: 32px 36px;
          color: #ffffff;
          margin-bottom: 24px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.12);
          position: relative;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .metal-hero::after {
          content: '';
          position: absolute;
          right: -40px;
          bottom: -60px;
          width: 280px;
          height: 280px;
          background: radial-gradient(circle, rgba(20, 184, 166, 0.25) 0%, transparent 70%);
          pointer-events: none;
        }
        .hero-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 14px;
        }
        .badge-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11.5px;
          font-weight: 700;
          padding: 4px 12px;
          border-radius: 20px;
          background: rgba(255, 255, 255, 0.18);
          border: 1px solid rgba(255, 255, 255, 0.25);
          backdrop-filter: blur(8px);
          color: #ffffff !important;
          letter-spacing: 0.3px;
        }
        .pulse-badge {
          background: rgba(13, 148, 136, 0.35);
          color: #5eead4;
          border: 1px solid rgba(94, 234, 212, 0.3);
        }
        .pulse-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #5eead4;
          box-shadow: 0 0 8px #5eead4;
          display: inline-block;
        }
        .hero-title {
          font-size: 28px;
          font-weight: 800;
          letter-spacing: -0.5px;
          margin: 0 0 10px;
          line-height: 1.25;
          color: #ffffff !important;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
        }
        .hero-subtitle {
          font-size: 14.5px;
          line-height: 1.6;
          color: #e2e8f0 !important;
          margin: 0;
          max-width: 760px;
          text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
        }

        /* Layout */
        .metal-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 380px;
          gap: 24px;
          align-items: start;
        }
        .metal-main {
          display: flex;
          flex-direction: column;
          gap: 24px;
          min-width: 0; /* let the column shrink to the viewport (grids fit, no h-overflow) */
        }

        /* Card Container */
        .card-box {
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          border-radius: 16px;
          padding: 24px;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.02);
        }
        .section-head {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          margin-bottom: 20px;
        }
        .section-head.between {
          justify-content: space-between;
          flex-wrap: wrap;
        }
        .section-title-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .icon-badge {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: rgba(13, 148, 136, 0.1);
          color: #0d9488;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .section-title {
          font-size: 17px;
          font-weight: 800;
          margin: 0;
          color: var(--text-primary);
          letter-spacing: -0.2px;
        }
        .section-desc {
          font-size: 12.5px;
          color: var(--text-tertiary);
          margin: 3px 0 0;
        }

        /* Hardware Specs Grid */
        .specs-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 14px;
        }
        .spec-item {
          background: var(--bg-secondary, #f8fafc);
          border: 1px solid var(--border-color);
          border-radius: 12px;
          padding: 16px;
          min-width: 0; /* grid item shrinks; long sub-text wraps instead of overflowing */
          transition: transform 0.15s ease, border-color 0.15s ease;
        }
        .spec-item:hover {
          border-color: rgba(13, 148, 136, 0.4);
          transform: translateY(-2px);
        }
        .spec-label {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          font-weight: 600;
          color: var(--text-tertiary);
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin-bottom: 8px;
        }
        .spec-icon {
          color: #0d9488;
        }
        .spec-val {
          font-size: 16px;
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1.3;
        }
        .spec-sub {
          font-size: 11.5px;
          color: var(--text-tertiary);
          margin-top: 4px;
        }

        /* Region Picker */
        .filter-tabs {
          display: flex;
          gap: 6px;
          background: var(--bg-secondary, #f1f5f9);
          padding: 4px;
          border-radius: 10px;
          align-self: center;
        }
        .filter-btn {
          border: none;
          background: transparent;
          color: var(--text-secondary);
          font-size: 12px;
          font-weight: 600;
          padding: 6px 12px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .filter-btn.active {
          background: var(--bg-card);
          color: #0d9488;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
        }
        .regions-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        .region-card {
          background: var(--bg-card);
          border: 1.5px solid var(--border-color);
          border-radius: 14px;
          padding: 16px;
          min-width: 0; /* shrink to its grid track, no overflow */
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          position: relative;
        }
        .region-card:hover:not(.disabled) {
          border-color: #0d9488;
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(13, 148, 136, 0.08);
        }
        .region-card.selected {
          border-color: #0d9488;
          background: rgba(13, 148, 136, 0.04);
          box-shadow: 0 0 0 1px #0d9488, 0 6px 20px rgba(13, 148, 136, 0.12);
        }
        .region-card.disabled {
          opacity: 0.55;
          cursor: not-allowed;
          background: var(--bg-secondary, #f8fafc);
        }
        .region-card-top {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 12px;
        }
        .flag-wrap {
          flex-shrink: 0;
          display: flex;
          align-items: center;
        }
        .region-info {
          flex: 1;
          min-width: 0;
        }
        .region-city {
          font-size: 15px;
          font-weight: 700;
          color: var(--text-primary);
          line-height: 1.3;
        }
        .region-country {
          font-size: 12px;
          color: var(--text-tertiary);
          margin-top: 2px;
        }
        .check-indicator {
          color: #0d9488;
          display: flex;
          align-items: center;
        }
        .region-card-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-top: 10px;
          border-top: 1px solid var(--border-color);
        }
        .region-pricing .price-val {
          font-size: 15px;
          font-weight: 800;
          color: var(--text-primary);
        }
        .region-pricing .price-cycle {
          font-size: 11px;
          color: var(--text-tertiary);
          margin-left: 2px;
        }
        .stock-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 12px;
        }
        .stock-pill.ready {
          background: rgba(16, 185, 129, 0.1);
          color: #059669;
        }
        .green-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #10b981;
        }
        .status-pill {
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 12px;
        }
        .status-pill.oos {
          background: rgba(239, 68, 68, 0.1);
          color: var(--tw-red-600);
        }
        .status-pill.unpriced {
          background: var(--bg-secondary, #e2e8f0);
          color: var(--text-tertiary);
        }
        .empty-regions {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 24px;
          background: var(--bg-secondary, #f8fafc);
          border-radius: 12px;
          color: var(--text-tertiary);
          font-size: 13px;
          justify-content: center;
        }

        /* Config Form */
        .config-form {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .form-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .form-label {
          font-size: 13.5px;
          font-weight: 700;
          color: var(--text-primary);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .form-hint {
          font-size: 12px;
          font-weight: 500;
          color: var(--text-tertiary);
        }
        .os-options-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 10px;
        }
        .os-pill-btn {
          border: 1.5px solid var(--border-color);
          background: var(--bg-secondary, #f8fafc);
          border-radius: 12px;
          padding: 12px 14px;
          text-align: left;
          min-width: 0; /* shrink to grid track, no overflow */
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .os-pill-btn:hover {
          border-color: #0d9488;
        }
        .os-pill-btn.active {
          border-color: #0d9488;
          background: rgba(13, 148, 136, 0.05);
          box-shadow: 0 0 0 1px #0d9488;
        }
        .os-name {
          font-size: 13.5px;
          font-weight: 700;
          color: var(--text-primary);
        }
        .os-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11.5px;
          color: var(--text-tertiary);
          margin-top: 4px;
        }
        .os-tag {
          font-size: 10px;
          font-weight: 700;
          background: #0d9488;
          color: #fff;
          padding: 2px 6px;
          border-radius: 4px;
        }
        .input-with-icon {
          position: relative;
          display: flex;
          align-items: center;
        }
        .input-icon {
          position: absolute;
          left: 14px;
          color: var(--text-tertiary);
        }
        .styled-input {
          width: 100%;
          padding: 12px 14px 12px 42px;
          border-radius: 10px;
          border: 1.5px solid var(--border-color);
          background: var(--bg-card);
          color: var(--text-primary);
          font-size: 14px;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .styled-input:focus {
          outline: none;
          border-color: #0d9488;
          box-shadow: 0 0 0 3px rgba(13, 148, 136, 0.15);
        }

        /* Sidebar / Sticky Checkout */
        .metal-sidebar {
          position: sticky;
          top: 20px;
        }
        .summary-card {
          background: var(--bg-card);
          border: 1.5px solid var(--border-color);
          border-radius: 18px;
          padding: 24px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.04);
        }
        .summary-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 16px;
          border-bottom: 1px solid var(--border-color);
        }
        .summary-title {
          font-size: 16px;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
        }
        .badge-tier {
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 6px;
          background: rgba(13, 148, 136, 0.1);
          color: #0d9488;
        }
        .summary-breakdown {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 18px 0;
          border-bottom: 1px solid var(--border-color);
        }
        .breakdown-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 13px;
          gap: 12px;
        }
        .row-label {
          color: var(--text-tertiary);
          font-weight: 500;
        }
        .row-val {
          color: var(--text-primary);
          text-align: right;
        }
        .font-semibold {
          font-weight: 700;
        }
        .font-mono {
          font-family: monospace;
          font-size: 12px;
        }
        .highlight-location {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-weight: 600;
        }
        .summary-price-box {
          padding: 18px 0 14px;
        }
        .price-row-main {
          display: flex;
          justify-content: space-between;
          align-items: baseline;
        }
        .price-title {
          font-size: 13px;
          font-weight: 600;
          color: var(--text-secondary);
        }
        .price-value-wrap {
          text-align: right;
        }
        .price-amount {
          font-size: 26px;
          font-weight: 900;
          color: #0d9488;
          letter-spacing: -0.5px;
        }
        .price-period {
          font-size: 12px;
          color: var(--text-tertiary);
          font-weight: 600;
          margin-left: 2px;
        }
        .price-oos-wrap {
          background: rgba(239, 68, 68, 0.1);
          color: var(--tw-red-600);
          padding: 4px 10px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 700;
        }
        .price-hourly-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 12px;
          color: var(--text-tertiary);
          margin-top: 6px;
        }
        .hourly-tag {
          font-weight: 700;
          color: var(--text-secondary);
        }
        .wallet-notice {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 12px;
          color: #0d9488;
          background: rgba(13, 148, 136, 0.08);
          padding: 10px 12px;
          border-radius: 10px;
          margin-top: 14px;
          line-height: 1.45;
        }
        .wallet-icon {
          flex-shrink: 0;
          margin-top: 1px;
        }
        .order-cta-btn {
          width: 100%;
          padding: 14px;
          border-radius: 12px;
          border: none;
          background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
          color: #ffffff;
          font-size: 15px;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 4px 14px rgba(13, 148, 136, 0.28);
          margin-top: 10px;
        }
        .order-cta-btn:hover:not(.disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(13, 148, 136, 0.38);
        }
        .order-cta-btn.disabled {
          background: var(--bg-secondary, #cbd5e1);
          color: var(--text-tertiary);
          cursor: not-allowed;
          box-shadow: none;
        }
        .mini-spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
        .trust-features {
          display: flex;
          flex-direction: column;
          gap: 14px;
          margin-top: 22px;
          padding-top: 18px;
          border-top: 1px dashed var(--border-color);
        }
        .trust-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          font-size: 12px;
          line-height: 1.4;
        }
        .trust-icon {
          color: #0d9488;
          flex-shrink: 0;
          margin-top: 2px;
        }
        .trust-item strong {
          display: block;
          color: var(--text-primary);
          margin-bottom: 2px;
        }
        .trust-item p {
          margin: 0;
          color: var(--text-tertiary);
        }

        /* Mobile Floating Bar Base (Hidden on Desktop) */
        .mobile-checkout-bar {
          display: none;
        }

        /* Responsive Breakpoints & Mobile Redesign */
        @media (max-width: 960px) {
          .order-container {
            padding-bottom: 100px;
          }
          .metal-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 20px;
          }
          .metal-sidebar {
            position: static;
            min-width: 0;
          }
          .specs-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
          }
          .spec-item {
            padding: 14px 12px;
          }
          .spec-val {
            font-size: 14.5px;
          }
          .regions-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 10px;
          }
          .region-card {
            padding: 12px 14px;
            border-radius: 12px;
          }
          .region-city {
            font-size: 14px;
          }
          .region-country {
            font-size: 11px;
          }
          .region-pricing .price-val {
            font-size: 14px;
          }
          .metal-hero {
            padding: 24px 20px;
            border-radius: 16px;
          }
          .hero-title {
            font-size: 22px;
          }

          /* Mobile Floating Checkout Bar */
          .mobile-checkout-bar {
            display: flex;
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            background: var(--bg-card);
            border-top: 1.5px solid var(--border-color);
            padding: 12px 18px;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            z-index: 999;
            box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.12);
            backdrop-filter: blur(12px);
          }
          .mobile-checkout-info {
            display: flex;
            flex-direction: column;
            gap: 2px;
            min-width: 0;
          }
          .mobile-checkout-price {
            display: flex;
            align-items: baseline;
            gap: 4px;
          }
          .mobile-price-val {
            font-size: 18px;
            font-weight: 900;
            color: #0d9488;
            letter-spacing: -0.5px;
          }
          .mobile-price-period {
            font-size: 11px;
            font-weight: 600;
            color: var(--text-tertiary);
          }
          .mobile-oos-tag {
            font-size: 13px;
            font-weight: 700;
            color: var(--tw-red-600);
          }
          .mobile-checkout-meta {
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .mobile-loc-text {
            font-size: 12px;
            font-weight: 600;
            color: var(--text-secondary);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .mobile-cta-btn {
            flex-shrink: 0;
            padding: 11px 18px;
            border-radius: 10px;
            border: none;
            background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%);
            color: #ffffff;
            font-size: 14px;
            font-weight: 700;
            display: flex;
            align-items: center;
            gap: 8px;
            cursor: pointer;
            box-shadow: 0 4px 14px rgba(13, 148, 136, 0.3);
            transition: all 0.15s ease;
          }
          .mobile-cta-btn.disabled {
            background: var(--bg-secondary, #cbd5e1);
            color: var(--text-tertiary);
            box-shadow: none;
            cursor: not-allowed;
          }
        }

        @media (max-width: 640px) {
          .section-head.between {
            flex-direction: column;
            align-items: stretch;
            gap: 12px;
          }
          .filter-tabs {
            width: 100%;
            overflow-x: auto;
            white-space: nowrap;
            align-self: stretch;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
            padding: 4px;
          }
          .filter-tabs::-webkit-scrollbar {
            display: none;
          }
          .filter-btn {
            flex: 1;
            text-align: center;
            padding: 7px 10px;
            font-size: 11.5px;
          }
        }

        @media (max-width: 580px) {
          .card-box {
            padding: 16px 14px;
            border-radius: 14px;
          }
          .specs-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 8px;
          }
          .spec-item {
            padding: 10px 12px;
          }
          .spec-val {
            font-size: 13.5px;
          }
          .spec-label {
            font-size: 10.5px;
          }
          .spec-sub {
            font-size: 10.5px;
          }
          .regions-grid {
            grid-template-columns: 1fr;
            gap: 8px;
          }
          /* One row per location (place left, price/status right): 27 stacked
             two-part cards were ~3200px of scrolling on a phone. */
          .region-card {
            padding: 10px 14px;
            flex-direction: row;
            flex-wrap: wrap;
            align-items: center;
            gap: 6px 12px;
          }
          .region-card-top {
            flex: 1 1 150px;
            min-width: 0;
            margin-bottom: 0;
          }
          .region-card-bottom {
            margin-left: auto;
            padding-top: 0;
            border-top: none;
            flex-direction: column;
            align-items: flex-end;
            gap: 4px;
          }
          .region-city {
            font-size: 13px;
          }
          .region-country {
            font-size: 10.5px;
          }
          .region-pricing .price-val {
            font-size: 13px;
          }
          .region-pricing .price-cycle {
            font-size: 10px;
          }
          .os-options-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 8px;
          }
          .os-pill-btn {
            padding: 10px 12px;
          }
          .os-name {
            font-size: 12.5px;
          }
          .form-label {
            flex-direction: column;
            align-items: flex-start;
            gap: 2px;
          }
          .hero-badges {
            gap: 6px;
          }
          .badge-pill {
            font-size: 10.5px;
            padding: 3px 10px;
          }
        }

        @media (max-width: 380px) {
          .specs-grid {
            grid-template-columns: 1fr;
          }
          .regions-grid {
            grid-template-columns: 1fr;
          }
          .os-options-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
