'use client';

/**
 * Shared pieces for the Seller Promotion Center pages (light dashboard theme, i18n "sellerPromo").
 */
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Tag, Zap, Gift, Ticket, Share2, X } from 'lucide-react';
import EscapeToClose from '../../../components/EscapeToClose';

export const rupiah = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;

export const TOOLS = [
  { key: 'discount', href: '/seller/promotions/discount', kind: 'DISCOUNT', Icon: Tag, color: '#dc2626', bg: '#fef2f2' },
  { key: 'flash', href: '/seller/promotions/flash-sale', kind: 'FLASH_SALE', Icon: Zap, color: '#db2777', bg: '#fdf2f8' },
  { key: 'bonus', href: '/seller/promotions/bonus', kind: 'BONUS_PERIOD', Icon: Gift, color: '#0f766e', bg: '#f0fdfa' },
  { key: 'vouchers', href: '/seller/promotions/vouchers', Icon: Ticket, color: '#7c3aed', bg: '#f5f3ff' },
  { key: 'affiliate', href: '/seller/promotions/affiliate', Icon: Share2, color: '#0369a1', bg: '#f0f9ff' },
];

/** "13 Okt 2026, 14:00" in the viewer's locale and time zone. */
export function fmtDateTime(d, locale) {
  if (!d) return '—';
  return new Date(d).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Date → value for <input type="datetime-local"> in local time. */
export function toLocalInput(d) {
  if (!d) return '';
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

/** <input type="datetime-local"> value (local time) → ISO string, or null. */
export function fromLocalInput(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const STATUS_STYLE = {
  ACTIVE: { bg: '#dcfce7', fg: '#166534' },
  SCHEDULED: { bg: '#dbeafe', fg: '#1e40af' },
  ENDED: { bg: '#f1f5f9', fg: '#475569' },
  OFF: { bg: '#f1f5f9', fg: '#475569' },
  USED_UP: { bg: '#fef3c7', fg: '#92400e' },
  DISABLED_BY_ADMIN: { bg: '#fee2e2', fg: '#991b1b' },
  AWAITING_PAYMENT: { bg: '#f1f5f9', fg: '#475569' },
  HELD: { bg: '#fef3c7', fg: '#92400e' },
  PAID: { bg: '#dcfce7', fg: '#166534' },
  VOID: { bg: '#fee2e2', fg: '#991b1b' },
};

export function StatusChip({ status, label }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.ENDED;
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', fontSize: 11, fontWeight: 700, borderRadius: 999, background: s.bg, color: s.fg, whiteSpace: 'nowrap' }}>
      {label}
    </span>
  );
}

/** Page header with a back link to the hub. */
export function ToolHeader({ title, subtitle, action }) {
  const t = useTranslations('sellerPromo');
  return (
    <div style={{ marginBottom: 16 }}>
      <Link href="/seller/promotions" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#0d9488', fontWeight: 600, textDecoration: 'none', marginBottom: 10 }}>
        <ArrowLeft size={14} /> {t('backToHub')}
      </Link>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0f172a' }}>{title}</h1>
          {subtitle && <p style={{ margin: '6px 0 0', fontSize: 13, color: '#64748b', maxWidth: 760, lineHeight: 1.55 }}>{subtitle}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}

/** A platform switch the admin turned off → this tool is paused. */
export function PausedNotice({ text }) {
  return (
    <div style={{ padding: '10px 14px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: 13, marginBottom: 14 }}>
      {text}
    </div>
  );
}

/** Modal shell for forms: never closes on a backdrop click (house rule), Esc / X / Cancel only. */
export function FormModal({ title, onClose, children, width = 760 }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', zIndex: 1000, overflowY: 'auto', padding: '32px 12px' }}>
      <EscapeToClose onClose={onClose} />
      <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: width, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0f172a' }}>{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569' }}><X size={18} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

/** Small confirm dialog (optionally with a text input), built into the page. */
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, danger = false, busy = false, onConfirm, onCancel }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1100, padding: 12 }} onClick={onCancel}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 20, width: '100%', maxWidth: 420, boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
        <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800 }}>{title}</h3>
        {body && <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.55 }}>{body}</div>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
          <button type="button" className="btn btn-sm btn-secondary" onClick={onCancel} disabled={busy}>{cancelLabel}</button>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onConfirm}
            style={{ background: danger ? '#dc2626' : '#0d9488', color: '#fff' }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export const fieldLabel = { display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 };
export const fieldHint = { fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: 1.45 };
export const inputStyle = { width: '100%' };
export const row2 = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 };

/** Map an API error to the seller's language (code first, server text as fallback). */
export function useSellerPromoError() {
  const t = useTranslations('sellerPromo');
  return (e) => {
    const code = e?.code;
    const key = code ? `err_${code}` : null;
    if (key && t.has(key)) return t(key, { ...(e?.data || {}), name: e?.data?.conflicts?.[0]?.name || '' });
    return e?.message || t('err_generic');
  };
}
