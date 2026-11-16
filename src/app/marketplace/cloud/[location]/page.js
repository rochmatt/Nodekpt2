'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { Cloud, Cpu, MemoryStick, HardDrive, Network, ArrowLeft, X, Wallet, ShoppingCart, Loader2, Zap, Power, RefreshCw, KeyRound, ShieldCheck, Monitor } from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuth } from '../../../components/AuthProvider';
import { useToast } from '../../../components/Toast';
import OsSelect from '../../../components/OsSelect';
import EscapeToClose from '../../../components/EscapeToClose';
import { trackViewContent, trackInitiateCheckout } from '../../../lib/adEvents';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';

function countryName(code, locale) {
  try { return new Intl.DisplayNames([locale], { type: 'region' }).of(String(code || '').toUpperCase()) || code; }
  catch { return code; }
}

function Flag({ code, w = 22 }) {
  if (!code) return <Cloud size={16} color={TEAL} />;
  return (
    <img src={`https://flagcdn.com/w40/${String(code).toLowerCase()}.png`} alt={code} width={w} height={Math.round(w * 0.75)}
      style={{ borderRadius: 3, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(15,23,42,0.08)', flexShrink: 0 }} loading="lazy" />
  );
}

const modalSelect = {
  width: '100%', padding: '10px 34px 10px 12px', backgroundColor: 'var(--bg-primary)',
  border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
  outline: 'none', cursor: 'pointer', appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 11px center', backgroundSize: '15px',
};

export default function CloudRegionPage() {
  const { location } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const t = useTranslations('cloudVps');
  const locale = useLocale();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmItem, setConfirmItem] = useState(null);
  const [selOs, setSelOs] = useState('');
  const [hostname, setHostname] = useState('');
  const [buying, setBuying] = useState(false);

  const load = useCallback(() => api.get(`/api/cloud/plans?location=${encodeURIComponent(String(location || ''))}`).then(setData), [location]);

  useEffect(() => {
    load().catch(() => setData({ enabled: false, plans: [] })).finally(() => setLoading(false));
  }, [load]);

  function openConfirm(plan) {
    // Meta Pixel ViewContent (no-op unless the pixel is on) — the popup is this plan's product view.
    trackViewContent({ id: `cloud-${plan.serverType}`, name: `Cloud VPS ${plan.name || plan.serverType}`, price: plan.monthlyIdr, category: 'Cloud VPS' });
    if (!user) { router.push(`/auth/login?next=${encodeURIComponent(`/marketplace/cloud/${location}`)}`); return; }
    setSelOs(data?.defaultImage || data?.images?.[0]?.id || '');
    setHostname('');
    setConfirmItem(plan);
  }

  async function doRent() {
    if (!confirmItem) return;
    trackInitiateCheckout({ ids: [`cloud-${confirmItem.serverType}`] });
    setBuying(true);
    try {
      const r = await api.post('/api/cloud/order', {
        serverType: confirmItem.serverType,
        location: confirmItem.location,
        image: selOs || undefined,
        hostname: hostname.trim() || undefined,
      });
      setConfirmItem(null);
      addToast(t('orderCreated', { order: r.orderNumber || '' }), 'success');
      router.push('/buyer/cloud');
    } catch (e) {
      addToast(e.message || t('orderFailed'), 'error');
    } finally { setBuying(false); }
  }

  const plans = data?.plans || [];
  // ARM (cax) ordering is currently paused platform-side → mark those plans as
  // "not available" and disable their order button (backend would 409 anyway).
  const armPaused = data?.armEnabled === false;
  const country = data?.country || null;
  const city = data?.city || String(location || '').toUpperCase();
  // Windows (dd-convert) stages a large image into RAM → only offered on plans with
  // enough RAM. Hide it in the OS picker for the selected plan when below the floor.
  const winMinRam = Number(data?.windowsMinRamGb || 8);
  const osOptions = (data?.images || []).filter((o) => o.type !== 'windows' || (confirmItem && Number(confirmItem.ramGb) >= winMinRam));
  // One-time Windows fee applies only when a Windows image is picked (gated feature).
  const selImage = osOptions.find((o) => o.id === selOs) || null;
  const winFee = selImage?.type === 'windows' ? Number(data?.windowsInstallFee || 0) : 0;

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto' }}>
      <Link href="/marketplace" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-tertiary)', fontSize: 13, fontWeight: 600, textDecoration: 'none', marginBottom: 14 }}>
        <ArrowLeft size={15} /> {t('backToMarketplace')}
      </Link>
      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            <Flag code={country} w={26} /> {t('pageTitle', { city })}
          </h1>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 14, margin: '6px 0 0' }}>
            {t('pageSubtitle', { country: countryName(country, locale) || '' })}
          </p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-tertiary)' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 3px rgba(34,197,94,.2)' }} />
          {plans.length ? t('planCount', { n: plans.length }) : t('live')}
        </span>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : !data?.enabled ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{t('serviceUnavailable')}</div>
      ) : plans.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{t('noPlans')}</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {plans.map((p) => (
            <div key={p.serverType} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: 10, opacity: (p.architecture === 'arm' && armPaused) ? 0.72 : 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: 16, minWidth: 0, overflowWrap: 'anywhere' }}>{p.name}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 5 }}>
                  {p.architecture === 'arm' ? (
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999, color: 'var(--tw-violet-700)', background: 'var(--tw-violet-100)', border: '1px solid var(--tw-violet-200)' }}>ARM</span>
                  ) : (
                    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999, color: 'var(--tw-slate-600)', background: 'var(--tw-slate-100)', border: '1px solid var(--border-color)' }}>x86</span>
                  )}
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999,
                    color: p.cpuType === 'dedicated' ? 'var(--tw-orange-800)' : 'var(--tw-sky-700)',
                    background: p.cpuType === 'dedicated' ? 'var(--tw-orange-100)' : 'var(--tw-sky-100)',
                    border: `1px solid ${p.cpuType === 'dedicated' ? 'var(--tw-orange-200)' : 'var(--tw-sky-200)'}` }}>
                    {p.cpuType === 'dedicated' ? t('dedicatedVcpu') : t('sharedVcpu')}
                  </span>
                </div>
              </div>
              <div style={{ display: 'grid', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Cpu size={14} color={TEAL} /> {p.cores} vCPU</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><MemoryStick size={14} color={TEAL} /> {p.ramGb} GB RAM</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><HardDrive size={14} color={TEAL} /> {p.diskGb} GB NVMe</span>
                {p.trafficTb ? <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Network size={14} color={TEAL} /> {p.trafficTb >= 1 ? t('traffic', { n: p.trafficTb }) : t('trafficGb', { n: Math.round(p.trafficTb * 1024) })}</span> : null}
              </div>

              {/* Control features every buyer gets from the panel — real actions
                  backed by /power, /rebuild, /reset-password + inherent root/IP. */}
              <div style={{ border: '1px solid var(--border-color)', background: 'var(--bg-primary)', borderRadius: 10, padding: '10px 12px' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>{t('featuresTitle')}</div>
                <div style={{ display: 'grid', gap: 7, fontSize: 12, color: 'var(--text-secondary)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Power size={13} color={TEAL} /> {t('featPower')}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><RefreshCw size={13} color={TEAL} /> {t('featReinstall')}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><KeyRound size={13} color={TEAL} /> {t('featResetPw')}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><ShieldCheck size={13} color={TEAL} /> {t('featRootIp')}</span>
                </div>
              </div>

              <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--bg-secondary)' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {rupiah(p.hourlyIdr)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perHour')}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>≈ {rupiah(p.monthlyIdr)} {t('perMonth')}</div>
                {p.architecture === 'arm' && armPaused ? (
                  <div style={{ width: '100%', marginTop: 10, textAlign: 'center', fontSize: 12.5, fontWeight: 600, color: 'var(--tw-amber-800)', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 8, padding: '9px 12px' }}>
                    {t('armPaused')}
                  </div>
                ) : (
                  <button className="btn btn-primary" style={{ width: '100%', marginTop: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                    onClick={() => openConfirm(p)}>
                    <ShoppingCart size={15} /> {t('btnOrder')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order confirmation modal */}
      {confirmItem && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(3px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
        >
          <EscapeToClose onClose={() => { if (!buying) setConfirmItem(null); }} />
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--bg-card)', borderRadius: 16, width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(15,23,42,0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '20px 22px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: TEAL, textTransform: 'uppercase', letterSpacing: 0.4 }}>{t('confirmEyebrow')}</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{confirmItem.name} · {city}</div>
              </div>
              <button onClick={() => !buying && setConfirmItem(null)} aria-label={t('closeLabel')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2 }}><X size={18} /></button>
            </div>

            <div style={{ padding: '14px 22px', display: 'grid', gap: 7, fontSize: 13, color: 'var(--text-secondary)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Cpu size={14} color={TEAL} /> {confirmItem.cores} vCPU ({confirmItem.cpuType === 'dedicated' ? t('dedicatedVcpu') : t('sharedVcpu')}{confirmItem.architecture === 'arm' ? ' · ARM' : ''})</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MemoryStick size={14} color={TEAL} /> {confirmItem.ramGb} GB RAM</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><HardDrive size={14} color={TEAL} /> {confirmItem.diskGb} GB NVMe</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Flag code={country} w={18} /> {(() => { const cn = countryName(country, locale); return city && city !== cn ? `${city}, ${cn}` : cn; })()}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Zap size={14} color={TEAL} /> {selImage?.type === 'windows' ? t('instantNoteWindows') : t('instantNote')}</span>
            </div>

            <div style={{ margin: '0 22px', padding: '12px 14px', background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-bd)', borderRadius: 10 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                {rupiah(confirmItem.hourlyIdr)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {t('perHour')}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{t('maxPerMonth', { price: rupiah(confirmItem.monthlyIdr) })}</div>
              <div style={{ fontSize: 12, color: 'var(--tint-accent-fg)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Wallet size={13} /> {t('billNote', { hours: data?.minDepositHours || 24 })}
              </div>
              {winFee > 0 && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, paddingTop: 6, borderTop: '1px dashed var(--tint-accent-bd)' }}>
                  <Monitor size={13} color={TEAL} /> {t('windowsFeeNote', { price: rupiah(winFee) })}
                </div>
              )}
            </div>

            <div style={{ padding: '14px 22px 2px', display: 'grid', gap: 11 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('osLabel')}</label>
                <OsSelect
                  value={selOs}
                  onChange={setSelOs}
                  disabled={buying}
                  zIndex={1100}
                  ariaLabel="Sistem Operasi"
                  options={osOptions.map((o) => ({ value: o.id, label: o.label, os: o.label, windows: o.type === 'windows' }))}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('hostnameLabel')} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>{t('hostnameOptional')}</span></label>
                <input value={hostname} onChange={(e) => setHostname(e.target.value)} disabled={buying} placeholder={t('hostnamePlaceholder')} maxLength={63}
                  style={{ width: '100%', padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>

            <div style={{ padding: '12px 22px 0', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, textAlign: 'center' }}>
              {t('agreeText')}{' '}
              <a href="/p/terms-dedicated-hourly" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                {t('agreeTerms')}
              </a>.
            </div>

            <div style={{ display: 'flex', gap: 10, padding: '12px 22px 20px' }}>
              <button onClick={() => !buying && setConfirmItem(null)} disabled={buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 600, cursor: buying ? 'not-allowed' : 'pointer' }}>
                {t('btnCancel')}
              </button>
              <button onClick={doRent} disabled={buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: 'none', background: TEAL, color: 'var(--text-inverse)', fontSize: 14, fontWeight: 700, cursor: buying ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxShadow: '0 1px 3px rgba(13,148,136,0.3)' }}>
                {buying ? <><Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> {t('btnProcessing')}</> : <><ShoppingCart size={15} /> {t('btnOrderNow')}</>}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
