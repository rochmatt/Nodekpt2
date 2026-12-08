'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldAlert, AlertTriangle, Gavel, X, Search, Ban, Power, Trash2, Check, FileText, Paperclip,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import EscapeToClose from '../../components/EscapeToClose';
import { PageSkeleton } from '../../components/Skeleton';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const CATEGORIES = ['SPAM', 'MALWARE', 'PHISHING', 'COPYRIGHT_DMCA', 'FRAUD', 'NETWORK_ABUSE', 'CSAM', 'OTHER'];
const STATUSES = ['NEW', 'INVESTIGATING', 'ACTION_TAKEN', 'DISMISSED', 'INVALID'];

const STATUS_COLOR = {
  NEW: { bg: '#fef9c3', fg: '#a16207' },
  INVESTIGATING: { bg: '#dbeafe', fg: '#1d4ed8' },
  ACTION_TAKEN: { bg: '#dcfce7', fg: '#15803d' },
  DISMISSED: { bg: '#f1f5f9', fg: '#64748b' },
  INVALID: { bg: '#fee2e2', fg: '#b91c1c' },
};
function StatusBadge({ s }) {
  const c = STATUS_COLOR[s] || STATUS_COLOR.NEW;
  return <span style={{ background: c.bg, color: c.fg, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{s.replace(/_/g, ' ')}</span>;
}
function CatBadge({ c }) {
  const danger = c === 'CSAM';
  const dmca = c === 'COPYRIGHT_DMCA';
  return <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 4,
    background: danger ? '#fee2e2' : dmca ? '#fef3c7' : '#f1f5f9', color: danger ? '#b91c1c' : dmca ? '#92400e' : '#475569' }}>{c}</span>;
}
function fmt(d) { return d ? new Date(d).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'; }
function StatCard({ label, value, danger }) {
  return (
    <div className={styles.statCard}>
      <div className={styles.statLabel}>{label}</div>
      <div className={styles.statValue} style={danger && value > 0 ? { color: '#dc2626' } : {}}>{value ?? '—'}</div>
    </div>
  );
}

function AbuseInner() {
  const { addToast } = useToast();
  const sp = useSearchParams();
  const [tab, setTab] = useState(sp.get('tab') === 'appeals' ? 'appeals' : 'reports');
  const [reports, setReports] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [stats, setStats] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: '', category: '', assignedTo: '', search: '' });
  const [detail, setDetail] = useState(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      Object.entries(filter).forEach(([k, v]) => { if (v) qs.set(k, v); });
      const [r, st, ad] = await Promise.all([
        api.get(`/api/admin/abuse/reports?${qs}`),
        api.get('/api/admin/abuse/stats'),
        api.get('/api/admin/abuse/assignees'),
      ]);
      setReports(r.reports || []); setStats(st); setAdmins(ad.admins || []);
    } catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  const loadAppeals = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get('/api/admin/abuse/appeals'); setAppeals(r.appeals || []); }
    catch (e) { addToast(e.message || 'Gagal memuat', 'error'); }
    finally { setLoading(false); }
  }, [addToast]);

  useEffect(() => { if (tab === 'reports') loadReports(); else loadAppeals(); }, [tab, loadReports, loadAppeals]);

  // Auto-open a report when ?ref= is present (from notification deep-link).
  useEffect(() => {
    const ref = sp.get('ref');
    if (ref && reports.length) {
      const match = reports.find((r) => r.referenceCode === ref);
      if (match) openDetail(match.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports]);

  async function openDetail(id) {
    try { const r = await api.get(`/api/admin/abuse/reports/${id}`); setDetail(r.report); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  async function reviewAppeal(id, decision) {
    const note = decision === 'REJECTED' ? prompt('Catatan penolakan (opsional):') ?? '' : '';
    if (decision === 'APPROVED' && !confirm('Setujui banding & buka blokir akun?')) return;
    try {
      await api.put(`/api/admin/abuse/appeals/${id}/review`, { decision, reviewNote: note });
      addToast(decision === 'APPROVED' ? 'Banding disetujui — akun dibuka' : 'Banding ditolak', 'success');
      loadAppeals();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  if (loading && !detail) return <PageSkeleton />;
  const sc = stats?.statusCounts || {};

  return (
    <>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}><ShieldAlert size={20} style={{ verticalAlign: -3 }} /> Abuse & DMCA</h1>
          <p className={styles.pageSubtitle}>Triage laporan penyalahgunaan, ambil tindakan, dan tinjau banding ban.</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, borderBottom: '1px solid #e2e8f0' }}>
        {['reports', 'appeals'].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '8px 16px', border: 'none', background: 'none', cursor: 'pointer', fontWeight: 600,
              color: tab === t ? '#6366f1' : '#64748b', borderBottom: tab === t ? '2px solid #6366f1' : '2px solid transparent' }}>
            {t === 'reports' ? 'Laporan' : 'Banding Ban'}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <>
          <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
            <StatCard label="Baru" value={sc.NEW || 0} />
            <StatCard label="Investigasi" value={sc.INVESTIGATING || 0} />
            <StatCard label="Belum di-assign" value={stats?.unassigned} />
            <StatCard label="DMCA terbuka" value={stats?.dmcaOpen} />
            <StatCard label="CSAM terbuka" value={stats?.csamOpen} danger />
          </div>

          <div className={styles.card} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: '1 1 200px' }}>
                <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input className={styles.searchInput} placeholder="Cari kode / subjek / email" value={filter.search}
                  onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))} style={{ paddingLeft: 30, width: '100%' }} />
              </div>
              <select className={styles.filterSelect} value={filter.status} onChange={(e) => setFilter((f) => ({ ...f, status: e.target.value }))}>
                <option value="">Semua status</option>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
              <select className={styles.filterSelect} value={filter.category} onChange={(e) => setFilter((f) => ({ ...f, category: e.target.value }))}>
                <option value="">Semua kategori</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className={styles.filterSelect} value={filter.assignedTo} onChange={(e) => setFilter((f) => ({ ...f, assignedTo: e.target.value }))}>
                <option value="">Semua assignee</option>
                <option value="unassigned">Belum di-assign</option>
                {admins.map((a) => <option key={a.id} value={a.id}>{a.name || a.email}</option>)}
              </select>
            </div>
          </div>

          {reports.length === 0 ? (
            <div className={styles.card}><div className={styles.emptyState}>
              <div className={styles.emptyIcon}><FileText size={36} /></div>
              <div className={styles.emptyTitle}>Tidak ada laporan</div>
            </div></div>
          ) : (
            <div className={styles.card}>
              <ResponsiveTable
                data={reports}
                rowKey={(r) => r.id}
                onRowClick={(r) => openDetail(r.id)}
                rowStyle={(r) => (r.category === 'CSAM' ? { background: '#fef2f2' } : null)}
                columns={[
                  { key: 'code', header: 'Kode', primary: true, render: (r) => <code style={{ fontSize: 12, fontWeight: 600 }}>{r.referenceCode}</code> },
                  { key: 'status', header: 'Status', mobileHeader: true, render: (r) => <StatusBadge s={r.status} /> },
                  { key: 'category', header: 'Kategori', render: (r) => <CatBadge c={r.category} /> },
                  { key: 'subject', header: 'Subjek', cellStyle: { maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, render: (r) => r.subject },
                  {
                    key: 'target', header: 'Target', cellStyle: { fontSize: 12 },
                    render: (r) => r.targetUser
                      ? <span>{r.targetUser.name}{r.targetUser.isBanned ? ' (banned)' : ''}</span>
                      : <span style={{ color: '#94a3b8' }}>{r.targetUrl || r.targetType}</span>,
                  },
                  { key: 'assignee', header: 'Assignee', cellStyle: { fontSize: 12 }, render: (r) => r.assignedTo?.name || <span style={{ color: '#94a3b8' }}>—</span> },
                  { key: 'date', header: 'Tanggal', cellStyle: { fontSize: 12, color: '#64748b' }, render: (r) => fmt(r.createdAt) },
                ]}
              />
            </div>
          )}
        </>
      )}

      {tab === 'appeals' && (
        appeals.length === 0 ? (
          <div className={styles.card}><div className={styles.emptyState}>
            <div className={styles.emptyIcon}><Gavel size={36} /></div>
            <div className={styles.emptyTitle}>Tidak ada banding</div>
          </div></div>
        ) : (
          <div className={styles.card}>
            <ResponsiveTable
              data={appeals}
              rowKey={(a) => a.id}
              columns={[
                {
                  key: 'user', header: 'User', primary: true,
                  render: (a) => (
                    <>
                      <div style={{ fontWeight: 600 }}>{a.user?.name}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>{a.user?.email}</div>
                    </>
                  ),
                },
                { key: 'status', header: 'Status', mobileHeader: true, render: (a) => <StatusBadge s={a.status === 'PENDING' ? 'NEW' : a.status === 'APPROVED' ? 'ACTION_TAKEN' : 'INVALID'} /> },
                { key: 'banReason', header: 'Alasan ban', cellStyle: { fontSize: 12, maxWidth: 180, color: '#64748b' }, render: (a) => a.user?.banReason || '—' },
                { key: 'appeal', header: 'Banding', cellStyle: { fontSize: 13, maxWidth: 280 }, render: (a) => a.reason },
                { key: 'date', header: 'Tanggal', cellStyle: { fontSize: 12, color: '#64748b' }, render: (a) => fmt(a.createdAt) },
                {
                  key: 'action', header: 'Aksi', mobileFullWidth: true,
                  render: (a) => a.status === 'PENDING' ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={() => reviewAppeal(a.id, 'APPROVED')} title="Setujui (unban)"><Check size={13} /></button>
                      <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => reviewAppeal(a.id, 'REJECTED')} title="Tolak"><X size={13} /></button>
                    </div>
                  ) : (
                    <span style={{ fontSize: 12, color: '#64748b' }}>{a.reviewedBy?.name ? `oleh ${a.reviewedBy.name}` : '—'}</span>
                  ),
                },
              ]}
            />
          </div>
        )
      )}

      {detail && (
        <ReportDetail
          report={detail}
          admins={admins}
          onClose={() => setDetail(null)}
          onChanged={() => { openDetail(detail.id); loadReports(); }}
        />
      )}
    </>
  );
}

function ReportDetail({ report, admins, onClose, onChanged }) {
  const { addToast } = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function call(fn) {
    setBusy(true);
    try { await fn(); onChanged(); }
    catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }
  const assign = (id) => call(() => api.put(`/api/admin/abuse/reports/${report.id}/assign`, { assigneeId: id || null }).then(() => addToast('Assignee diperbarui', 'success')));
  const setStatus = (status) => call(() => api.put(`/api/admin/abuse/reports/${report.id}/status`, { status }).then(() => addToast('Status diperbarui', 'success')));
  const addNote = () => { if (!note.trim()) return; call(() => api.post(`/api/admin/abuse/reports/${report.id}/note`, { body: note }).then(() => { setNote(''); addToast('Catatan ditambahkan', 'success'); })); };
  async function takeAction(action, label) {
    const reason = prompt(`Alasan untuk "${label}":`) || '';
    if (action !== 'dismiss' && !confirm(`Konfirmasi: ${label}?`)) return;
    call(() => api.post(`/api/admin/abuse/reports/${report.id}/action`, { action, reason }).then((r) => addToast(r.actionDesc || 'Tindakan diterapkan', 'success')));
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end' }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)', height: '100%', background: '#fff', overflowY: 'auto', boxShadow: '-10px 0 40px rgba(0,0,0,.2)' }}>
        <div style={{ position: 'sticky', top: 0, background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 1 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <code style={{ fontWeight: 700 }}>{report.referenceCode}</code>
            <CatBadge c={report.category} /> <StatusBadge s={report.status} />
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}><X size={20} /></button>
        </div>

        <div style={{ padding: 20 }}>
          <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>{report.subject}</h2>
          <p style={{ whiteSpace: 'pre-wrap', color: '#334155', fontSize: 14 }}>{report.description}</p>

          {/* Target */}
          <Section title="Target">
            <div style={{ fontSize: 13 }}>
              <div>Tipe: <strong>{report.targetType}</strong></div>
              {report.targetUrl && <div>Lokasi: <code>{report.targetUrl}</code></div>}
              {report.targetUser && (
                <div style={{ marginTop: 4 }}>
                  User: <Link href={`/admin/users?search=${report.targetUser.email}`} style={{ color: '#6366f1' }}>{report.targetUser.name}</Link>
                  {report.targetUser.isBanned && <span style={{ color: '#b91c1c', marginLeft: 6 }}>● banned</span>}
                </div>
              )}
            </div>
          </Section>

          {/* DMCA */}
          {report.category === 'COPYRIGHT_DMCA' && (
            <Section title="Informasi DMCA">
              <div style={{ fontSize: 13, lineHeight: 1.7 }}>
                <div>Pemilik: <strong>{report.dmcaCopyrightOwner || '—'}</strong></div>
                <div>Karya: {report.dmcaWorkDescription || '—'}</div>
                <div>Tanda tangan: <em>{report.dmcaSignature || '—'}</em></div>
                <div>Sumpah: {report.dmcaSwornStatement ? <span style={{ color: '#15803d' }}>✓ disetujui</span> : <span style={{ color: '#b91c1c' }}>✗</span>}</div>
              </div>
            </Section>
          )}

          {/* Evidence */}
          {(report.evidenceUrls?.length > 0 || report.attachments?.length > 0) && (
            <Section title="Bukti">
              {report.evidenceUrls?.map((u, i) => (
                <div key={i}><a href={u} target="_blank" rel="noopener noreferrer" style={{ color: '#6366f1', fontSize: 13, wordBreak: 'break-all' }}>{u}</a></div>
              ))}
              {report.attachments?.map((f, i) => (
                <div key={i}><a href={`${API_BASE}/api/admin/abuse/attachments/${f}`} target="_blank" rel="noopener noreferrer" style={{ color: '#6366f1', fontSize: 13 }}>
                  <Paperclip size={12} style={{ verticalAlign: -2 }} /> Lampiran {i + 1}
                </a></div>
              ))}
            </Section>
          )}

          {/* Reporter */}
          <Section title="Pelapor">
            <div style={{ fontSize: 13 }}>
              {report.reporter ? <div>Akun: {report.reporter.name}</div> : <div style={{ color: '#64748b' }}>Anonim / publik</div>}
              <div>Nama: {report.reporterName}</div>
              <div>Email: {report.reporterEmail}</div>
              {report.reporterPhone && <div>Telp: {report.reporterPhone}</div>}
            </div>
          </Section>

          {/* Controls */}
          <Section title="Triage">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
              <select className={styles.filterSelect} value={report.assignedToId || ''} onChange={(e) => assign(e.target.value)} disabled={busy}>
                <option value="">— Assignee —</option>
                {admins.map((a) => <option key={a.id} value={a.id}>{a.name || a.email}</option>)}
              </select>
              <select className={styles.filterSelect} value={report.status} onChange={(e) => setStatus(e.target.value)} disabled={busy}>
                {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {report.targetUserId && (
                <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} disabled={busy} onClick={() => takeAction('ban_user', 'Ban user')}><Ban size={13} /> Ban user</button>
              )}
              {report.targetType === 'VPS' && report.targetId && (
                <button className={styles.actionBtn} disabled={busy} onClick={() => takeAction('suspend_vps', 'Suspend VPS')}><Power size={13} /> Suspend VPS</button>
              )}
              {report.targetType === 'PACKAGE' && report.targetId && (
                <button className={styles.actionBtn} disabled={busy} onClick={() => takeAction('takedown_package', 'Takedown paket')}><Trash2 size={13} /> Takedown</button>
              )}
            </div>
            {report.actionTaken && <div style={{ marginTop: 8, fontSize: 12, color: '#15803d' }}>Tindakan: {report.actionTaken}</div>}
          </Section>

          {/* Internal notes */}
          <Section title={`Catatan internal (${report.notes?.length || 0})`}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <input className={styles.searchInput} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tambah catatan…" style={{ flex: 1 }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) addNote(); }} />
              <button className={`${styles.actionBtn} ${styles.actionBtnSuccess}`} onClick={addNote} disabled={busy}>Tambah</button>
            </div>
            {(report.notes || []).map((n) => (
              <div key={n.id} style={{ background: '#f8fafc', borderRadius: 8, padding: 10, marginBottom: 6 }}>
                <div style={{ fontSize: 12, color: '#64748b' }}>{n.author?.name} · {fmt(n.createdAt)}</div>
                <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{n.body}</div>
              </div>
            ))}
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: '#94a3b8' }}>{title}</h3>
      {children}
    </div>
  );
}

export default function AdminAbusePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AbuseInner />
    </Suspense>
  );
}
