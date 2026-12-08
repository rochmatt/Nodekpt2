'use client';

/**
 * ChatAttachmentBubble — render one attachment inside a chat message.
 *
 * Used in every chat surface (AskSeller modal, buyer messages page, seller
 * messages page). Reads the stored snapshot directly so it works even if
 * the underlying product / order is deleted later.
 *
 * Layouts:
 *   product → small horizontal card with thumbnail + name + price + link.
 *   order   → similar card with order number + status badge + amount.
 *   image   → thumbnail; click opens an in-place LIGHTBOX (portal overlay,
 *             Escape / backdrop / X to close) — never a new tab.
 *   video   → inline <video> with controls.
 */

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ExternalLink, Package as PackageIcon, ShoppingBag, X, Download } from 'lucide-react';
import { useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (u ? (u.startsWith('http') ? u : `${API_BASE}${u}`) : null);

// Order-status pill labels live in i18n ns `chat` as st_<STATUS>.
const KNOWN_STATUS = ['PENDING_PAYMENT', 'PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED'];
const statusLabel = (t, s) => (KNOWN_STATUS.includes(s) ? t(`st_${s}`) : s);

function formatPrice(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
}

function statusColor(s) {
  const ok = ['ACTIVE', 'PAID'];
  const warn = ['PENDING_PAYMENT', 'SELLER_REVIEW', 'PROVISIONING', 'SUSPENDED'];
  const bad = ['CANCELLED', 'EXPIRED'];
  if (ok.includes(s))   return { background: 'var(--tw-green-100)', color: 'var(--tw-green-800)' };
  if (warn.includes(s)) return { background: 'var(--tw-amber-100)', color: 'var(--tw-amber-800)' };
  if (bad.includes(s))  return { background: 'var(--tw-red-100)', color: 'var(--tw-red-800)' };
  return { background: 'var(--bg-tertiary)', color: 'var(--tw-slate-600)' };
}

/**
 * `viewerRole` controls the order deep link target:
 *   BUYER  → /buyer/orders/<id>
 *   ADMIN  → /admin/orders/<id> (per-order detail; accepts orderNumber or uuid) — keeps the
 *            admin in the admin shell instead of dropping them into the seller context
 *   SELLER → /seller/orders (seller doesn't have per-id route; goes to list)
 */
export default function ChatAttachmentBubble({ attachment, viewerRole = 'BUYER', mine }) {
  if (!attachment || !attachment.type) return null;

  if (attachment.type === 'product')  return <ProductCard att={attachment} mine={mine} />;
  if (attachment.type === 'order')    return <OrderCard   att={attachment} viewerRole={viewerRole} mine={mine} />;
  if (attachment.type === 'image')    return <ImageBubble att={attachment} />;
  if (attachment.type === 'video')    return <VideoBubble att={attachment} />;
  return null;
}

function ProductCard({ att, mine }) {
  const t = useTranslations('chat');
  const s = att.snapshot || {};
  const href = s.slug ? `/marketplace/${s.slug}` : `/marketplace/${att.packageId}`;
  return (
    <Link href={href} style={cardLink(mine)}>
      <Thumb url={s.image} fallback={PackageIcon} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted-strong)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {t('product')}
        </div>
        <div style={titleStyle(mine)}>{s.name || t('product')}</div>
        {s.priceMonthly != null && (
          <div style={metaStyle(mine)}>{t('perMonth', { price: formatPrice(s.priceMonthly) })}</div>
        )}
      </div>
      <ExternalLink size={13} strokeWidth={2.2} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
    </Link>
  );
}

function OrderCard({ att, viewerRole, mine }) {
  const t = useTranslations('chat');
  const s = att.snapshot || {};
  const orderRef = s.orderNumber || att.orderId;
  const href = viewerRole === 'ADMIN' ? `/admin/orders/${orderRef}`
    : viewerRole === 'SELLER' ? `/seller/orders/${orderRef}`
    : `/buyer/orders/${orderRef}`;
  return (
    <Link href={href} style={cardLink(mine)}>
      <Thumb url={s.image} fallback={ShoppingBag} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted-strong)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
          {t('order')}
        </div>
        <div style={titleStyle(mine)}>{s.orderNumber}</div>
        <div style={metaStyle(mine)}>
          {s.packageName ? `${s.packageName} · ` : ''}{formatPrice(s.amount)}
        </div>
        <span style={{
          display: 'inline-block', marginTop: 4, fontSize: 10, fontWeight: 700,
          padding: '1px 7px', borderRadius: 999, ...statusColor(s.status),
        }}>{statusLabel(t, s.status)}</span>
      </div>
      <ExternalLink size={13} strokeWidth={2.2} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
    </Link>
  );
}

function ImageBubble({ att }) {
  const t = useTranslations('chat');
  const url = absUrl(att.url);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={att.filename || t('viewImage')}
        style={{ display: 'block', padding: 0, border: 'none', background: 'none', cursor: 'zoom-in' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={att.filename || ''}
          style={{ maxWidth: 'min(240px, 100%)', maxHeight: 240, width: 'auto', borderRadius: 9, display: 'block', objectFit: 'cover' }} />
      </button>
      {open && <ImageLightbox url={url} filename={att.filename} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Full-screen image viewer, portaled to <body> so it escapes the chat panel's
 * overflow/z-index (the AskSeller modal is itself a fixed overlay). Closes on
 * backdrop click, the X button, or Escape; body scroll is locked while open.
 * The small download button is the only path to the raw URL — clicking the
 * image itself never leaves the page.
 */
const lightboxBtn = {
  width: 38, height: 38, borderRadius: '50%', border: 'none', cursor: 'pointer',
  background: 'rgba(255,255,255,0.14)', color: 'var(--text-inverse)',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  backdropFilter: 'blur(2px)', textDecoration: 'none',
};

function ImageLightbox({ url, filename, onClose }) {
  const t = useTranslations('chat');
  const tc = useTranslations('common');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div onClick={onClose} role="dialog" aria-modal="true"
      style={{
        position: 'fixed', inset: 0, zIndex: 2000,
        background: 'rgba(15,23,42,0.88)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        animation: 'nkptLbFade .15s ease',
      }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={filename || ''} onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '92vw', maxHeight: '86vh', objectFit: 'contain',
          borderRadius: 12, boxShadow: '0 24px 80px rgba(0,0,0,0.5)', cursor: 'default',
          animation: 'nkptLbZoom .18s ease',
        }} />
      <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', top: 14, right: 14, display: 'flex', gap: 8 }}>
        <a href={url} download={filename || true} target="_blank" rel="noreferrer" title={t('downloadImage')} aria-label={t('downloadImage')} style={lightboxBtn}>
          <Download size={17} />
        </a>
        <button type="button" onClick={onClose} aria-label={tc('close')} style={lightboxBtn}>
          <X size={18} />
        </button>
      </div>
      {filename && (
        <div style={{
          position: 'fixed', bottom: 14, left: '50%', transform: 'translateX(-50%)',
          color: 'rgba(255,255,255,0.75)', fontSize: 12, maxWidth: '80vw',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', pointerEvents: 'none',
        }}>{filename}</div>
      )}
      <style>{`
        @keyframes nkptLbFade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes nkptLbZoom { from { transform: scale(.96); opacity: .6 } to { transform: scale(1); opacity: 1 } }
      `}</style>
    </div>,
    document.body,
  );
}

function VideoBubble({ att }) {
  const t = useTranslations('chat');
  const url = absUrl(att.url);
  return (
    <video src={url} controls preload="metadata"
      style={{ maxWidth: 'min(280px, 100%)', maxHeight: 280, width: 'auto', borderRadius: 9, display: 'block', background: '#000' }}>
      {t('noVideo')}
    </video>
  );
}

function Thumb({ url, fallback: Fallback }) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={absUrl(url)} alt=""
        style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid var(--border-color)' }} />
    );
  }
  return (
    <div style={{
      width: 40, height: 40, borderRadius: 6, background: 'var(--border-color)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    }}>
      <Fallback size={19} strokeWidth={2} color="#475569" />
    </div>
  );
}

// ── shared styles ──────────────────────────────────────────────────────────

// The attachment card is rendered as a SIBLING of the message bubble (below it),
// always on the light message-list background — never inside the green bubble.
// So it's ALWAYS a white card with dark text, regardless of `mine`; the old
// mine=true white-on-white styling made sent cards invisible.
function cardLink() {
  return {
    display: 'flex', gap: 10, alignItems: 'center',
    padding: 8, borderRadius: 9,
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
    textDecoration: 'none',
    maxWidth: 280,
  };
}
function titleStyle() {
  return {
    fontSize: 13, fontWeight: 600,
    color: 'var(--text-primary)',
    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
  };
}
function metaStyle() {
  return { fontSize: 11.5, color: 'var(--text-muted-strong)', fontWeight: 500, marginTop: 2 };
}
