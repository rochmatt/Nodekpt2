'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * SEO panel. Edits the `seo.*` settings that drive the site-wide meta
 * description, the Twitter card handles and Search Console verification, and
 * previews how the result actually looks in Google and on a shared link.
 *
 * Reads current values from /api/public/branding (every key here is public) and
 * saves via PUT /api/admin/settings, matching admin/site-content.
 *
 * Deliberately NOT editable here: the title template, canonical host, sitemap
 * priorities and the robots disallow list. Those are one typo away from
 * de-indexing the whole site and gain nothing from being runtime settings —
 * they stay in code (lib/seo.js, layout.js, robots.js, sitemap.js).
 */

import { useCallback, useEffect, useState } from 'react';
import { Search, Save, ExternalLink, Info, AlertTriangle, RefreshCw, PlugZap } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import styles from '../../components/dashboard.module.css';

const API_BASE = '';

// Google truncates around here. Not a hard limit — a guide, so the counter
// warns rather than blocks.
const DESC_IDEAL = 155;
const DESC_MAX = 160;

const input = {
  width: '100%', padding: '9px 11px', border: '1px solid #cbd5e1', borderRadius: 7,
  fontSize: 13.5, color: '#0f172a', background: '#fff', boxSizing: 'border-box',
};
const label = { display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 };
const help = { fontSize: 12, color: '#94a3b8', marginTop: 6, lineHeight: 1.5 };

export default function AdminSeoPage() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [descId, setDescId] = useState('');
  const [descEn, setDescEn] = useState('');
  const [twitter, setTwitter] = useState('');
  const [gsc, setGsc] = useState('');
  const [bing, setBing] = useState('');
  const [fb, setFb] = useState('');
  const [blockAi, setBlockAi] = useState(false);
  const [noindex, setNoindex] = useState(false);
  const [ga4, setGa4] = useState('');
  const [gtm, setGtm] = useState('');
  const [scriptUrl, setScriptUrl] = useState('');
  const [scriptWebsiteId, setScriptWebsiteId] = useState('');
  // Meta Pixel + Conversions API. The token is never sent back by the server: the
  // input holds only a NEW token to save (empty = keep the saved one).
  const [metaPixel, setMetaPixel] = useState('');
  const [metaToken, setMetaToken] = useState('');
  const [clearToken, setClearToken] = useState(false);
  const [adStatus, setAdStatus] = useState(null);
  const [adStatusError, setAdStatusError] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  // Danger-zone confirm text for the site-wide noindex toggle.
  const [noindexConfirm, setNoindexConfirm] = useState('');
  // Read-only context for the previews.
  const [siteName, setSiteName] = useState('NodeKPT');
  const [tagline, setTagline] = useState('');
  const [ogImage, setOgImage] = useState('');

  useEffect(() => {
    let alive = true;
    previewFetch(`${API_BASE}/api/public/branding`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return;
        const b = d?.branding || {};
        setDescId(b['seo.defaultDescription'] || '');
        setDescEn(b['seo.defaultDescription.en'] || '');
        setTwitter(b['seo.twitterHandle'] || '');
        setGsc(b['seo.verification.google'] || '');
        setBing(b['seo.verification.bing'] || '');
        setFb(b['seo.verification.facebook'] || '');
        setBlockAi(!!b['seo.blockAiCrawlers']);
        setNoindex(!!b['seo.noindexSite']);
        setGa4(b['analytics.ga4Id'] || '');
        setGtm(b['analytics.gtmId'] || '');
        setScriptUrl(b['analytics.scriptUrl'] || '');
        setScriptWebsiteId(b['analytics.scriptWebsiteId'] || '');
        setMetaPixel(b['analytics.metaPixelId'] || '');
        setSiteName(b['branding.siteName'] || 'NodeKPT');
        setTagline(b['branding.tagline'] || '');
        setOgImage(b['branding.ogImageUrl'] || b['branding.logoUrl'] || '');
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const loadAdStatus = useCallback(() => api.get('/api/admin/ad-tracking/status')
    .then((s) => { setAdStatus(s); setAdStatusError(''); })
    .catch((e) => setAdStatusError(e?.message || 'Status Meta Pixel gagal dimuat.')), []);

  useEffect(() => { loadAdStatus(); }, [loadAdStatus]);

  async function checkConnection() {
    setChecking(true);
    setCheckResult(null);
    try {
      setCheckResult(await api.post('/api/admin/ad-tracking/check', {}));
    } catch (e) {
      setCheckResult({ ok: false, message: e?.message || 'Gagal menghubungi server.' });
    } finally {
      setChecking(false);
    }
  }

  async function save() {
    // Guard the destructive toggle: turning noindex ON requires typing NOINDEX.
    if (noindex && noindexConfirm.trim().toUpperCase() !== 'NOINDEX') {
      addToast('Ketik NOINDEX di danger zone untuk mengaktifkan noindex situs.', 'error');
      return;
    }
    const pixel = metaPixel.trim();
    if (pixel && !/^[0-9]{10,20}$/.test(pixel)) {
      addToast('Meta Pixel ID harus berupa angka saja (10–20 digit), seperti di Events Manager.', 'error');
      return;
    }
    // Token: a newly typed one replaces the saved one; "Hapus token" clears it; otherwise untouched.
    const tokenValues = metaToken.trim()
      ? { 'analytics.metaCapiToken': metaToken.trim() }
      : (clearToken ? { 'analytics.metaCapiToken': '' } : {});
    setSaving(true);
    try {
      await api.put('/api/admin/settings', {
        values: {
          'analytics.metaPixelId': pixel,
          ...tokenValues,
          'seo.defaultDescription': descId.trim(),
          'seo.defaultDescription.en': descEn.trim(),
          'seo.twitterHandle': twitter.trim().replace(/^@+/, ''),
          'seo.verification.google': gsc.trim(),
          'seo.verification.bing': bing.trim(),
          'seo.verification.facebook': fb.trim(),
          'seo.blockAiCrawlers': blockAi,
          'seo.noindexSite': noindex,
          'analytics.ga4Id': ga4.trim(),
          'analytics.gtmId': gtm.trim(),
          'analytics.scriptUrl': scriptUrl.trim(),
          'analytics.scriptWebsiteId': scriptWebsiteId.trim(),
        },
      });
      addToast('Pengaturan SEO disimpan. Perubahan tayang dalam ~5 menit (cache SSR + CDN).', 'success');
      setMetaToken('');
      setClearToken(false);
      setCheckResult(null);
      loadAdStatus();
    } catch (e) {
      addToast(e?.message || 'Gagal menyimpan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  const titlePreview = tagline ? `${siteName} — ${tagline}` : siteName;
  const descPreview = descId || 'Belum diisi — situs memakai deskripsi bawaan dari kode.';

  if (loading) return <div className={styles.loading}>Memuat…</div>;

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Search size={22} color="#0f766e" /> SEO &amp; Analytics
        </h1>
        <p className={styles.pageSubtitle}>
          Deskripsi meta, kartu sosial, verifikasi, analytics, dan crawling.
        </p>
      </div>

      {noindex && (
        <div style={{ marginBottom: 16, padding: '12px 16px', background: '#b91c1c', color: '#fff', borderRadius: 10, fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={18} />
          Situs sedang di-set NOINDEX — tidak muncul di mesin pencari. Matikan di Crawling → Danger zone begitu selesai migrasi/beta.
        </div>
      )}

      {/* grid-1-sm: on a phone the form and the previews stack (the 380px preview column
          squeezed the form to ~40px and covered it). */}
      <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,380px)', gap: 18, alignItems: 'start' }}>
        {/* ── Editors ─────────────────────────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className={styles.card}>
            <div className={styles.cardTitle}>Deskripsi default</div>
            <p style={help}>
              Dipakai sebagai meta description seluruh situs, plus og:description dan
              twitter:description. Halaman yang punya deskripsi sendiri (produk, blog,
              CMS) tidak terpengaruh.
            </p>

            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="descId">Bahasa Indonesia</label>
              <textarea
                id="descId" rows={3} value={descId} onChange={(e) => setDescId(e.target.value)}
                placeholder="Marketplace cloud, bare metal & proxy di Indonesia…"
                style={{ ...input, resize: 'vertical', minHeight: 72, fontFamily: 'inherit', lineHeight: 1.5 }}
              />
              <CharCount n={descId.length} />
            </div>

            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="descEn">English</label>
              <textarea
                id="descEn" rows={3} value={descEn} onChange={(e) => setDescEn(e.target.value)}
                placeholder="Kosongkan untuk memakai deskripsi Indonesia di kedua bahasa."
                style={{ ...input, resize: 'vertical', minHeight: 72, fontFamily: 'inherit', lineHeight: 1.5 }}
              />
              <CharCount n={descEn.length} />
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>Kartu sosial</div>
            <div style={{ marginTop: 12 }}>
              <label style={label} htmlFor="tw">X / Twitter handle</label>
              <input id="tw" style={input} value={twitter} onChange={(e) => setTwitter(e.target.value)} placeholder="nodekpt" />
              <div style={help}>
                Boleh pakai @ atau tidak. Mengisi <code>twitter:site</code> dan{' '}
                <code>twitter:creator</code> yang saat ini tidak pernah dikirim sama sekali.
              </div>
            </div>
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 12px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
              <Info size={15} color="#64748b" style={{ flexShrink: 0, marginTop: 1 }} />
              <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.5 }}>
                Gambar kartu sosial (OG image), nama situs, logo, kontak, dan social link
                diatur di <b>Branding</b> dan <b>Header &amp; Footer</b> — tidak diduplikasi
                di sini supaya tidak ada dua sumber kebenaran.
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>Verifikasi</div>
            <div style={{ marginTop: 12 }}>
              <label style={label} htmlFor="gsc">Google Search Console</label>
              <input id="gsc" style={input} value={gsc} onChange={(e) => setGsc(e.target.value)} placeholder="abc123DEF456…" />
              <div style={help}>
                Isi <b>kodenya saja</b>, bukan seluruh tag. Ambil di Search Console →
                Settings → Ownership verification → HTML tag, lalu salin nilai{' '}
                <code>content=&quot;…&quot;</code>.
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="bing">Bing Webmaster</label>
              <input id="bing" style={input} value={bing} onChange={(e) => setBing(e.target.value)} placeholder="Nilai meta msvalidate.01" />
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="fb">Facebook domain verification</label>
              <input id="fb" style={input} value={fb} onChange={(e) => setFb(e.target.value)} placeholder="Nilai meta facebook-domain-verification" />
              <div style={help}>Dibutuhkan sebelum menjalankan iklan Meta.</div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>Analytics</div>
            <p style={help}>
              Tag hanya dipasang di halaman publik (beranda, marketplace, keranjang, blog,
              halaman CMS/legal, docs, status). <b>Tidak pernah</b> di /admin, /seller,
              /buyer, /auth (link reset password berisi token), /winstaller, /report, dan
              /onboarding. Meta Pixel punya kartu sendiri di bawah — jangan dipasang lagi
              lewat GTM (setiap event akan terhitung dua kali). Pixel lain (TikTok, Hotjar)
              pasang lewat GTM.
            </p>
            <div style={{ marginTop: 12 }}>
              <label style={label} htmlFor="ga4">Google Analytics 4 (G-…)</label>
              <input id="ga4" style={input} value={ga4} onChange={(e) => setGa4(e.target.value)} placeholder="G-XXXXXXXXXX" />
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="gtm">Google Tag Manager (GTM-…)</label>
              <input id="gtm" style={input} value={gtm} onChange={(e) => setGtm(e.target.value)} placeholder="GTM-XXXXXXX" />
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="scriptUrl">Script kustom (Plausible / Umami)</label>
              <input id="scriptUrl" style={input} value={scriptUrl} onChange={(e) => setScriptUrl(e.target.value)} placeholder="https://plausible.io/js/script.js" />
            </div>
            <div style={{ marginTop: 14 }}>
              <label style={label} htmlFor="scriptWid">data-website-id / data-domain</label>
              <input id="scriptWid" style={input} value={scriptWebsiteId} onChange={(e) => setScriptWebsiteId(e.target.value)} placeholder="nodekpt.com" />
            </div>
          </div>

          <MetaPixelCard
            metaPixel={metaPixel} setMetaPixel={setMetaPixel}
            metaToken={metaToken} setMetaToken={setMetaToken}
            clearToken={clearToken} setClearToken={setClearToken}
            status={adStatus} statusError={adStatusError} onRefresh={loadAdStatus}
            checking={checking} checkResult={checkResult} onCheck={checkConnection}
          />

          <div className={styles.card}>
            <div className={styles.cardTitle}>Crawling</div>
            <ToggleRow
              checked={blockAi}
              onChange={setBlockAi}
              title="Blokir AI crawler"
              desc="Menambah Disallow di robots.txt untuk GPTBot, ClaudeBot, CCBot, Google-Extended, Bytespider, dll. Tidak memengaruhi indexing Google/Bing."
            />

            {/* Danger zone — site-wide noindex. */}
            <div style={{ marginTop: 16, padding: '14px 16px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#b91c1c', textTransform: 'uppercase', letterSpacing: '.05em', display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={15} /> Danger zone
              </div>
              <ToggleRow
                checked={noindex}
                danger
                onChange={(v) => { setNoindex(v); if (!v) setNoindexConfirm(''); }}
                title="Sembunyikan situs dari mesin pencari"
                desc="noindex di SETIAP halaman + Disallow: / di robots.txt. Pakai hanya saat migrasi atau beta privat. JANGAN aktif di produksi."
              />
              {noindex && (
                <div style={{ marginTop: 10 }}>
                  <label style={{ ...label, color: '#b91c1c' }} htmlFor="nxc">
                    Ketik <b>NOINDEX</b> untuk mengonfirmasi
                  </label>
                  <input id="nxc" style={{ ...input, borderColor: '#fca5a5' }} value={noindexConfirm}
                    onChange={(e) => setNoindexConfirm(e.target.value)} placeholder="NOINDEX" />
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
              <Save size={15} style={{ marginRight: 6, verticalAlign: -2 }} />
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
            <a className="btn btn-secondary btn-sm" href="https://search.google.com/test/rich-results?url=https%3A%2F%2Fnodekpt.com" target="_blank" rel="noreferrer">
              Tes Rich Results <ExternalLink size={13} style={{ marginLeft: 4, verticalAlign: -2 }} />
            </a>
            <a className="btn btn-secondary btn-sm" href="/sitemap.xml" target="_blank" rel="noreferrer">
              sitemap.xml
            </a>
          </div>
        </div>

        {/* ── Live previews ───────────────────────────────────────── */}
        <div style={{ position: 'sticky', top: 16, display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className={styles.card}>
            <div className={styles.cardTitle}>Pratinjau hasil Google</div>
            <div style={{ marginTop: 12, fontFamily: 'arial, sans-serif' }}>
              <div style={{ fontSize: 12, color: '#4d5156', marginBottom: 2 }}>nodekpt.com</div>
              <div style={{ fontSize: 20, lineHeight: 1.3, color: '#1a0dab', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {titlePreview}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.58, color: '#4d5156', marginTop: 4, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                {descPreview}
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitle}>Pratinjau kartu share</div>
            <div style={{ marginTop: 12, border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
              <div style={{ aspectRatio: '1.91 / 1', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {ogImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={ogImage.startsWith('http') ? ogImage : `${API_BASE}${ogImage}`} alt="OG preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada OG image</span>
                )}
              </div>
              <div style={{ padding: '10px 12px', background: '#fff' }}>
                <div style={{ fontSize: 11, color: '#8b949e', textTransform: 'uppercase', letterSpacing: '.03em' }}>nodekpt.com</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {titlePreview}
                </div>
                <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {descPreview}
                </div>
              </div>
            </div>
            <div style={help}>
              Begini tampilannya saat link dibagikan di WhatsApp, Facebook, atau X.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A labelled switch row. `danger` tints the active state red. */
function ToggleRow({ checked, onChange, title, desc, danger = false }) {
  const on = danger ? '#dc2626' : '#0f766e';
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginTop: 12 }}>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        style={{ flexShrink: 0, width: 40, height: 23, borderRadius: 999, border: 'none', cursor: 'pointer', padding: 2, background: checked ? on : '#cbd5e1', transition: 'background .15s' }}>
        <span style={{ display: 'block', width: 19, height: 19, borderRadius: '50%', background: '#fff', transform: checked ? 'translateX(17px)' : 'translateX(0)', transition: 'transform .15s' }} />
      </button>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>{title}</div>
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2, lineHeight: 1.5 }}>{desc}</div>
      </div>
    </div>
  );
}

/** Character counter that goes amber past the ideal length and red past the max. */
function CharCount({ n }) {
  const color = n === 0 ? '#94a3b8' : n <= DESC_IDEAL ? '#059669' : n <= DESC_MAX ? '#d97706' : '#dc2626';
  return (
    <div style={{ fontSize: 11.5, fontWeight: 600, color, marginTop: 5, textAlign: 'right' }}>
      {n} / {DESC_IDEAL} karakter{n > DESC_MAX ? ' — kemungkinan terpotong di Google' : ''}
    </div>
  );
}

// ── Meta Pixel card ─────────────────────────────────────────────────────────

const fmtWib = (d) => (d
  ? `${new Date(d).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} WIB`
  : '—');
const fmtRp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const EVENT_LABEL = { Purchase: 'Pembelian', CompleteRegistration: 'Pendaftaran' };
const STATUS_META = {
  SENT: { label: 'Terkirim', fg: '#047857', bg: '#ecfdf5', bd: '#a7f3d0' },
  WAITING: { label: 'Menunggu', fg: '#475569', bg: '#f8fafc', bd: '#e2e8f0' },
  READY: { label: 'Antre kirim', fg: '#b45309', bg: '#fffbeb', bd: '#fde68a' },
  SENDING: { label: 'Sedang dikirim', fg: '#1d4ed8', bg: '#eff6ff', bd: '#bfdbfe' },
  SKIPPED: { label: 'Tidak dikirim', fg: '#64748b', bg: '#f1f5f9', bd: '#e2e8f0' },
  FAILED: { label: 'Gagal', fg: '#b91c1c', bg: '#fef2f2', bd: '#fecaca' },
};
const th = { textAlign: 'left', padding: '7px 8px', fontSize: 11.5, fontWeight: 700, color: '#64748b', borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' };
const td = { padding: '7px 8px', borderBottom: '1px solid #f1f5f9', color: '#334155', verticalAlign: 'top' };
const linkBtn = { background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#0f766e', fontWeight: 600, fontSize: 12, textDecoration: 'underline' };

function Chip({ ok, text }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, background: ok ? '#ecfdf5' : '#f1f5f9', color: ok ? '#047857' : '#475569', border: `1px solid ${ok ? '#a7f3d0' : '#e2e8f0'}` }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: ok ? '#10b981' : '#94a3b8' }} />
      {text}
    </span>
  );
}

function Notice({ tone, text }) {
  const c = tone === 'ok' ? ['#ecfdf5', '#a7f3d0', '#047857'] : tone === 'warn' ? ['#fffbeb', '#fde68a', '#92400e'] : ['#fef2f2', '#fecaca', '#b91c1c'];
  return (
    <div style={{ marginTop: 10, padding: '9px 12px', background: c[0], border: `1px solid ${c[1]}`, borderRadius: 8, color: c[2], fontSize: 12.5, lineHeight: 1.5 }}>{text}</div>
  );
}

function Stat({ title, value, sub }) {
  return (
    <div style={{ padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 8, background: '#fff', minWidth: 0 }}>
      <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>{value}</div>
      {sub && <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function MetaPixelCard({
  metaPixel, setMetaPixel, metaToken, setMetaToken, clearToken, setClearToken,
  status, statusError, onRefresh, checking, checkResult, onCheck,
}) {
  const p = status?.summary?.purchase;
  const r = status?.summary?.registration;
  const unsaved = !!metaToken.trim() || clearToken || metaPixel.trim() !== (status?.pixelId || '');
  const problem = status?.lastProblem;
  const problemThenOk = problem && status?.lastSentAt && new Date(status.lastSentAt) > new Date(problem.at);
  let serverChip = 'Event server: token belum diisi';
  if (status?.serverEvents) serverChip = 'Event server: aktif';
  else if (status?.tokenSet) serverChip = 'Event server: Pixel ID kosong / tidak valid';
  return (
    <div className={styles.card}>
      <div className={styles.cardTitle}>Meta Pixel &amp; Conversions API</div>
      <p style={help}>
        Pixel di browser mencatat kunjungan, lihat produk, pencarian, tambah keranjang, dan mulai
        checkout — hanya di halaman publik. <b>Pembelian</b> (order baru yang sudah lunas dan
        layanannya aktif) dan <b>pendaftaran</b> (email sudah diverifikasi) dikirim dari server,
        jadi tidak hilang karena ad-blocker dan tidak dobel karena refresh. Perpanjangan, top-up,
        add-on, invoice manual, dan order buatan admin tidak pernah dihitung. Nilai pembelian =
        uang yang pasti dibayar (sewa per jam: tarif × jam minimum, tanpa minimum: 1 jam).
      </p>

      {status && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <Chip ok={!!status.pixelIdValid} text={status.pixelIdValid ? 'Pixel browser: terpasang di halaman publik' : 'Pixel browser: belum aktif (Pixel ID kosong)'} />
          <Chip ok={!!status.serverEvents} text={serverChip} />
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <label style={label} htmlFor="metaPixel">Pixel ID (dataset ID)</label>
        <input id="metaPixel" style={input} inputMode="numeric" value={metaPixel}
          onChange={(e) => setMetaPixel(e.target.value.replace(/\s/g, ''))} placeholder="Contoh: 2352671475501840" />
        <div style={help}>Angka saja — Events Manager → pilih pixel/dataset → ID tertulis di bawah namanya.</div>
      </div>

      <div style={{ marginTop: 14 }}>
        <label style={label} htmlFor="metaToken">Token Conversions API</label>
        <input id="metaToken" type="password" autoComplete="new-password" style={input} value={metaToken}
          onChange={(e) => { setMetaToken(e.target.value); if (e.target.value) setClearToken(false); }}
          placeholder={status?.tokenSet ? `Tersimpan (${status.tokenHint}) — isi hanya untuk mengganti` : 'Tempel token di sini'} />
        <div style={help}>
          Events Manager → dataset → Pengaturan → Conversions API → <i>Buat token akses</i>.
          Disimpan terenkripsi dan tidak pernah ditampilkan lagi. Jangan kirim token lewat chat.
          {status?.tokenSet && !metaToken && (
            <>
              {' '}
              {clearToken
                ? <button type="button" onClick={() => setClearToken(false)} style={linkBtn}>Batal hapus</button>
                : <button type="button" onClick={() => setClearToken(true)} style={{ ...linkBtn, color: '#b91c1c' }}>Hapus token</button>}
              {clearToken && <span style={{ color: '#b91c1c' }}> — token dihapus saat Simpan; event server berhenti.</span>}
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCheck} disabled={checking || !status?.serverEvents}>
          <PlugZap size={14} style={{ marginRight: 6, verticalAlign: -2 }} />
          {checking ? 'Mengecek…' : 'Cek koneksi'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh}>
          <RefreshCw size={14} style={{ marginRight: 6, verticalAlign: -2 }} /> Muat ulang status
        </button>
        {unsaved && <span style={{ fontSize: 12, color: '#b45309', fontWeight: 600 }}>Ada perubahan yang belum disimpan.</span>}
      </div>
      {checkResult && <Notice tone={checkResult.ok ? 'ok' : 'bad'} text={checkResult.message} />}
      <div style={help}>Cek koneksi memakai Pixel ID + token yang <b>tersimpan</b>, hanya membaca data pixel di Meta, dan tidak mengirim event.</div>

      {statusError && <Notice tone="bad" text={statusError} />}
      {status && p && r && (
        <>
          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
            <Stat title="Pembelian terkirim" value={p.sent} sub={p.sent ? fmtRp(p.sentValue) : null} />
            <Stat title="Pembelian menunggu" value={p.waiting} sub="belum lunas / belum aktif / antre" />
            <Stat title="Pembelian tidak dikirim" value={p.skipped} sub="batal sebelum aktif, akun admin, dll." />
            <Stat title="Pembelian gagal" value={p.failed} />
            <Stat title="Pendaftaran terkirim" value={r.sent} />
            <Stat title="Pendaftaran menunggu" value={r.waiting} sub="belum verifikasi email" />
          </div>
          <div style={help}>
            Dari checkout &amp; pendaftaran 7 hari terakhir. Terakhir terkirim: {fmtWib(status.lastSentAt)}.
          </div>
          {problem && (
            <Notice
              tone={problem.status === 'FAILED' ? 'bad' : 'warn'}
              text={`Kendala terakhir (${fmtWib(problem.at)}, ${EVENT_LABEL[problem.eventName] || problem.eventName}): ${problem.message}${problemThenOk ? ' — sesudahnya pengiriman berjalan normal.' : ''}`}
            />
          )}

          <div style={{ marginTop: 14, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead>
                <tr>{['Dicatat', 'Jenis', 'Order / akun', 'Nilai', 'Status', 'Keterangan'].map((h) => <th key={h} style={th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {status.recent.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ ...td, color: '#94a3b8', textAlign: 'center' }}>
                      Belum ada event. Event dicatat setelah Pixel ID + token terisi, saat ada checkout atau pendaftaran baru.
                    </td>
                  </tr>
                )}
                {status.recent.map((row) => {
                  const sm = STATUS_META[row.status] || STATUS_META.WAITING;
                  return (
                    <tr key={row.id}>
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>{fmtWib(row.createdAt)}</td>
                      <td style={td}>{EVENT_LABEL[row.eventName] || row.eventName}</td>
                      <td style={{ ...td, wordBreak: 'break-all' }}>{row.orderNumber || row.email || '—'}</td>
                      <td style={{ ...td, whiteSpace: 'nowrap' }}>{row.value != null ? fmtRp(row.value) : '—'}</td>
                      <td style={td}>
                        <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 11.5, fontWeight: 700, color: sm.fg, background: sm.bg, border: `1px solid ${sm.bd}`, whiteSpace: 'nowrap' }}>{sm.label}</span>
                      </td>
                      <td style={{ ...td, color: '#64748b', minWidth: 180 }}>
                        {row.status === 'SENT' ? `Diterima Meta ${fmtWib(row.sentAt)}` : (row.reason || '—')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
