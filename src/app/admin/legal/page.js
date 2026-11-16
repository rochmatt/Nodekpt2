'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Scale, Plus, Eye, Send, Archive, FileText, X, Users, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import LegalRenderer from '../../components/LegalRenderer';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import { PageSkeleton } from '../../components/Skeleton';

const KINDS = ['TOS', 'PRIVACY', 'REFUND', 'OTHER'];
const STATUSES = ['DRAFT', 'PUBLISHED', 'RETIRED'];

function fmt(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function StatusBadge({ status, isCurrent }) {
  const map = {
    DRAFT:     { bg: '#fef3c7', fg: '#92400e', label: 'DRAFT' },
    PUBLISHED: isCurrent
      ? { bg: '#dcfce7', fg: '#166534', label: 'CURRENT' }
      : { bg: '#e0e7ff', fg: '#3730a3', label: 'PUBLISHED' },
    RETIRED:   { bg: '#f1f5f9', fg: '#64748b', label: 'RETIRED' },
  };
  const c = map[status] || map.DRAFT;
  return <span style={{ background: c.bg, color: c.fg, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{c.label}</span>;
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 1000,
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '4vh 16px', overflowY: 'auto' }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, width: '100%',
        maxWidth: wide ? 880 : 560, boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px',
          borderBottom: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}><X size={18} /></button>
        </div>
        <div style={{ padding: 20 }}>{children}</div>
      </div>
    </div>
  );
}

export default function AdminLegalPage() {
  const { addToast } = useToast();
  const [docs, setDocs] = useState([]);
  const [filter, setFilter] = useState({ kind: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // doc object or {} for new
  const [previewing, setPreviewing] = useState(null);
  const [showAcceptances, setShowAcceptances] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter.kind) qs.set('kind', filter.kind);
      if (filter.status) qs.set('status', filter.status);
      const r = await api.get(`/api/admin/legal?${qs}`);
      setDocs(r.documents || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { load(); }, [load]);

  async function publish(d) {
    const enforced = ['TOS', 'PRIVACY'].includes(d.kind);
    const msg = `Publish ${d.title} v${d.version}?` +
      (enforced ? '\n\nIni akan memaksa SEMUA user untuk re-accept dokumen pada login berikutnya.' : '');
    if (!confirm(msg)) return;
    try { await api.post(`/api/admin/legal/${d.id}/publish`); addToast('Dokumen di-publish', 'success'); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  async function retire(d) {
    if (!confirm(`Retire ${d.title} v${d.version}? Dokumen disembunyikan dari user tapi tetap tersimpan untuk audit.`)) return;
    try { await api.post(`/api/admin/legal/${d.id}/retire`); addToast('Dokumen retired', 'success'); load(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  if (loading) return <PageSkeleton />;

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}><Scale size={20} style={{ verticalAlign: -3 }} /> Legal Documents</h1>
          <p className={styles.pageSubtitle}>
            Kelola versi ToS, Privacy, Refund. Publishing versi baru memaksa user re-accept. Versi lama tersimpan untuk audit.
          </p>
        </div>
        <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => setEditing({ kind: 'TOS', slug: '', version: '', title: '', body: '', changeSummary: '', effectiveAt: '' })}>
          <Plus size={15} /> Draft baru
        </button>
      </div>

      <div className={styles.card} style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select className={styles.filterSelect} value={filter.kind} onChange={(e) => setFilter((f) => ({ ...f, kind: e.target.value }))}>
            <option value="">Semua jenis</option>
            {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <select className={styles.filterSelect} value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
            <option value="">Semua status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {docs.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}><FileText size={36} /></div>
            <div className={styles.emptyTitle}>Belum ada dokumen</div>
            <div className={styles.emptyDesc}>Buat draft pertama untuk mulai. Klik "Draft baru".</div>
          </div>
        </div>
      ) : (
        <div className={styles.card}>
          <ResponsiveTable
            data={docs}
            rowKey={(d) => d.id}
            columns={[
              {
                key: 'title', header: 'Judul · Slug', primary: true,
                render: (d) => (
                  <>
                    <div style={{ fontWeight: 600 }}>{d.title}</div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>/{d.slug}</div>
                  </>
                ),
              },
              { key: 'status', header: 'Status', mobileHeader: true, render: (d) => <StatusBadge status={d.status} isCurrent={d.isCurrent} /> },
              { key: 'kind', header: 'Jenis', cellStyle: { fontWeight: 700, fontSize: 12 }, render: (d) => d.kind },
              { key: 'version', header: 'Versi', cellStyle: { fontFamily: 'monospace', fontSize: 12 }, render: (d) => d.version },
              {
                key: 'acceptances', header: 'Acceptances', cellStyle: { fontSize: 12 },
                render: (d) => (
                  <button onClick={() => setShowAcceptances(d)} style={{ color: '#6366f1', border: 'none', background: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
                    <Users size={12} style={{ verticalAlign: -2 }} /> {d.acceptanceCount}
                  </button>
                ),
              },
              { key: 'published', header: 'Published', cellStyle: { fontSize: 12, color: '#64748b' }, render: (d) => fmt(d.publishedAt) },
              { key: 'effective', header: 'Effective', cellStyle: { fontSize: 12, color: '#64748b' }, render: (d) => d.effectiveAt ? fmt(d.effectiveAt) : '—' },
              {
                key: 'action', header: 'Aksi', mobileFullWidth: true, cellStyle: { display: 'flex', gap: 4, flexWrap: 'wrap' },
                render: (d) => (
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button className={styles.actionBtn} onClick={() => setPreviewing(d)} title="Preview"><Eye size={13} /></button>
                    {d.status === 'DRAFT' && (
                      <>
                        <button className={styles.actionBtn} onClick={async () => {
                          try { const r = await api.get(`/api/admin/legal/${d.id}`); setEditing(r.document); }
                          catch (e) { addToast(e.message, 'error'); }
                        }}>Edit</button>
                        <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => publish(d)} title="Publish"><Send size={13} /></button>
                      </>
                    )}
                    {d.status === 'PUBLISHED' && !d.isCurrent && (
                      <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => retire(d)} title="Retire"><Archive size={13} /></button>
                    )}
                    {d.status === 'PUBLISHED' && d.isCurrent && (
                      <span style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', padding: '4px 6px' }}>(publish versi baru untuk ganti)</span>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {editing && (
        <DraftEditor
          doc={editing}
          onSaved={() => { setEditing(null); load(); }}
          onClose={() => setEditing(null)}
        />
      )}
      {previewing && (
        <Modal title={`Preview: ${previewing.title} v${previewing.version}`} onClose={() => setPreviewing(null)} wide>
          <PreviewBody id={previewing.id} />
        </Modal>
      )}
      {showAcceptances && (
        <Modal title={`Acceptances — ${showAcceptances.title} v${showAcceptances.version}`} onClose={() => setShowAcceptances(null)} wide>
          <AcceptancesLog docId={showAcceptances.id} />
        </Modal>
      )}
    </>
  );
}

// ---------------- Editor modal ----------------
function DraftEditor({ doc, onSaved, onClose }) {
  const { addToast } = useToast();
  const isEdit = !!doc.id;
  const [draft, setDraft] = useState({
    kind: doc.kind || 'TOS',
    slug: doc.slug || '',
    version: doc.version || '',
    title: doc.title || '',
    body: doc.body || '',
    changeSummary: doc.changeSummary || '',
    effectiveAt: doc.effectiveAt ? new Date(doc.effectiveAt).toISOString().slice(0, 10) : '',
  });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!draft.title.trim() || !draft.body.trim() || !draft.version.trim() || !draft.slug.trim()) {
      addToast('Semua field wajib diisi', 'error'); return;
    }
    setBusy(true);
    try {
      const payload = {
        kind: draft.kind, slug: draft.slug.trim(), version: draft.version.trim(),
        title: draft.title.trim(), body: draft.body,
        changeSummary: draft.changeSummary || null,
        effectiveAt: draft.effectiveAt || null,
      };
      if (isEdit) await api.put(`/api/admin/legal/${doc.id}`, payload);
      else await api.post('/api/admin/legal', payload);
      addToast(isEdit ? 'Draft tersimpan' : 'Draft dibuat', 'success');
      onSaved();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={isEdit ? `Edit Draft — ${doc.title}` : 'Buat Draft Baru'} onClose={onClose} wide>
      <form onSubmit={submit}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Jenis</label>
            <select className={styles.filterSelect} value={draft.kind} disabled={isEdit}
              onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
              style={{ width: '100%', marginTop: 4 }}>
              {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Slug</label>
            <input className={styles.searchInput} value={draft.slug} disabled={isEdit}
              onChange={(e) => setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
              placeholder="tos, privacy, refund-policy" style={{ width: '100%', marginTop: 4 }} />
          </div>
          <div>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Versi</label>
            <input className={styles.searchInput} value={draft.version}
              onChange={(e) => setDraft({ ...draft, version: e.target.value })}
              placeholder="1.0 atau 2026-06-10" style={{ width: '100%', marginTop: 4 }} />
          </div>
        </div>

        <label style={{ fontSize: 13, fontWeight: 600 }}>Judul</label>
        <input className={styles.searchInput} value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Syarat & Ketentuan" style={{ width: '100%', marginTop: 4, marginBottom: 12 }} />

        <label style={{ fontSize: 13, fontWeight: 600 }}>Ringkasan perubahan (opsional)</label>
        <input className={styles.searchInput} value={draft.changeSummary}
          onChange={(e) => setDraft({ ...draft, changeSummary: e.target.value })}
          placeholder="Apa yang berubah dari versi sebelumnya" style={{ width: '100%', marginTop: 4, marginBottom: 12 }} />

        <label style={{ fontSize: 13, fontWeight: 600 }}>Tanggal efektif (opsional — kosong = langsung)</label>
        <input type="date" className={styles.searchInput} value={draft.effectiveAt}
          onChange={(e) => setDraft({ ...draft, effectiveAt: e.target.value })}
          style={{ width: 220, marginTop: 4, marginBottom: 12 }} />

        <label style={{ fontSize: 13, fontWeight: 600 }}>Body (Markdown sederhana)</label>
        <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>
          Didukung: <code># H1</code>, <code>## H2</code>, <code>**bold**</code>, <code>*italic*</code>, <code>`code`</code>, <code>- list</code>, <code>1. list</code>, <code>[link](https://…)</code>
        </div>
        <textarea
          rows={14}
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
          style={{ width: '100%', resize: 'vertical', border: '1px solid #e2e8f0', borderRadius: 6, padding: 10,
            fontSize: 13, fontFamily: 'monospace', marginBottom: 14 }}
        />

        <div className={styles.formActions}>
          <button type="button" className={styles.actionBtn} onClick={onClose}>Batal</button>
          <button type="submit" className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} disabled={busy}>{busy ? 'Menyimpan…' : (isEdit ? 'Simpan' : 'Buat Draft')}</button>
        </div>
      </form>
    </Modal>
  );
}

// ---------------- Preview body ----------------
function PreviewBody({ id }) {
  const [doc, setDoc] = useState(null);
  useEffect(() => {
    api.get(`/api/admin/legal/${id}`).then((r) => setDoc(r.document)).catch(() => setDoc({}));
  }, [id]);
  if (!doc) return <div style={{ padding: 20 }}>Memuat…</div>;
  return <LegalRenderer body={doc.body} />;
}

// ---------------- Acceptances log ----------------
function AcceptancesLog({ docId }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get(`/api/admin/legal/${docId}/acceptances?limit=100`).then(setData).catch(() => setData({ acceptances: [], total: 0 }));
  }, [docId]);
  if (!data) return <div>Memuat…</div>;
  return (
    <div>
      <div style={{ fontSize: 13, color: '#64748b', marginBottom: 12 }}>
        <Users size={14} style={{ verticalAlign: -2 }} /> {data.total} acceptance dicatat.
      </div>
      {data.acceptances.length === 0 ? (
        <div style={{ color: '#64748b', padding: 20, textAlign: 'center' }}>Belum ada acceptance.</div>
      ) : (
        <ResponsiveTable
          data={data.acceptances}
          rowKey={(a) => a.id}
          columns={[
            {
              key: 'user', header: 'User', primary: true,
              render: (a) => (
                <>
                  <div style={{ fontWeight: 600 }}>{a.user?.name || '—'}</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>{a.user?.email}</div>
                </>
              ),
            },
            { key: 'role', header: 'Role', cellStyle: { fontSize: 12 }, render: (a) => a.user?.role },
            { key: 'time', header: 'Waktu', cellStyle: { fontSize: 12 }, render: (a) => fmt(a.acceptedAt) },
            { key: 'ip', header: 'IP', cellStyle: { fontSize: 11, fontFamily: 'monospace' }, render: (a) => a.ipAddress || '—' },
            { key: 'source', header: 'Source', cellStyle: { fontSize: 12 }, render: (a) => a.source || '—' },
          ]}
        />
      )}
    </div>
  );
}
