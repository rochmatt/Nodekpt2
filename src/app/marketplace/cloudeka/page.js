'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Cpu, MemoryStick, HardDrive, ArrowLeft, X, Wallet, ShoppingCart, Loader2, Server } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../components/AuthProvider';
import { useToast } from '../../components/Toast';
import OsSelect from '../../components/OsSelect';
import EscapeToClose from '../../components/EscapeToClose';
import { trackViewContent, trackInitiateCheckout } from '../../lib/adEvents';

const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
const TEAL = 'var(--accent-primary)';
const CITY = 'Jakarta';
const COUNTRY = 'Indonesia';

const modalSelect = {
  width: '100%', padding: '10px 34px 10px 12px', backgroundColor: 'var(--bg-primary)',
  border: '1px solid var(--border-color)', borderRadius: 8, fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
  outline: 'none', cursor: 'pointer', appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`,
  backgroundRepeat: 'no-repeat', backgroundPosition: 'right 11px center', backgroundSize: '15px',
};
const inputStyle = {
  width: '100%', padding: '10px 12px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)',
  borderRadius: 8, fontSize: 14, color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
};

export default function CloudekaPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const t = useTranslations('cloudekaVps');
  const tc = useTranslations('cloudVps');

  const [items, setItems] = useState(null);       // priced flavors
  const [images, setImages] = useState([]);       // OS choices
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [confirmItem, setConfirmItem] = useState(null);
  const [selOs, setSelOs] = useState('');
  const [rootDisk, setRootDisk] = useState(20);
  const [name, setName] = useState('');
  const [buying, setBuying] = useState(false);

  const load = useCallback(async () => {
    const inv = await api.get('/api/cloudeka/inventory');
    setEnabled(!!inv.enabled);
    setItems(inv.enabled ? (inv.items || []) : []);
    try { const im = await api.get('/api/cloudeka/images'); setImages(im.enabled ? (im.images || []) : []); }
    catch { setImages([]); }
  }, []);

  useEffect(() => {
    load().catch(() => { setEnabled(false); setItems([]); }).finally(() => setLoading(false));
  }, [load]);

  function openConfirm(it) {
    // Meta Pixel ViewContent (no-op unless the pixel is on).
    trackViewContent({ id: `deka-${it.productId || it.id}`, name: `Cloud VPS ${it.name || ''}`.trim(), price: it.monthlyIdr, category: 'Cloud VPS' });
    if (!user) { router.push(`/auth/login?next=${encodeURIComponent('/marketplace/cloudeka')}`); return; }
    setSelOs(images[0]?.id || '');
    setRootDisk(20);
    setName('');
    setConfirmItem(it);
  }

  async function doRent() {
    if (!confirmItem) return;
    trackInitiateCheckout({ ids: [`deka-${confirmItem.productId || confirmItem.id}`], value: confirmItem.monthlyIdr });
    setBuying(true);
    try {
      const r = await api.post('/api/cloudeka/order', {
        flavorId: confirmItem.productId,
        imageId: selOs || undefined,
        name: name.trim() || undefined,
        rootDiskGb: Math.max(20, Number(rootDisk) || 20),
      });
      setConfirmItem(null);
      addToast(tc('orderCreated', { order: r.orderNumber || '' }), 'success');
      router.push('/buyer/orders');
    } catch (e) {
      addToast(e.message || tc('orderFailed'), 'error');
    } finally { setBuying(false); }
  }

  const list = items || [];

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto' }}>
      <Link href="/marketplace" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-tertiary)', fontSize: 13, fontWeight: 600, textDecoration: 'none', marginBottom: 14 }}>
        <ArrowLeft size={15} /> {tc('backToMarketplace')}
      </Link>
      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            <img src="https://flagcdn.com/w40/id.png" alt={COUNTRY} width={26} height={20} style={{ borderRadius: 3, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(15,23,42,0.08)' }} loading="lazy" />
            {t('pageTitle', { city: CITY })}
          </h1>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 14, margin: '6px 0 0' }}>
            {t('pageSubtitle', { country: COUNTRY })}
          </p>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-tertiary)' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', boxShadow: '0 0 0 3px rgba(34,197,94,.2)' }} />
          {list.length ? tc('planCount', { n: list.length }) : tc('live')}
        </span>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : !enabled ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{tc('serviceUnavailable')}</div>
      ) : list.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-tertiary)' }}>{tc('noPlans')}</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {list.map((p) => (
            <div key={p.productId} style={{ border: '1px solid var(--border-color)', borderRadius: 12, padding: 16, background: 'var(--bg-card)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ fontWeight: 800, color: 'var(--text-primary)', fontSize: 16 }}>{p.name}</div>
                {p.typeName ? (
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.5, padding: '2px 7px', borderRadius: 999, color: 'var(--tw-indigo-700)', background: 'var(--tw-indigo-100)', border: '1px solid var(--tw-indigo-200)', flexShrink: 0 }}>
                    {p.typeName}
                  </span>
                ) : null}
              </div>
              <div style={{ display: 'grid', gap: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><Cpu size={14} color={TEAL} /> {p.vcpu} vCPU</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><MemoryStick size={14} color={TEAL} /> {p.ramGb} GB RAM</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}><HardDrive size={14} color={TEAL} /> {p.diskText || t('diskFrom', { gb: 20 })}</span>
              </div>

              <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--bg-secondary)' }}>
                <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {rupiah(p.monthlyIdr)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {tc('perMonth')}</span>
                </div>
                <button className="btn btn-primary" style={{ width: '100%', marginTop: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}
                  onClick={() => openConfirm(p)}>
                  <ShoppingCart size={15} /> {tc('btnOrder')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order confirmation modal */}
      {confirmItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(3px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <EscapeToClose onClose={() => { if (!buying) setConfirmItem(null); }} />
          <div onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--bg-card)', borderRadius: 16, width: '100%', maxWidth: 400, boxShadow: '0 20px 60px rgba(15,23,42,0.25)', overflow: 'hidden' }}>
            <div style={{ padding: '20px 22px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: TEAL, textTransform: 'uppercase', letterSpacing: 0.4 }}>{tc('confirmEyebrow')}</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>{confirmItem.name} · {CITY}</div>
              </div>
              <button onClick={() => !buying && setConfirmItem(null)} aria-label={tc('closeLabel')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 2 }}><X size={18} /></button>
            </div>

            <div style={{ padding: '14px 22px', display: 'grid', gap: 7, fontSize: 13, color: 'var(--text-secondary)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Cpu size={14} color={TEAL} /> {confirmItem.vcpu} vCPU{confirmItem.typeName ? ` · ${confirmItem.typeName}` : ''}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><MemoryStick size={14} color={TEAL} /> {confirmItem.ramGb} GB RAM</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Server size={14} color={TEAL} /> {CITY}, {COUNTRY}</span>
            </div>

            <div style={{ margin: '0 22px', padding: '12px 14px', background: 'var(--tw-indigo-50)', border: '1px solid var(--tw-indigo-100)', borderRadius: 10 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)' }}>
                {rupiah(confirmItem.monthlyIdr)}<span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-tertiary)' }}> {tc('perMonth')}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--tint-accent-fg)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Wallet size={13} /> {t('monthlyNote')}
              </div>
            </div>

            <div style={{ padding: '14px 22px 2px', display: 'grid', gap: 11 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{tc('osLabel')}</label>
                <OsSelect
                  value={selOs}
                  onChange={setSelOs}
                  disabled={buying}
                  zIndex={1100}
                  placeholder="—"
                  ariaLabel="Sistem Operasi"
                  options={images.map((o) => ({ value: o.id, label: `${o.name}${o.version ? ` ${o.version}` : ''}`, os: o.name, windows: /win/i.test(o.name || '') }))}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('rootDiskLabel')} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>· {t('rootDiskHint')}</span></label>
                <input type="number" min={20} step={10} value={rootDisk} onChange={(e) => setRootDisk(e.target.value)} disabled={buying} style={inputStyle} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('nameLabel')} <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>{t('nameOptional')}</span></label>
                <input value={name} onChange={(e) => setName(e.target.value)} disabled={buying} placeholder={t('namePlaceholder')} maxLength={60} style={inputStyle} />
              </div>
            </div>

            <div style={{ padding: '12px 22px 0', fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, textAlign: 'center' }}>
              {tc('agreeText')}{' '}
              <a href="/p/terms" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', fontWeight: 600, textDecoration: 'underline' }}>
                {tc('agreeTerms')}
              </a>.
            </div>

            <div style={{ display: 'flex', gap: 10, padding: '12px 22px 20px' }}>
              <button onClick={() => !buying && setConfirmItem(null)} disabled={buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-secondary)', fontSize: 14, fontWeight: 600, cursor: buying ? 'not-allowed' : 'pointer' }}>
                {tc('btnCancel')}
              </button>
              <button onClick={doRent} disabled={buying}
                style={{ flex: 1, padding: '11px', borderRadius: 10, border: 'none', background: TEAL, color: 'var(--text-inverse)', fontSize: 14, fontWeight: 700, cursor: buying ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, boxShadow: '0 1px 3px rgba(13,148,136,0.3)' }}>
                {buying ? <><Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> {tc('btnProcessing')}</> : <><ShoppingCart size={15} /> {tc('btnOrderNow')}</>}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
