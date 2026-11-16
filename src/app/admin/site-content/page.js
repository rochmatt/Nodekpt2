'use client';
import { previewFetch } from '@/preview/api.mjs';


/**
 * Header & Footer editor. Edits the public `site.*` settings that drive the
 * landing chrome (nav, footer columns, contact, social, copyright). Reads
 * current values from /api/public/branding, saves via PUT /api/admin/settings.
 */

import { useEffect, useState } from 'react';
import { Layout, Plus, Trash2, ArrowUp, ArrowDown, Save, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import {
  DEFAULT_NAV, DEFAULT_FOOTER_COLUMNS, DEFAULT_FOOTER_DESC, DEFAULT_CONTACT, DEFAULT_COPYRIGHT,
} from '../../lib/siteContent';
import MenuBuilder from '../../components/MenuBuilder';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const API_BASE = '';

function move(arr, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const next = arr.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export default function SiteContentPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const [nav, setNav] = useState([]);
  const [columns, setColumns] = useState([]);
  const [footerDesc, setFooterDesc] = useState('');
  const [contact, setContact] = useState({ email: '', phone: '', address: '', bankName: '', bankAccountName: '', bankAccountNumber: '' });
  const [social, setSocial] = useState([]);
  const [copyright, setCopyright] = useState('');
  const [pages, setPages] = useState([]);
  const [posts, setPosts] = useState([]);
  const [annc, setAnnc] = useState({ enabled: false, text: '', type: 'info', link: '', linkLabel: 'Selengkapnya', audience: 'all', promoCode: '' });

  useEffect(() => {
    // Sources for the menu builder (published pages + posts).
    api.get('/api/pages').then((d) => setPages(d.pages || [])).catch(() => {});
    api.get('/api/blog?limit=100').then((d) => setPosts(d.posts || [])).catch(() => {});
    previewFetch(`${API_BASE}/api/public/branding`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        const b = d.branding || {};
        setNav(Array.isArray(b['site.nav']) && b['site.nav'].length ? b['site.nav'] : DEFAULT_NAV);
        setColumns(Array.isArray(b['site.footerColumns']) && b['site.footerColumns'].length ? b['site.footerColumns'] : DEFAULT_FOOTER_COLUMNS);
        setFooterDesc(b['site.footerDesc'] || DEFAULT_FOOTER_DESC);
        setContact({
          email: b['site.contactEmail'] || DEFAULT_CONTACT.email,
          phone: b['site.contactPhone'] || DEFAULT_CONTACT.phone,
          address: b['site.contactAddress'] || DEFAULT_CONTACT.address,
          bankName: b['site.bankName'] || '',
          bankAccountName: b['site.bankAccountName'] || '',
          bankAccountNumber: b['site.bankAccountNumber'] || '',
        });
        setSocial(Array.isArray(b['site.social']) ? b['site.social'] : []);
        setCopyright(b['site.copyright'] || DEFAULT_COPYRIGHT);
        setAnnc({
          enabled: !!b['site.announcement.enabled'],
          text: b['site.announcement.text'] || '',
          type: b['site.announcement.type'] || 'info',
          link: b['site.announcement.link'] || '',
          linkLabel: b['site.announcement.linkLabel'] || 'Selengkapnya',
          audience: b['site.announcement.audience'] || 'all',
          promoCode: b['site.announcement.promoCode'] || '',
        });
      })
      .catch(() => addToast('Gagal memuat', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  async function save() {
    setSaving(true);
    try {
      await api.put('/api/admin/settings', {
        values: {
          'site.nav': nav.filter((n) => n.label && n.href),
          'site.footerColumns': columns
            .map((c) => ({ title: c.title, links: (c.links || []).filter((l) => l.label && l.href) }))
            .filter((c) => c.title || c.links.length),
          'site.footerDesc': footerDesc,
          'site.contactEmail': contact.email,
          'site.contactPhone': contact.phone,
          'site.contactAddress': contact.address,
          'site.bankName': contact.bankName,
          'site.bankAccountName': contact.bankAccountName,
          'site.bankAccountNumber': contact.bankAccountNumber,
          'site.social': social.filter((s) => s.label && s.url),
          'site.copyright': copyright,
          'site.announcement.enabled': annc.enabled,
          'site.announcement.text': annc.text,
          'site.announcement.type': annc.type,
          'site.announcement.link': annc.link,
          'site.announcement.linkLabel': annc.linkLabel,
          'site.announcement.audience': annc.audience,
          'site.announcement.promoCode': annc.promoCode,
        },
      });
      addToast('Header & footer disimpan. Refresh halaman depan untuk lihat.', 'success');
    } catch (e) {
      addToast(e.message || 'Gagal menyimpan', 'error');
    } finally { setSaving(false); }
  }

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Layout size={24} color="#0d9488" /> Header & Footer
        </h1>
        <p className={styles.pageSubtitle}>Edit menu navigasi, kolom footer, kontak, sosial media, dan copyright halaman depan.</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 5, background: 'var(--bg-primary,#f8fafc)', padding: '4px 0' }}>
        <button className="btn btn-primary" onClick={save} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Save size={15} /> {saving ? 'Menyimpan…' : 'Simpan Semua'}
        </button>
        <a href="/" target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ExternalLink size={14} /> Lihat halaman depan
        </a>
      </div>

      {/* ── Pemberitahuan (announcement banner) ── */}
      <Card title="Pemberitahuan / Announcement">
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer', marginBottom: 12 }}>
          <input type="checkbox" checked={annc.enabled} onChange={(e) => setAnnc({ ...annc, enabled: e.target.checked })} />
          Tampilkan pemberitahuan
        </label>
        <Row label="Teks pemberitahuan">
          <textarea className="form-input" value={annc.text} onChange={(e) => setAnnc({ ...annc, text: e.target.value })} rows={2}
            placeholder="mis. Promo akhir tahun! Diskon 20% semua paket VPS." style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical' }} />
        </Row>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <Row label="Tipe / warna">
            <select className="form-input" value={annc.type} onChange={(e) => setAnnc({ ...annc, type: e.target.value })} style={{ width: '100%' }}>
              <option value="info">Info (teal)</option>
              <option value="warning">Warning (kuning)</option>
              <option value="success">Sukses (hijau)</option>
            </select>
          </Row>
          <Row label="Tampil di">
            <select className="form-input" value={annc.audience} onChange={(e) => setAnnc({ ...annc, audience: e.target.value })} style={{ width: '100%' }}>
              <option value="all">Semua (depan + dashboard)</option>
              <option value="public">Halaman depan saja</option>
              <option value="dashboard">User login saja</option>
            </select>
          </Row>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginTop: 12 }}>
          <Row label="Link (opsional)">
            <input className="form-input" value={annc.link} onChange={(e) => setAnnc({ ...annc, link: e.target.value })} placeholder="/blog/promo atau https://…" style={{ width: '100%' }} />
          </Row>
          <Row label="Teks tombol link">
            <input className="form-input" value={annc.linkLabel} onChange={(e) => setAnnc({ ...annc, linkLabel: e.target.value })} placeholder="Selengkapnya" style={{ width: '100%' }} />
          </Row>
        </div>
        <div style={{ marginTop: 12 }}>
          <Row label="Kode promo (opsional)">
            <input className="form-input" value={annc.promoCode}
              onChange={(e) => setAnnc({ ...annc, promoCode: e.target.value.toUpperCase() })}
              placeholder="mis. HEMAT20" style={{ width: '100%', fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' }} />
          </Row>
          <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 6 }}>
            Jika diisi, banner menampilkan chip kode promo yang bisa di-klik pengunjung untuk menyalin ke clipboard.
          </p>
        </div>
        <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 10 }}>
          Banner bisa ditutup pengunjung; mengubah teks atau kode akan memunculkannya lagi untuk semua orang.
        </p>
      </Card>

      {/* ── Header nav (WordPress-style menu builder) ── */}
      <Card title="Menu Navigasi Header">
        <MenuBuilder value={nav} onChange={setNav} pages={pages} posts={posts} />
      </Card>

      {/* ── Footer brand desc ── */}
      <Card title="Deskripsi Footer (brand)">
        <textarea className="form-input" value={footerDesc} onChange={(e) => setFooterDesc(e.target.value)} rows={2} style={{ resize: 'vertical', width: '100%' }} />
      </Card>

      {/* ── Footer columns ── */}
      <Card title="Kolom Footer">
        {columns.map((col, ci) => (
          <div key={ci} style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
              <input className="form-input" value={col.title} placeholder="Judul kolom"
                onChange={(e) => setColumns((cs) => cs.map((c, i) => i === ci ? { ...c, title: e.target.value } : c))}
                style={{ fontWeight: 700, flex: 1, minWidth: 0 }} />
              <IconBtn title="Naik" onClick={() => setColumns((cs) => move(cs, ci, -1))}><ArrowUp size={14} /></IconBtn>
              <IconBtn title="Turun" onClick={() => setColumns((cs) => move(cs, ci, 1))}><ArrowDown size={14} /></IconBtn>
              <IconBtn title="Hapus kolom" danger onClick={() => setColumns((cs) => cs.filter((_, i) => i !== ci))}><Trash2 size={14} /></IconBtn>
            </div>
            <LinkListEditor
              items={col.links || []}
              onChange={(links) => setColumns((cs) => cs.map((c, i) => i === ci ? { ...c, links } : c))}
              addLabel="+ Tambah link"
              compact
            />
          </div>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setColumns((cs) => [...cs, { title: 'Kolom Baru', links: [] }])}>
          <Plus size={14} /> Tambah Kolom
        </button>
      </Card>

      {/* ── Contact ── */}
      <Card title="Kontak Footer">
        <Row label="Email"><input className="form-input" value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} /></Row>
        <Row label="Telepon"><input className="form-input" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Row>
        <Row label="Alamat"><textarea className="form-input" value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} rows={2} style={{ resize: 'vertical' }} /></Row>
      </Card>

      {/* ── Bank account (shown on the invoice "Dibayarkan Kepada" block) ── */}
      <Card title="Rekening Bank (Invoice)">
        <Row label="Bank"><input className="form-input" value={contact.bankName} onChange={(e) => setContact({ ...contact, bankName: e.target.value })} placeholder="mis. Bank BCA" /></Row>
        <Row label="Atas Nama"><input className="form-input" value={contact.bankAccountName} onChange={(e) => setContact({ ...contact, bankAccountName: e.target.value })} placeholder="mis. PT Cloud Teknologi Nusantara" /></Row>
        <Row label="No. Rekening"><input className="form-input" value={contact.bankAccountNumber} onChange={(e) => setContact({ ...contact, bankAccountNumber: e.target.value })} placeholder="mis. 1848000778" /></Row>
      </Card>

      {/* ── Social ── */}
      <Card title="Sosial Media">
        {social.map((s, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <input className="form-input" placeholder="Label (mis. Instagram)" value={s.label} onChange={(e) => setSocial((ss) => ss.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} style={{ flex: 1, minWidth: 120 }} />
            <input className="form-input" placeholder="https://..." value={s.url} onChange={(e) => setSocial((ss) => ss.map((x, j) => j === i ? { ...x, url: e.target.value } : x))} style={{ flex: 2 }} />
            <IconBtn title="Hapus" danger onClick={() => setSocial((ss) => ss.filter((_, j) => j !== i))}><Trash2 size={14} /></IconBtn>
          </div>
        ))}
        <button className="btn btn-secondary btn-sm" onClick={() => setSocial((ss) => [...ss, { label: '', url: '' }])}>
          <Plus size={14} /> Tambah Sosial
        </button>
      </Card>

      {/* ── Copyright ── */}
      <Card title="Copyright">
        <input className="form-input" value={copyright} onChange={(e) => setCopyright(e.target.value)} />
      </Card>

      <div style={{ marginTop: 16 }}>
        <button className="btn btn-primary" onClick={save} disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Save size={15} /> {saving ? 'Menyimpan…' : 'Simpan Semua'}
        </button>
      </div>

      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12 }}>
        Halaman CMS yang ditandai "Tampilkan di footer" otomatis muncul sebagai kolom tersendiri — atur di menu Halaman.
      </p>
    </>
  );
}

function Card({ title, children }) {
  return (
    <div className={styles.card} style={{ marginBottom: 16 }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>{title}</h3>
      {children}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label className="form-label" style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600, color: '#334155' }}>{label}</label>
      {children}
    </div>
  );
}

function IconBtn({ children, onClick, title, danger }) {
  return (
    <button type="button" onClick={onClick} title={title}
      style={{ flexShrink: 0, width: 34, height: 34, borderRadius: 8, border: '1px solid #e2e8f0', background: danger ? '#fee2e2' : '#fff', color: danger ? '#991b1b' : '#475569', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </button>
  );
}

/** Reusable editor for an array of { label, href }. */
function LinkListEditor({ items, onChange, addLabel, compact }) {
  const set = (i, patch) => onChange(items.map((it, j) => j === i ? { ...it, ...patch } : it));
  return (
    <div>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
          <input className="form-input" placeholder="Label" value={it.label || ''} onChange={(e) => set(i, { label: e.target.value })} style={{ flex: 1, minWidth: 120, ...(compact ? { padding: '7px 10px', fontSize: 13 } : {}) }} />
          <input className="form-input" placeholder="/path atau https://…" value={it.href || ''} onChange={(e) => set(i, { href: e.target.value })} style={{ flex: 1.4, fontFamily: 'var(--font-mono)', fontSize: 12.5, ...(compact ? { padding: '7px 10px' } : {}) }} />
          <IconBtn title="Naik" onClick={() => onChange(move(items, i, -1))}><ArrowUp size={14} /></IconBtn>
          <IconBtn title="Turun" onClick={() => onChange(move(items, i, 1))}><ArrowDown size={14} /></IconBtn>
          <IconBtn title="Hapus" danger onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></IconBtn>
        </div>
      ))}
      <button className="btn btn-secondary btn-sm" onClick={() => onChange([...items, { label: '', href: '' }])}>
        {addLabel || '+ Tambah'}
      </button>
    </div>
  );
}
