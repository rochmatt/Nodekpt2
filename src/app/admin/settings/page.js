'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Settings2, Palette, Mail, CreditCard, Server, Copy, Check, Upload, RefreshCw, Trash2,
  Activity, Code2, LifeBuoy, Scale, ShieldAlert, Image as ImageIcon, Globe, HardDrive, Video, Cloud, Sparkles,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import MarginTierEditor from '../../components/MarginTierEditor';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const CATEGORY_META = {
  platform:      { Icon: Settings2,  label: 'Platform' },
  reports:       { Icon: Activity,   label: 'Reports' },
  branding:      { Icon: Palette,    label: 'Branding' },
  email:         { Icon: Mail,       label: 'Email (SMTP)' },
  payment:       { Icon: CreditCard, label: 'Payment Gateway' },
  hypervisor:    { Icon: Server,     label: 'Hypervisor' },
  observability: { Icon: Activity,   label: 'Observability' },
  developer:     { Icon: Code2,      label: 'Seller API & Webhooks' },
  support:       { Icon: LifeBuoy,   label: 'Support / SLA' },
  ai:            { Icon: Sparkles,   label: 'AI Assistant' },
  legal:         { Icon: Scale,      label: 'Legal / ToS' },
  abuse:         { Icon: ShieldAlert, label: 'Abuse / DMCA' },
  images:        { Icon: ImageIcon,  label: 'Images & Watermark' },
  proxy:         { Icon: Globe,      label: 'Proxy (9proxy)' },
  storage:       { Icon: HardDrive,  label: 'Storage (R2)' },
  hetzner:       { Icon: Server,     label: 'Hetzner Servers' },
  hetznerCloud:  { Icon: Cloud,      label: 'Hetzner Cloud VPS' },
  kimsufi:       { Icon: Server,     label: 'Kimsufi (OVH)' },
  hostkey:       { Icon: Server,     label: 'HostKey VPS' },
  webhorizon:    { Icon: Cloud,      label: 'WebHorizon VPS (Amsterdam)' },
  hosthatch:     { Icon: Cloud,      label: 'HostHatch Cloud VPS' },
  vultr:         { Icon: Cloud,      label: 'Vultr Cloud VPS' },
  datalix:       { Icon: Cloud,      label: 'Datalix KVM VPS (Frankfurt)' },
};

function TutorialVideoUploader({ values, onUpdated }) {
  const API = process.env.NEXT_PUBLIC_API_URL || '';
  const url = values?.['proxy.tutorialVideoUrl'] || '';
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const isLocal = /\/api\/uploads\/tutorial\//.test(url);
  const isDirectVideo = isLocal || /\.(mp4|webm|mov)(\?|$)/i.test(url);

  async function handleFile(file) {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API}/api/admin/settings/tutorial-video/upload`, {
        method: 'POST', credentials: 'include', headers: csrf ? { 'X-CSRF-Token': csrf } : {}, body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal upload');
      if (onUpdated) await onUpdated();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 14, padding: 18, marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <Video size={18} color="#0f766e" />
        <strong style={{ color: '#0f766e' }}>Video Tutorial Proxy</strong>
        <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', background: '#d1fae5', color: '#065f46', borderRadius: 20, marginLeft: 'auto' }}>Auto-save</span>
      </div>
      <p style={{ fontSize: 13, color: '#475569', margin: '4px 0 14px' }}>
        Muncul di kolom kiri halaman order proxy. Upload file (MP4/WEBM/MOV ≤100MB) — <strong>langsung tersimpan</strong> — atau paste URL (YouTube/direct .mp4) di field &quot;Video tutorial proxy&quot; di bawah. Kosongkan field itu untuk menyembunyikan.
      </p>
      {url ? (
        isDirectVideo ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video src={url.startsWith('http') ? url : `${API}${url}`} controls style={{ width: '100%', maxWidth: 420, borderRadius: 10, background: '#000', display: 'block', marginBottom: 12 }} />
        ) : (
          <div style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>URL embed terpasang: <code style={{ wordBreak: 'break-all' }}>{url}</code></div>
        )
      ) : (
        <div style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12 }}>Belum ada video.</div>
      )}
      <label className="btn btn-secondary btn-sm" style={{ cursor: busy ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Upload size={15} /> {busy ? 'Mengupload…' : (url ? 'Ganti video' : 'Upload video')}
        <input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={busy} style={{ display: 'none' }} onChange={(e) => handleFile(e.target.files?.[0])} />
      </label>
      {err && <div style={{ color: '#dc2626', fontSize: 12, marginTop: 8 }}>{err}</div>}
    </div>
  );
}

function BrandingUploader({ values, onUpdated }) {
  const API = process.env.NEXT_PUBLIC_API_URL || '';
  const logoUrl = values?.['branding.logoUrl'] || '';
  const faviconUrl = values?.['branding.faviconUrl'] || '';
  const emailLogoUrl = values?.['branding.emailLogoUrl'] || '';
  const [autoGen, setAutoGen] = useState(false);
  const [autoErr, setAutoErr] = useState('');

  async function generateFromLogo() {
    if (!logoUrl) { setAutoErr('Upload logo dulu'); return; }
    setAutoGen(true); setAutoErr('');
    try {
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await fetch(`${API}/api/admin/settings/branding/auto-favicon`, {
        method: 'POST', credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal generate');
      if (onUpdated) await onUpdated();
    } catch (e) {
      setAutoErr(e.message);
    } finally {
      setAutoGen(false);
    }
  }

  return (
    <div style={{
      background: '#f0fdfa',
      border: '1px solid #99f6e4',
      borderRadius: 14,
      padding: 18,
      marginBottom: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <Palette size={18} color="#0f766e" />
        <strong style={{ color: '#0f766e' }}>Logo & Favicon</strong>
        <span style={{
          fontSize: 11, fontWeight: 600, padding: '2px 8px',
          background: '#d1fae5', color: '#065f46', borderRadius: 20,
          marginLeft: 'auto',
        }}>
          Auto-save
        </span>
      </div>
      <p style={{ fontSize: 13, color: '#475569', margin: '4px 0 16px' }}>
        Upload file SVG/PNG/ICO di sini — <strong>perubahan langsung tersimpan</strong> tanpa perlu klik tombol Simpan.
        Refresh tab browser untuk melihat favicon baru.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: 16 }}>
        <BrandingSlot
          type="logo"
          label="Logo Website"
          help="SVG paling ideal (tajam di semua ukuran). Ditampilkan di header & landing page."
          currentUrl={logoUrl}
          apiBase={API}
          accept="image/svg+xml,image/png,image/webp,image/jpeg"
          onUpdated={onUpdated}
          previewBg="#0f172a"
          previewSize={64}
        />
        <BrandingSlot
          type="favicon"
          label="Favicon"
          help="ICO atau PNG/SVG. Ditampilkan di tab browser & bookmark."
          currentUrl={faviconUrl}
          apiBase={API}
          accept="image/x-icon,image/vnd.microsoft.icon,image/svg+xml,image/png"
          onUpdated={onUpdated}
          previewBg="#f8fafc"
          previewSize={48}
        />
        <BrandingSlot
          type="emaillogo"
          label="Email Header Logo"
          help="Gambar cover untuk header email branded. PNG/JPG/SVG, rekomendasi 320×80 px atau lebih wide."
          currentUrl={emailLogoUrl}
          apiBase={API}
          accept="image/svg+xml,image/png,image/webp,image/jpeg"
          onUpdated={onUpdated}
          previewBg="#0f172a"
          previewSize={64}
        />
      </div>

      {logoUrl && (
        <div style={{
          marginTop: 14, padding: 12, background: '#fff',
          border: '1px dashed #14b8a6', borderRadius: 10,
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
        }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
              💡 Favicon Anda transparan/tidak terlihat?
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
              Generate ulang favicon proper (256×256 PNG) dari icon di logo SVG Anda.
            </div>
            {autoErr && <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>{autoErr}</div>}
          </div>
          <button
            className="btn btn-primary btn-sm"
            disabled={autoGen}
            onClick={generateFromLogo}
          >
            {autoGen ? 'Membuat…' : '✨ Generate favicon dari logo'}
          </button>
        </div>
      )}
    </div>
  );
}

function BrandingSlot({ type, label, help, currentUrl, apiBase, accept, onUpdated, previewBg, previewSize }) {
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);

  async function handleFile(file) {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await fetch(`${apiBase}/api/admin/settings/branding/upload?type=${type}`, {
        method: 'POST',
        credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload gagal');
      if (onUpdated) await onUpdated();
    } catch (e) {
      alert(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    if (!confirm(`Hapus ${label.toLowerCase()}?`)) return;
    setRemoving(true);
    try {
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await fetch(`${apiBase}/api/admin/settings/branding/${type}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Hapus gagal');
      if (onUpdated) await onUpdated();
    } catch (e) {
      alert(e.message);
    } finally {
      setRemoving(false);
    }
  }

  const fullUrl = currentUrl?.startsWith('http') ? currentUrl : currentUrl ? `${apiBase}${currentUrl}` : null;
  const cacheBust = fullUrl ? `${fullUrl}?t=${Date.now()}` : null;

  return (
    <div style={{
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
      padding: 14, display: 'flex', flexDirection: 'column', gap: 10,
    }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{label}</div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{help}</div>
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: previewBg, borderRadius: 10, padding: 12, minHeight: previewSize + 24,
      }}>
        {fullUrl ? (
          <img
            src={cacheBust}
            alt={label}
            style={{ maxWidth: '100%', maxHeight: previewSize, objectFit: 'contain' }}
          />
        ) : (
          <div style={{
            color: previewBg === '#0f172a' ? '#94a3b8' : '#64748b',
            fontSize: 12, fontStyle: 'italic',
          }}>
            Belum ada {label.toLowerCase()}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <label className="btn btn-primary btn-sm" style={{ flex: 1, minWidth: 120, justifyContent: 'center', gap: 6, cursor: uploading ? 'wait' : 'pointer' }}>
          {uploading ? (
            <>Mengupload…</>
          ) : fullUrl ? (
            <><RefreshCw size={14} strokeWidth={2} /> Ganti</>
          ) : (
            <><Upload size={14} strokeWidth={2} /> Upload</>
          )}
          <input
            type="file"
            accept={accept}
            disabled={uploading}
            style={{ display: 'none' }}
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </label>
        {fullUrl && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleRemove}
            disabled={removing}
            style={{ color: '#b91c1c', padding: '0.5rem 0.75rem' }}
            title="Hapus"
          >
            <Trash2 size={14} strokeWidth={2} />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * WatermarkUploader — dedicated upload slot for the product-image watermark.
 *
 * Kept separate from the BrandingUploader because the website logo is usually
 * SVG (vector) while the watermark must be a raster image with a transparent
 * background so sharp can composite it onto product photos at a chosen
 * opacity. Hits `/api/admin/settings/watermark/{upload,DELETE}` and writes
 * to the `images.watermark.logoUrl` setting.
 */
function WatermarkUploader({ values, onUpdated }) {
  const API = process.env.NEXT_PUBLIC_API_URL || '';
  const logoUrl = values?.['images.watermark.logoUrl'] || '';
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [err, setErr] = useState('');

  async function handleFile(file) {
    if (!file) return;
    setUploading(true); setErr('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await fetch(`${API}/api/admin/settings/watermark/upload`, {
        method: 'POST',
        credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      if (onUpdated) await onUpdated();
    } catch (e) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    if (!confirm('Remove the watermark logo?')) return;
    setRemoving(true); setErr('');
    try {
      const csrf = typeof window !== 'undefined' ? sessionStorage.getItem('_csrf') : null;
      const res = await fetch(`${API}/api/admin/settings/watermark`, {
        method: 'DELETE',
        credentials: 'include',
        headers: csrf ? { 'X-CSRF-Token': csrf } : {},
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Remove failed');
      if (onUpdated) await onUpdated();
    } catch (e) {
      setErr(e.message);
    } finally {
      setRemoving(false);
    }
  }

  const fullUrl = logoUrl?.startsWith('http') ? logoUrl : logoUrl ? `${API}${logoUrl}` : null;
  const cacheBust = fullUrl ? `${fullUrl}?t=${Date.now()}` : null;

  return (
    <div style={{
      background: '#f0fdfa', border: '1px solid #99f6e4',
      borderRadius: 14, padding: 18, marginBottom: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <ImageIcon size={18} color="#0f766e" />
        <strong style={{ color: '#0f766e' }}>Watermark Logo</strong>
        <span style={{
          fontSize: 11, fontWeight: 600, padding: '2px 8px',
          background: '#d1fae5', color: '#065f46', borderRadius: 20,
          marginLeft: 'auto',
        }}>Auto-save</span>
      </div>
      <p style={{ fontSize: 13, color: '#475569', margin: '4px 0 16px' }}>
        Upload a <strong>raster image (PNG with transparent background recommended)</strong>.
        This logo is composited onto every product image — at the position, opacity, and size
        set below. Keep it separate from the website branding logo since SVG isn&apos;t suitable
        for raster watermarks.
      </p>

      <div style={{
        background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
        padding: 14, display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 360,
      }}>
        {/* Checker-pattern background so PNG transparency is obvious to admins. */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: '#fff',
          backgroundImage:
            'linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
          borderRadius: 10, padding: 12, minHeight: 120,
        }}>
          {fullUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cacheBust} alt="Watermark logo" style={{ maxWidth: '100%', maxHeight: 100, objectFit: 'contain' }} />
          ) : (
            <div style={{ color: '#64748b', fontSize: 12, fontStyle: 'italic' }}>
              No watermark logo uploaded yet
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <label className="btn btn-primary btn-sm" style={{ flex: 1, minWidth: 120, justifyContent: 'center', gap: 6, cursor: uploading ? 'wait' : 'pointer' }}>
            {uploading ? <>Uploading…</> : fullUrl ? <><RefreshCw size={14} strokeWidth={2} /> Replace</> : <><Upload size={14} strokeWidth={2} /> Upload</>}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={uploading}
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
          {fullUrl && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleRemove}
              disabled={removing}
              style={{ color: '#b91c1c', padding: '0.5rem 0.75rem' }}
              title="Remove"
            >
              <Trash2 size={14} strokeWidth={2} />
            </button>
          )}
        </div>

        {err && <div style={{ fontSize: 12, color: '#b91c1c' }}>{err}</div>}
      </div>

      <p style={{ fontSize: 11, color: '#64748b', marginTop: 12, marginBottom: 0 }}>
        After uploading or replacing the watermark, re-run{' '}
        <code style={{ background: '#fff', padding: '1px 6px', borderRadius: 4 }}>
          node scripts/backfill-package-images.js
        </code>{' '}
        on the backend to apply the new watermark to existing product images.
      </p>
    </div>
  );
}

function PaymentWebhookInfo({ values }) {
  const [copied, setCopied] = useState('');
  const baseUrl = values?.['platform.publicApiUrl'] || (typeof window !== 'undefined' ? window.location.origin : '');

  const gateways = [
    { id: 'midtrans', label: 'Midtrans', kind: 'payment', dashLabel: 'Payment Notification URL', dashboard: 'Settings → Configuration → Notification URL' },
    { id: 'xendit',   label: 'Xendit',   kind: 'payment', dashLabel: 'Invoices Callback URL',    dashboard: 'Settings → Developers → Webhooks → For Invoices Paid' },
    { id: 'duitku',   label: 'Duitku',   kind: 'payment', dashLabel: 'URL Callback Proyek',      dashboard: 'Project → Edit → URL Callback Proyek' },
    { id: 'ipaymu',   label: 'iPaymu',   kind: 'payment', dashLabel: 'Notify / Callback URL',    dashboard: 'iPaymu → Integrasi → set sebagai notifyUrl (otomatis dikirim per transaksi)' },
    { id: 'cryptomus', label: 'Cryptomus (Crypto)', kind: 'payment', dashLabel: 'Callback URL', dashboard: 'Dikirim otomatis per-invoice (url_callback) — TIDAK perlu didaftarkan manual. Pastikan Cloudflare tidak men-challenge POST ke path ini.' },
    // Disbursement gateways — separate webhook path so a misconfigured
    // payment callback URL doesn't accidentally process a payout, and vice
    // versa. Provider id matches the URL slug at /api/webhook/disbursement/:id
    { id: 'xendit',   label: 'Xendit Payouts',     kind: 'disbursement', dashLabel: 'Disbursement Callback URL', dashboard: 'Settings → Developers → Webhooks → For Disbursements' },
    { id: 'iris',     label: 'Midtrans Iris',      kind: 'disbursement', dashLabel: 'Notification URL',          dashboard: 'Iris → Settings → Notification URL' },
    { id: 'tripay',   label: 'Tripay Disbursement', kind: 'disbursement', dashLabel: 'Callback URL Withdraw',     dashboard: 'Merchant → Setting → Callback URL Withdraw' },
  ];

  function copy(text, id) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(''), 1500);
    });
  }

  return (
    <div style={{
      background: '#f0fdfa',
      border: '1px solid #99f6e4',
      borderRadius: 14,
      padding: 18,
      marginBottom: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <span style={{ fontSize: 18 }}>🔔</span>
        <strong style={{ color: '#0f766e' }}>Webhook URL untuk Gateway</strong>
      </div>
      <p style={{ fontSize: 13, color: '#475569', margin: '4px 0 12px' }}>
        Daftarkan URL berikut di dashboard masing-masing gateway. Jika gateway tidak menerima notifikasi pembayaran, periksa <code style={{ background: '#fff', padding: '1px 6px', borderRadius: 4, border: '1px solid #cbd5e1' }}>Platform → Public API URL</code> sudah benar.
      </p>
      <div style={{ display: 'grid', gap: 8 }}>
        {gateways.map((gw) => {
          const url = `${baseUrl}/api/webhook/${gw.kind}/${gw.id}`;
          // Unique key per row — kind+id, since "xendit" appears in both
          // payment and disbursement lists.
          const rowId = `${gw.kind}-${gw.id}`;
          return (
            <div key={rowId} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px',
              background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
              flexWrap: 'wrap',
            }}>
              <div style={{ minWidth: 110, fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                {gw.label}
                <span style={{
                  marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 4,
                  background: gw.kind === 'payment' ? '#dbeafe' : '#fde68a',
                  color: gw.kind === 'payment' ? '#1e40af' : '#78350f',
                }}>
                  {gw.kind === 'payment' ? 'PAY' : 'PAYOUT'}
                </span>
              </div>
              <code style={{
                flex: 1, minWidth: 220, fontSize: 12,
                fontFamily: 'var(--font-mono)', color: '#0f172a',
                wordBreak: 'break-all',
              }}>
                {url}
              </code>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => copy(url, rowId)}
                style={{ padding: '4px 12px', fontSize: 12, gap: 4 }}
                title={`Daftarkan di: ${gw.dashboard}`}
              >
                {copied === rowId ? (
                  <><Check size={14} strokeWidth={2.2} /> Disalin</>
                ) : (
                  <><Copy size={14} strokeWidth={2} /> Salin</>
                )}
              </button>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 10 }}>
        💡 Hover tombol salin untuk info lokasi field di dashboard gateway.
      </p>
    </div>
  );
}

function SettingField({ field, value, onChange, dirty, tierActive }) {
  const id = `set-${field.key}`;
  const placeholder = field.secret && value === '' ? '(Tidak diubah)' : field.help || '';

  // Dedicated tier-table editor for the bare-metal margin config; the generic
  // JSON textarea would be unusable for admins.
  if (field.key === 'bareMetal.marginTiers') {
    return <MarginTierEditor value={value} onChange={onChange} dirty={dirty} />;
  }

  // Visual hint when the % margin field is superseded by an active tier table.
  const overriddenByTier = tierActive && (field.key === 'hetzner.marginPercent' || field.key === 'kimsufi.marginPercent');

  if (field.type === 'boolean') {
    return (
      <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{field.label || field.key}</span>
      </label>
    );
  }

  if (field.type === 'select' && field.options) {
    // Accept both: ["str", "str"] or [{value, label}]
    const opts = field.options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
    return (
      <div className="form-group" style={{ marginBottom: 12 }}>
        <label className="form-label" htmlFor={id}>{field.label || field.key}</label>
        <select id={id} className="form-input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">— pilih —</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {field.help && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{field.help}</p>}
      </div>
    );
  }

  return (
    <div className="form-group" style={{ marginBottom: 12, opacity: overriddenByTier ? 0.55 : 1 }}>
      <label className="form-label" htmlFor={id}>
        {field.label || field.key}
        {field.secret && <span style={{ marginLeft: 8, fontSize: 11, padding: '2px 6px', background: 'rgba(99,102,241,.15)', color: '#6366f1', borderRadius: 4 }}>SECRET</span>}
        {overriddenByTier && <span title="Tabel tier margin sedang aktif — field ini diabaikan sampai tabel dikosongkan" style={{ marginLeft: 8, fontSize: 11, padding: '2px 7px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', borderRadius: 4, fontWeight: 700 }}>DIABAIKAN — TIER AKTIF</span>}
        {dirty && <span style={{ marginLeft: 8, color: '#fdcb6e', fontSize: 12 }}>● changed</span>}
      </label>
      {field.multiline ? (
        <textarea id={id} className="form-input" rows={6} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder} style={{ width: '100%', resize: 'vertical', lineHeight: 1.5 }} />
      ) : (
      <input
        id={id}
        type={field.type === 'number' ? 'number' : 'text'}
        className="form-input"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        min={field.min ?? undefined}
        max={field.max ?? undefined}
        autoComplete="off"
        style={field.secret ? { fontFamily: 'var(--font-mono)' } : undefined}
      />
      )}
      {field.help && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{field.help}</p>}
    </div>
  );
}

export default function AdminSettingsPage() {
  const [allSettings, setAllSettings] = useState([]);
  const [loading, setLoading] = useState(true);   // initial load only — shows full spinner
  const [reloading, setReloading] = useState(false); // subsequent reloads — silent, preserves UI state
  const [activeCategory, setActiveCategory] = useState('platform');
  const [values, setValues] = useState({}); // key → currentValue (sent on save)
  const [dirty, setDirty] = useState({}); // key → bool
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState('');
  const [churnMonth, setChurnMonth] = useState(''); // YYYY-MM, empty = previous month
  const [churnForce, setChurnForce] = useState(false);
  const [churnBusy, setChurnBusy] = useState(false);
  const { addToast } = useToast();

  async function load(isInitial = false) {
    if (isInitial) setLoading(true); else setReloading(true);
    try {
      const data = await api.get('/api/admin/settings');
      setAllSettings(data.settings || []);
      // Deep links like /admin/settings?category=datalix (the reseller consoles link
      // here) open that category on the first load; unknown values are ignored.
      if (isInitial) {
        try {
          const c = new URLSearchParams(window.location.search).get('category');
          if (c && (data.settings || []).some((s) => s.category === c)) setActiveCategory(c);
        } catch { /* ignore */ }
      }
      // Merge fresh values, but DO NOT clobber dirty fields the user is currently editing.
      setValues((prev) => {
        const v = { ...prev };
        for (const s of data.settings || []) {
          // Keep user's in-progress edits
          if (dirty[s.key]) continue;
          v[s.key] = s.value;
        }
        return v;
      });
    } catch (e) {
      addToast(e.message || 'Gagal memuat settings', 'error');
    } finally {
      if (isInitial) setLoading(false); else setReloading(false);
    }
  }

  useEffect(() => { load(true); }, []);

  // 'content' (site.* header/footer/announcement) is hidden here on purpose: its
  // JSON fields render as raw "[object Object]" text in this generic form and
  // saving them would corrupt the site menu/footer. Edit via /admin/site-content.
  // Edited on their own dedicated pages (/admin/site-content, /admin/seo) — hiding
  // them here keeps a single place to change each value.
  const HIDDEN_CATEGORIES = ['content', 'seo', 'analytics'];
  // Individual keys hidden from the generic form. bareMetal.marginTiers: the flat
  // tier system was retired in favour of the percentage margin (hetzner.marginPercent);
  // the empty tier editor only confused. The setting + backend code still exist.
  const HIDDEN_KEYS = ['bareMetal.marginTiers'];
  const categories = useMemo(() => {
    return [...new Set(allSettings.map((s) => s.category))].filter((c) => !HIDDEN_CATEGORIES.includes(c));
  }, [allSettings]);

  const fields = useMemo(
    () => allSettings.filter((s) => s.category === activeCategory && !HIDDEN_KEYS.includes(s.key)),
    [allSettings, activeCategory]
  );

  function onChange(key, newValue) {
    setValues((prev) => ({ ...prev, [key]: newValue }));
    setDirty((prev) => ({ ...prev, [key]: true }));
  }

  async function handleSave() {
    const changedValues = {};
    for (const key of Object.keys(dirty)) {
      if (!dirty[key]) continue;
      changedValues[key] = values[key];
    }
    if (Object.keys(changedValues).length === 0) {
      addToast('Tidak ada perubahan', 'info');
      return;
    }
    setSaving(true);
    try {
      await api.put('/api/admin/settings', { values: changedValues });
      addToast(`${Object.keys(changedValues).length} setting disimpan`, 'success');
      // Clear dirty BEFORE reload so the merge takes the fresh server values
      setDirty({});
      await load(false);
    } catch (e) {
      addToast(e.message || 'Gagal menyimpan', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(category) {
    setTesting(category);
    try {
      const data = await api.post('/api/admin/settings/test', { category });
      addToast(data.message || 'Test berhasil', 'success');
    } catch (e) {
      addToast(e.message || 'Test gagal', 'error');
    } finally {
      setTesting('');
    }
  }

  async function handleChurnSend() {
    setChurnBusy(true);
    try {
      const r = await api.post('/api/admin/settings/churn-report/send', {
        month: churnMonth || undefined, force: churnForce,
      });
      addToast(`Laporan churn ${r.month}: terkirim ke ${r.sent} seller, dilewati ${r.skipped} (dari ${r.sellers}).`, r.sent > 0 ? 'success' : 'info');
    } catch (e) {
      addToast(e.message || 'Gagal mengirim laporan', 'error');
    } finally {
      setChurnBusy(false);
    }
  }

  if (loading) return <PageSkeleton />;

  const hasDirty = Object.values(dirty).some(Boolean);
  const dirtyCount = Object.values(dirty).filter(Boolean).length;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Pengaturan Platform</h1>
          <p className={styles.pageSubtitle}>
            Konfigurasi seluruh platform dari sini · <Link href="/admin/settings/audit-log" style={{ color: 'var(--primary, #6366f1)' }}>Riwayat perubahan →</Link>
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {reloading && (
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>memuat ulang…</span>
          )}
          {hasDirty && (
            <span style={{ fontSize: 12, color: '#b45309', fontWeight: 500 }}>
              {dirtyCount} perubahan belum disimpan
            </span>
          )}
          <button
            className={`btn ${hasDirty ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? 'Menyimpan…' : hasDirty ? `Simpan (${dirtyCount})` : 'Simpan'}
          </button>
        </div>
      </div>

      <style>{`@media (max-width: 768px) { .adminSettingsShell { grid-template-columns: 1fr !important; gap: 14px !important; } .adminSettingsShell > aside { position: static !important; } }`}</style>
      <div className="adminSettingsShell" style={{ display: 'grid', gridTemplateColumns: 'minmax(200px, 240px) 1fr', gap: 24 }}>
        <aside className={styles.card} style={{ padding: 6, position: 'sticky', top: 16, alignSelf: 'start' }}>
          {categories.map((cat) => {
            const meta = CATEGORY_META[cat] || { Icon: Settings2, label: cat };
            const Icon = meta.Icon;
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
                  width: '100%',
                  background: active ? '#ccfbf1' : 'transparent',
                  border: 'none',
                  borderRadius: 10,
                  color: active ? '#0f766e' : 'var(--text-secondary)',
                  cursor: 'pointer', fontSize: 14, fontWeight: active ? 600 : 500,
                  textAlign: 'left', marginBottom: 2,
                  transition: 'all 0.15s ease',
                }}
                onMouseOver={(e) => { if (!active) e.currentTarget.style.background = 'var(--bg-secondary)'; }}
                onMouseOut={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </aside>

        <main>
          {activeCategory === 'branding' && <BrandingUploader values={values} onUpdated={load} />}
          {activeCategory === 'proxy' && <TutorialVideoUploader values={values} onUpdated={load} />}
          {activeCategory === 'images' && <WatermarkUploader values={values} onUpdated={load} />}
          {activeCategory === 'payment' && <PaymentWebhookInfo values={values} />}

          <div className={styles.card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
              <h3 className={styles.cardTitle}>{CATEGORY_META[activeCategory]?.label || activeCategory}</h3>
              {activeCategory === 'email' && (
                <button className="btn btn-secondary btn-sm" disabled={testing === 'email'} onClick={() => handleTest('email')}>
                  {testing === 'email' ? 'Mengirim...' : '✉️ Test SMTP'}
                </button>
              )}
              {activeCategory === 'payment' && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {['midtrans', 'xendit', 'duitku', 'ipaymu', 'cryptomus'].map((gw) => (
                    <button key={gw} className="btn btn-secondary btn-sm"
                      disabled={testing === `payment.${gw}`}
                      onClick={() => handleTest(`payment.${gw}`)}
                    >
                      {testing === `payment.${gw}` ? '...' : `Test ${gw}`}
                    </button>
                  ))}
                </div>
              )}
              {activeCategory === 'storage' && (
                <button className="btn btn-secondary btn-sm" disabled={testing === 'storage'} onClick={() => handleTest('storage')}>
                  {testing === 'storage' ? 'Menguji...' : 'Test koneksi R2'}
                </button>
              )}
              {activeCategory === 'hetzner' && (
                <button className="btn btn-secondary btn-sm" disabled={testing === 'hetzner'} onClick={() => handleTest('hetzner')}>
                  {testing === 'hetzner' ? 'Menguji...' : 'Test koneksi Hetzner'}
                </button>
              )}
              {activeCategory === 'kimsufi' && (
                <button className="btn btn-secondary btn-sm" disabled={testing === 'kimsufi'} onClick={() => handleTest('kimsufi')}>
                  {testing === 'kimsufi' ? 'Menguji...' : 'Test koneksi OVH'}
                </button>
              )}
              {activeCategory === 'datalix' && (
                <button className="btn btn-secondary btn-sm" disabled={testing === 'datalix'} onClick={() => handleTest('datalix')}>
                  {testing === 'datalix' ? 'Menguji...' : 'Test API key Datalix'}
                </button>
              )}
            </div>

            {fields.map((f) => (
              <SettingField
                key={f.key}
                field={f}
                value={values[f.key]}
                onChange={(v) => onChange(f.key, v)}
                dirty={dirty[f.key]}
                tierActive={Array.isArray(values['bareMetal.marginTiers']) && values['bareMetal.marginTiers'].length > 0}
              />
            ))}

            {activeCategory === 'reports' && (
              <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--text-primary)' }}>Kirim laporan churn manual</h4>
                <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Kirim email laporan churn VPS reseller + CSV ke seller sekarang. Kosongkan bulan untuk memakai bulan lalu.
                </p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <input type="month" value={churnMonth} onChange={(e) => setChurnMonth(e.target.value)}
                    style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }} />
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={churnForce} onChange={(e) => setChurnForce(e.target.checked)} />
                    Kirim ulang walau sudah terkirim
                  </label>
                  <button className="btn btn-primary btn-sm" disabled={churnBusy} onClick={handleChurnSend}>
                    {churnBusy ? 'Mengirim…' : 'Kirim sekarang'}
                  </button>
                </div>
              </div>
            )}

            {fields.length === 0 && (
              <p style={{ color: 'var(--text-muted)' }}>Tidak ada setting di kategori ini.</p>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
