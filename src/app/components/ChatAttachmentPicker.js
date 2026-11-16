'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * ChatAttachmentPicker — modal that lets a buyer or seller attach products,
 * past orders, or media files to an outgoing chat message.
 *
 * Usage:
 *   <ChatAttachmentPicker
 *     open={open}
 *     onClose={() => setOpen(false)}
 *     conversationId={c.id}
 *     viewerRole="BUYER"            ← determines which lists/endpoints to hit
 *     onPick={(attachments) => …}   ← receives array of staged attachments
 *   />
 *
 * "Staged" means already-validated objects ready to POST alongside the body:
 *   { type: 'product', packageId, snapshot }
 *   { type: 'order',   orderId,  snapshot }
 *   { type: 'image' | 'video', url, filename, mime }
 *
 * The picker stays open across selections so the user can build a multi-
 * attachment message (max 4). Clicking "Attach" returns the array via
 * `onPick` and closes the modal.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Package as PackageIcon, ShoppingBag, ImagePlus, X, Search, Check, Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { providerTagPublic } from '../lib/providerLabel';
import { useToast } from './Toast';
import { useTranslations } from 'next-intl';

const API_BASE = '';
const absUrl = (u) => (u ? (u.startsWith('http') ? u : `${API_BASE}${u}`) : null);
const MAX_ATTACHMENTS = 4;

// Order-status pill labels live in i18n ns `chat` as st_<STATUS>.
const KNOWN_STATUS = ['PENDING_PAYMENT', 'PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'CANCELLED', 'EXPIRED'];
const statusLabel = (t, s) => (KNOWN_STATUS.includes(s) ? t(`st_${s}`) : s);

function formatPrice(n) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n || 0));
}

export default function ChatAttachmentPicker({
  open, onClose, conversationId, viewerRole, onPick,
}) {
  const t = useTranslations('chat');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [tab, setTab] = useState('product');
  const [products, setProducts] = useState([]);
  const [orders, setOrders]     = useState([]);
  const [loading, setLoading]   = useState(false);
  const [query, setQuery]       = useState('');
  const [staged, setStaged]     = useState([]); // chosen attachments
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const rolePrefix = viewerRole === 'SELLER' ? '/api/seller' : '/api/buyer';

  // Reset state every time the modal opens.
  useEffect(() => {
    if (!open) return;
    setStaged([]); setQuery(''); setTab('product');
  }, [open]);

  // Load product or order list when the tab changes.
  const load = useCallback(async () => {
    if (!open || !conversationId) return;
    setLoading(true);
    try {
      if (tab === 'product') {
        const qs = query ? `?q=${encodeURIComponent(query)}` : '';
        const r = await api.get(`${rolePrefix}/conversations/${conversationId}/attachable/products${qs}`);
        setProducts(r.products || []);
      } else if (tab === 'order') {
        const r = await api.get(`${rolePrefix}/conversations/${conversationId}/attachable/orders`);
        setOrders(r.orders || []);
      }
    } catch (e) {
      addToast(e.message || t('loadFailed'), 'error');
    } finally { setLoading(false); }
  }, [open, conversationId, tab, query, rolePrefix, addToast, t]);

  useEffect(() => { load(); }, [load]);

  // ── staging helpers ───────────────────────────────────────────────────

  function alreadyStaged(att) {
    if (att.type === 'product') return staged.some((s) => s.type === 'product' && s.packageId === att.packageId);
    if (att.type === 'order')   return staged.some((s) => s.type === 'order'   && s.orderId   === att.orderId);
    if (att.type === 'image' || att.type === 'video') return staged.some((s) => s.url === att.url);
    return false;
  }

  function stage(att) {
    if (alreadyStaged(att)) return; // ignore dupes
    if (staged.length >= MAX_ATTACHMENTS) {
      return addToast(t('maxAttachments', { max: MAX_ATTACHMENTS }), 'error');
    }
    setStaged((s) => [...s, att]);
  }

  function unstage(idx) {
    setStaged((s) => s.filter((_, i) => i !== idx));
  }

  function stageProduct(p) {
    stage({
      type: 'product',
      packageId: p.id,
      snapshot: { name: p.name, slug: p.slug, image: p.image, priceMonthly: p.priceMonthly },
    });
  }
  function stageOrder(o) {
    stage({
      type: 'order',
      orderId: o.id,
      snapshot: { orderNumber: o.orderNumber, status: o.status, amount: o.amount, packageName: o.packageName, image: o.image },
    });
  }

  // ── media upload ──────────────────────────────────────────────────────

  async function handleFiles(files) {
    if (!files || files.length === 0) return;
    const room = MAX_ATTACHMENTS - staged.length;
    if (room <= 0) return addToast(t('maxAttachments', { max: MAX_ATTACHMENTS }), 'error');
    const slice = Array.from(files).slice(0, room);
    setUploading(true);
    try {
      const fd = new FormData();
      slice.forEach((f) => fd.append('files', f));
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await previewFetch(`${API_BASE}${rolePrefix}/chat/media`, {
        method: 'POST', credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t('uploadFailed'));
      (data.media || []).forEach((m) => stage(m));
    } catch (e) {
      addToast(e.message || t('uploadFailed'), 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function done() {
    if (staged.length === 0) {
      addToast(t('nothingPicked'), 'error');
      return;
    }
    onPick?.(staged);
    onClose?.();
  }

  if (!open) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div onClick={onClose} style={overlayStyle}>
      <div onClick={(e) => e.stopPropagation()} style={modalStyle}>
        {/* ── Header ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border-color)' }}>
          <strong style={{ fontSize: 14, flex: 1 }}>{t('pickerTitle')}</strong>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{staged.length}/{MAX_ATTACHMENTS}</span>
          <button type="button" onClick={onClose} aria-label={tc('close')}
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', display: 'inline-flex' }}>
            <X size={18} />
          </button>
        </div>

        {/* ── Tabs ── */}
        <div style={{ display: 'flex', gap: 0, padding: '8px 14px 0', borderBottom: '1px solid var(--bg-secondary)' }}>
          <TabBtn icon={PackageIcon} label={t('tabProduct')} active={tab === 'product'} onClick={() => setTab('product')} />
          <TabBtn icon={ShoppingBag} label={t('tabOrder')}   active={tab === 'order'}   onClick={() => setTab('order')} />
          <TabBtn icon={ImagePlus}   label={t('tabMedia')}   active={tab === 'media'}   onClick={() => setTab('media')} />
        </div>

        {/* ── List ── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 14px' }}>
          {tab === 'product' && (
            <>
              <SearchBox value={query} onChange={setQuery} placeholder={t('searchProducts')} />
              {loading ? <Loading /> : products.length === 0 ? <Empty msg={t('noProducts')} /> : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {products.map((p) => {
                    const stagedAlready = alreadyStaged({ type: 'product', packageId: p.id });
                    return (
                      <button key={p.id} type="button" onClick={() => stageProduct(p)} disabled={stagedAlready}
                        style={rowStyle(stagedAlready)}>
                        <Thumb url={p.image} fallbackIcon={PackageIcon} />
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <div style={titleStyle}>{p.name}</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, minWidth: 0 }}>
                            {(() => { const tag = providerTagPublic(p.fulfillmentType); return (
                              <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 5, background: tag.bg, color: tag.fg, whiteSpace: 'nowrap', flexShrink: 0 }}>{tag.label}</span>
                            ); })()}
                            <span style={{ ...metaStyle, marginTop: 0 }}>{p.priceMonthly != null ? t('perMonth', { price: formatPrice(p.priceMonthly) }) : '—'}</span>
                          </div>
                        </div>
                        {stagedAlready ? <Check size={14} color="#0d9488" /> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'order' && (
            <>
              {loading ? <Loading /> : orders.length === 0 ? <Empty msg={t('noOrders')} /> : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {orders.map((o) => {
                    const stagedAlready = alreadyStaged({ type: 'order', orderId: o.id });
                    return (
                      <button key={o.id} type="button" onClick={() => stageOrder(o)} disabled={stagedAlready}
                        style={rowStyle(stagedAlready)}>
                        <Thumb url={o.image} fallbackIcon={ShoppingBag} />
                        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                          <div style={titleStyle}>{o.orderNumber}</div>
                          <div style={metaStyle}>
                            {o.packageName ? `${o.packageName} · ` : ''}{formatPrice(o.amount)}
                          </div>
                          <span style={{ ...pillStyle, ...statusColor(o.status) }}>{statusLabel(t, o.status)}</span>
                        </div>
                        {stagedAlready ? <Check size={14} color="#0d9488" /> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'media' && (
            <div style={{ textAlign: 'center', padding: '24px 12px' }}>
              <ImagePlus size={32} color="#94a3b8" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 13, marginBottom: 8 }}>{t('mediaIntro')}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 12 }}>
                {t('mediaLimits')}
              </div>
              <input
                ref={fileRef}
                type="file" multiple
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => handleFiles(e.target.files)}
                style={{ display: 'none' }}
              />
              <button type="button" className="btn btn-primary btn-sm" disabled={uploading}
                onClick={() => fileRef.current?.click()}>
                {uploading ? t('uploading') : t('pickFile')}
              </button>
            </div>
          )}
        </div>

        {/* ── Staged tray ── */}
        {staged.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border-color)', padding: '10px 14px', background: 'var(--bg-primary)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6 }}>{t('readyToAttach')}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {staged.map((s, i) => (
                <div key={i} style={chipStyle}>
                  {labelFor(s, t)}
                  <button type="button" onClick={() => unstage(i)} style={chipCloseBtn} aria-label={t('remove')}>
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Footer ── */}
        <div style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--border-color)' }}>
          <button type="button" className="btn btn-sm" onClick={onClose} style={{ marginLeft: 'auto' }}>{tc('cancel')}</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={done} disabled={staged.length === 0}>
            {t('attachN', { n: staged.length })}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── small UI bits ──────────────────────────────────────────────────────────

function TabBtn({ icon: Icon, label, active, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{
      flex: 1, padding: '8px 6px', border: 'none', background: 'transparent', cursor: 'pointer',
      borderBottom: active ? '2px solid var(--accent-primary)' : '2px solid transparent',
      color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
      fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, justifyContent: 'center',
    }}>
      <Icon size={13} /> {label}
    </button>
  );
}

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div style={{ position: 'relative', marginBottom: 10 }}>
      <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: '#94a3b8' }} />
      <input className="form-input" placeholder={placeholder}
        value={value} onChange={(e) => onChange(e.target.value)}
        style={{ paddingLeft: 28 }} />
    </div>
  );
}

function Loading() {
  return <div style={{ padding: 30, textAlign: 'center' }}><div className="spinner" /></div>;
}
function Empty({ msg }) {
  return <div style={{ padding: 30, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>{msg}</div>;
}

function Thumb({ url, fallbackIcon: Icon }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={absUrl(url)} alt="" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 7, flexShrink: 0, border: '1px solid var(--border-color)' }} />;
  }
  return (
    <div style={{
      width: 44, height: 44, borderRadius: 7, background: 'var(--bg-secondary)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    }}>
      <Icon size={20} color="#94a3b8" />
    </div>
  );
}

function labelFor(att, t) {
  if (att.type === 'product') return att.snapshot?.name || t('product');
  if (att.type === 'order')   return t('orderN', { number: att.snapshot?.orderNumber || '' });
  if (att.type === 'image')   return att.filename || t('photo');
  if (att.type === 'video')   return att.filename || t('video');
  return '?';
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

// ─── styles ────────────────────────────────────────────────────────────────

const overlayStyle = {
  position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  zIndex: 1100, padding: 16, backdropFilter: 'blur(2px)',
};
const modalStyle = {
  background: 'var(--bg-card)', borderRadius: 14, width: '100%', maxWidth: 480,
  maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
  boxShadow: '0 20px 60px rgba(15,23,42,.45)',
};
const titleStyle = { fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const metaStyle  = { fontSize: 11, color: 'var(--text-muted)', marginTop: 2 };
const pillStyle  = { display: 'inline-block', marginTop: 4, fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 999 };
const chipStyle  = {
  display: 'inline-flex', alignItems: 'center', gap: 5,
  padding: '4px 8px 4px 10px', background: 'var(--bg-card)',
  border: '1px solid var(--border-color)', borderRadius: 999, fontSize: 11, color: 'var(--text-primary)',
};
const chipCloseBtn = {
  border: 'none', background: 'transparent', cursor: 'pointer',
  color: 'var(--tw-red-600)', display: 'inline-flex', padding: 0,
};
function rowStyle(disabled) {
  return {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: 10, border: '1px solid var(--border-color)', borderRadius: 9,
    background: disabled ? 'var(--bg-secondary)' : 'var(--bg-card)',
    cursor: disabled ? 'default' : 'pointer',
    width: '100%', textAlign: 'left',
    opacity: disabled ? 0.7 : 1,
  };
}
