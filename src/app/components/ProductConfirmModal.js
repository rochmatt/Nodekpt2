'use client';

/**
 * ProductConfirmModal — shown when a visitor taps a product card on the
 * landing marketplace section. Acts as a soft "are you sure?" gate before
 * the actual purchase flow: anonymous visitors get bounced to /auth/login
 * (with a return URL so they land back on the product after signup), while
 * logged-in users continue to the existing product/order page.
 *
 *   - kind: 'vps' | 'proxy' | 'bare'
 *   - product: normalized card data (name, vcpu, ramMb, diskGb, priceMonthly,
 *     location, proxyIps for proxy)
 *   - destUrl: where to navigate after "Order Now" (the product detail page
 *     or the bare-metal catalog)
 *   - isAuthed: caller passes auth state from useSoftAuth
 *   - onClose: closes the modal
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { X, Cpu, MemoryStick, HardDrive, MapPin, Globe2, Cloud, ShoppingCart, LogIn } from 'lucide-react';

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);
}

function formatRAM(mb) {
  if (!mb) return '—';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`;
}

const KIND_META = {
  vps:   { label: 'VPS Server',     Icon: Cloud,    color: 'var(--tw-blue-600)', cta: 'Order VPS' },
  proxy: { label: 'Residential Proxy', Icon: Globe2, color: 'var(--tw-blue-600)', cta: 'Order Proxy' },
  bare:  { label: 'Bare Metal',     Icon: HardDrive, color: 'var(--tw-blue-600)', cta: 'Order Server' },
};

export default function ProductConfirmModal({ product, kind = 'vps', destUrl, isAuthed, onClose }) {
  const t = useTranslations('productConfirm');
  const tc = useTranslations('common');
  const router = useRouter();
  const meta = KIND_META[kind] || KIND_META.vps;
  const { Icon } = meta;

  // For variant packages (multi-plan), surface the TOP spec — what's the most
  // this product can do — instead of the cheapest "starting from" row. Keeps
  // the modal aligned with the card it was opened from.
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const hasVariants = variants.length > 0;
  const topSpec = hasVariants
    ? variants.reduce(
        (best, v) => ({
          vcpu: Math.max(best.vcpu, v.vcpu || 0),
          ramMb: Math.max(best.ramMb, v.ramMb || 0),
          diskGb: Math.max(best.diskGb, v.diskGb || 0),
        }),
        { vcpu: 0, ramMb: 0, diskGb: 0 },
      )
    : { vcpu: product?.vcpu || 0, ramMb: product?.ramMb || 0, diskGb: product?.diskGb || 0 };

  // Esc to close + lock body scroll while open.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  function onOrder() {
    onClose();
    if (isAuthed) {
      router.push(destUrl);
    } else {
      router.push(`/auth/login?next=${encodeURIComponent(destUrl)}`);
    }
  }

  if (!product) return null;

  return (
    <div onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 400,
        background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        padding: 16, animation: 'pcmFade 0.18s ease-out',
      }}>
      <div onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={t('confirmAria', { name: product.name })}
        className="pcmCard"
        style={{
          width: '100%', maxWidth: 440,
          background: 'var(--bg-card)', borderRadius: 18, overflow: 'hidden',
          boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)',
          animation: 'pcmSlide 0.28s cubic-bezier(0.2,0.9,0.3,1.1)',
        }}>
        {/* Header with kind icon + name + close */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: `linear-gradient(135deg, ${meta.color} 0%, #1d4ed8 100%)`,
            color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 6px 16px -4px rgba(37,99,235,0.35)',
          }}>
            <Icon size={22} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>{meta.label}</div>
            <h3 style={{ margin: '4px 0 0', fontSize: 18, fontWeight: 800, color: 'var(--tw-slate-900)', lineHeight: 1.25 }}>{product.name}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label={tc('close')}
            style={{ border: 'none', background: 'var(--tw-slate-100)', color: 'var(--tw-slate-600)', cursor: 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Specs list */}
        <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {kind === 'proxy' ? (
            <>
              <SpecRow Icon={Globe2}  label="IP" value={`${product.proxyIps || '—'} ${product.proxyType || 'Residential'}`} />
              <SpecRow Icon={MapPin}  label={t('region')} value={product.location || 'Global'} />
            </>
          ) : kind === 'bare' ? (
            // Bare metal = real dedicated CPU + real drive type (SSD/HDD/NVMe),
            // never the VPS-flavoured "vCPU · … NVMe".
            <>
              <SpecRow Icon={Cpu}         label="CPU"     value={`${product.vcpu || '—'} core${product.cpuThreads ? ` / ${product.cpuThreads} thread` : ''}`} />
              <SpecRow Icon={MemoryStick} label="RAM"     value={formatRAM(product.ramMb)} />
              <SpecRow Icon={HardDrive}   label="Storage" value={`${product.diskGb || 0} GB ${product.driveType || 'SSD'}`} />
              <SpecRow Icon={MapPin}      label={t('location')} value={product.location || 'Germany'} />
            </>
          ) : (
            <>
              <SpecRow Icon={Cpu}         label="vCPU"    value={`${topSpec.vcpu} core`} />
              <SpecRow Icon={MemoryStick} label="RAM"     value={formatRAM(topSpec.ramMb)} />
              <SpecRow Icon={HardDrive}   label="Storage" value={`${topSpec.diskGb} GB NVMe`} />
              <SpecRow Icon={MapPin}      label={t('location')} value={product.location || 'Global'} />
            </>
          )}
        </ul>

        {/* Price strip — soft blue tint. Bare metal is billed hourly (the monthly
            figure is just a usage cap), so lead with /jam + show the cap; VPS &
            proxy keep the monthly headline. */}
        <div style={{ margin: '16px 18px 0', padding: '14px 16px', background: 'rgba(37,99,235,0.06)', border: '1px solid rgba(37,99,235,0.15)', borderRadius: 12 }}>
          {kind === 'bare' ? (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--tw-slate-900)', letterSpacing: '-0.02em' }}>
                {formatPrice(Number(product.hourlyIdr) || 0)}
              </span>
              <span style={{ fontSize: 13, color: '#64748b' }}>{t('perHour')}</span>
              {Number(product.priceMonthly) > 0 && (
                <span style={{ fontSize: 12.5, color: '#94a3b8', marginLeft: 'auto' }}>
                  {t('maxPerMonth', { price: formatPrice(Number(product.priceMonthly)) })}
                </span>
              )}
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
              {hasVariants && (
                <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b' }}>{t('from')}</span>
              )}
              <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--tw-slate-900)', letterSpacing: '-0.02em' }}>
                {formatPrice(Number(product.priceMonthly) || 0)}
              </span>
              <span style={{ fontSize: 13, color: '#64748b' }}>{t('perMonth')}</span>
            </div>
          )}
          {!isAuthed && (
            <p style={{ margin: '6px 0 0', fontSize: 12.5, color: 'var(--tw-blue-800)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <LogIn size={13} strokeWidth={2.2} style={{ flexShrink: 0 }} /> {t('loginFirst')}
            </p>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 8, padding: 18 }}>
          <button type="button" onClick={onClose}
            style={{
              padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-color)',
              background: 'var(--bg-card)', color: 'var(--tw-slate-600)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
            }}>
            {tc('cancel')}
          </button>
          <button type="button" onClick={onOrder}
            style={{
              padding: '12px 16px', borderRadius: 10, border: 'none',
              background: `linear-gradient(135deg, ${meta.color}, #1d4ed8)`,
              color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              boxShadow: '0 8px 20px -6px rgba(37,99,235,0.45)',
            }}>
            {isAuthed ? <ShoppingCart size={15} /> : <LogIn size={15} />}
            {isAuthed ? meta.cta : t('loginOrder')}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes pcmFade  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes pcmSlide { from { transform: translateY(24px) scale(0.97); opacity: 0; } to { transform: translateY(0) scale(1); opacity: 1; } }
        @media (min-width: 640px) {
          /* Center the dialog vertically on desktop instead of bottom-sheet. */
          .pcmCard { align-self: center; }
        }
      `}</style>
    </div>
  );
}

function SpecRow({ Icon, label, value }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
      <Icon size={16} strokeWidth={2} color="#2563eb" style={{ flexShrink: 0 }} />
      <span style={{ color: '#64748b', minWidth: 72 }}>{label}</span>
      <span style={{ color: 'var(--tw-slate-900)', fontWeight: 600 }}>{value}</span>
    </li>
  );
}
