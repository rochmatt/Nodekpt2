'use client';

/**
 * Admin → AI Assistant (Claude API). Tabs:
 *   Ringkasan       — status, this month's spend vs budget, setup steps, the `ai.*` settings (the API
 *                     key is typed here by the owner and stored encrypted; never read back), the
 *                     daily digest and the recent AI calls with their cost.
 *   Fitur agen      — the ticket-draft agent's switches (memory, skills, citations, context editing,
 *                     compaction, cost cap) + a one-click live feature test.
 *   Skills          — the per-role SOPs (support / billing / sales) and their sync to Anthropic.
 *   Memory          — what the agent remembers per customer, plus staff-written team notes.
 *   Knowledge base  — the documents the agent can cite, with a test search.
 *   MCP             — the NodeKPT MCP server for Claude.ai / Claude Code: switch, tokens, audit.
 *   Rekomendasi     — daily AI improvement proposals from errors, failures, tickets and KB gaps; the
 *                     owner approves / rejects, approved items go to Claude Code (prompt or MCP).
 *                     Plus the grouped runtime errors (backend 5xx + browser) behind them.
 * Backed by /api/admin/ai/* and /api/admin/settings. Admin copy is Indonesian.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles, KeyRound, Gauge, Settings2, Send, Activity, CheckCircle2, Circle, ExternalLink, FileText, PlugZap,
  Bot, BookOpen, Brain, Library, RefreshCw, Save, RotateCcw, Trash2, Search, X, FlaskConical, XCircle, MinusCircle, Plus,
  Plug, Copy, Terminal, Globe, ShieldCheck, ListChecks,
  Lightbulb, Check as CheckIcon, Clock, Ban, CheckCheck, Undo2, Hammer, ChevronDown, Bug, Server, Monitor, Loader2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../components/AuthProvider';
import { PageSkeleton } from '../../components/Skeleton';

const CARD_SHADOW = '0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)';
const TINT = {
  teal: { bg: '#f0fdfa', fg: '#0d9488' }, violet: { bg: '#f5f3ff', fg: '#7c3aed' },
  amber: { bg: '#fffbeb', fg: '#d97706' }, blue: { bg: '#eff6ff', fg: '#2563eb' }, slate: { bg: '#f1f5f9', fg: '#475569' },
};
const FEATURE = { ticket_draft: 'Draf tiket', daily_digest: 'Ringkasan harian', test: 'Tes koneksi', feature_test: 'Tes fitur', recommendations: 'Rekomendasi' };
const MODEL_LABEL = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-opus-5': 'Opus 5', 'claude-opus-4-8': 'Opus 4.8', 'claude-sonnet-5': 'Sonnet 5' };
const AGENT_KEYS = ['ai.agent.memory', 'ai.agent.skills', 'ai.agent.citations', 'ai.agent.useMcp', 'ai.agent.contextEditing', 'ai.agent.compaction', 'ai.agent.maxRunUsd'];
const FORM_KEYS = ['ai.enabled', 'ai.model', 'ai.effort', 'ai.monthlyBudgetUsd', 'ai.support.autoDraft', 'ai.digest.enabled', 'ai.digest.hourWib', 'ai.instructions', 'ai.knowledge', 'ai.mcp.enabled', 'ai.recs.enabled', 'ai.recs.hourWib', ...AGENT_KEYS];
const TABS = [
  { id: 'overview', label: 'Ringkasan', Icon: Sparkles },
  { id: 'agent', label: 'Fitur agen', Icon: Bot },
  { id: 'skills', label: 'Skills', Icon: BookOpen },
  { id: 'memory', label: 'Memory', Icon: Brain },
  { id: 'knowledge', label: 'Knowledge base', Icon: Library },
  { id: 'mcp', label: 'MCP', Icon: Plug },
  { id: 'recs', label: 'Rekomendasi', Icon: Lightbulb },
];
const VIA_LABEL = { token: 'Token', oauth: 'OAuth', agent: 'Agen draf' };
const ROLE_LABEL = { support: 'Support teknis & akun', billing: 'Billing', sales: 'Sales' };
const KIND_LABEL = { kb: 'Pengetahuan', macro: 'Macro', page: 'Halaman' };
const STEP_LABEL = {
  memory: 'Memory', list_services: 'Cek layanan', get_vps_status: 'Status VPS', list_invoices: 'Daftar invoice', get_invoice: 'Cek invoice',
  get_customer_overview: 'Profil pelanggan', list_tickets: 'Tiket lain', get_ticket: 'Baca tiket', search_knowledge: 'Cari knowledge base',
  search_catalog: 'Cari katalog', submit_draft_triage: 'Triage', 'skill/code': 'Baca SOP (skill)',
};

const usd = (n) => { const v = Number(n || 0); return `$${v < 1 ? v.toFixed(4) : v.toFixed(2)}`; };
const idr = (n) => `Rp ${Math.round(Number(n || 0)).toLocaleString('id-ID')}`;
const dt = (d) => (d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const pillStyle = (fg, bg) => ({ fontSize: 11.5, fontWeight: 700, color: fg, background: bg, padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 });

function Card({ title, icon: Icon, tint = 'teal', extra, children }) {
  const t = TINT[tint];
  return (
    <section style={{ background: '#fff', border: '1px solid #eef2f7', borderRadius: 14, boxShadow: CARD_SHADOW, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '13px 16px', borderBottom: '1px solid #f4f6fa', flexWrap: 'wrap' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 9, background: t.bg, color: t.fg, flexShrink: 0 }}><Icon size={15} /></span>
        <h2 style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', margin: 0, flex: 1, minWidth: 0 }}>{title}</h2>
        {extra}
      </div>
      <div style={{ padding: '14px 16px 16px' }}>{children}</div>
    </section>
  );
}

function Field({ row, value, onChange, disabled }) {
  if (!row) return null;
  const id = `ai-${row.key}`;
  const help = row.help ? <p style={{ fontSize: 12, color: '#64748b', margin: '5px 0 0', lineHeight: 1.45 }}>{row.help}</p> : null;
  if (row.type === 'boolean') {
    return (
      <div style={{ padding: '4px 0' }}>
        <label htmlFor={id} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13.5, fontWeight: 600, color: '#0f172a', cursor: disabled ? 'default' : 'pointer' }}>
          <input id={id} type="checkbox" checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: 16, height: 16 }} />
          {row.label}
        </label>
        {help}
      </div>
    );
  }
  const common = { id, disabled, style: { width: '100%', fontSize: 13.5 } };
  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>{row.label}</label>
      {row.type === 'select' ? (
        <select {...common} className="form-select" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          {(row.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : row.multiline ? (
        <textarea {...common} className="form-textarea" rows={5} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
          style={{ ...common.style, resize: 'vertical', lineHeight: 1.5 }} />
      ) : (
        <input {...common} className="form-input" type={row.type === 'number' ? 'number' : 'text'} min={row.min ?? undefined} max={row.max ?? undefined}
          step={row.type === 'number' ? 'any' : undefined}
          value={value ?? ''} onChange={(e) => onChange(row.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
      )}
      {help}
    </div>
  );
}

function Check({ state, label, detail }) {
  const icon = state === true ? <CheckCircle2 size={15} color="#15803d" /> : state === false ? <XCircle size={15} color="#b91c1c" /> : <MinusCircle size={15} color="#94a3b8" />;
  return (
    <li style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: '#334155', lineHeight: 1.45 }}>
      <span style={{ flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <span><b>{label}</b>{detail ? <span style={{ color: '#64748b' }}> — {detail}</span> : null}</span>
    </li>
  );
}

/** Modal: closes only via its buttons (no backdrop close). */
function Modal({ title, onClose, children, footer }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', display: 'grid', placeItems: 'center', padding: 16, zIndex: 1000 }}>
      <div style={{ width: '100%', maxWidth: 720, maxHeight: 'calc(100vh - 32px)', display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: 14, boxShadow: '0 20px 50px rgba(15,23,42,.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: '1px solid #f1f5f9' }}>
          <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: '#0f172a', flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{title}</h3>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Tutup"><X size={14} /></button>
        </div>
        <div style={{ padding: 16, overflowY: 'auto' }}>{children}</div>
        {footer && <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap', padding: '12px 16px', borderTop: '1px solid #f1f5f9' }}>{footer}</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Tab: Fitur agen
// ---------------------------------------------------------------------------------------------
function AgentTab({ overview, byKey, form, set, canWrite, save, saving, hasChanges }) {
  const { addToast } = useToast();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);
  const st = overview.status;
  const f = overview.features || {};

  async function runTest() {
    setTesting(true);
    setResult(null);
    try {
      const r = await api.post('/api/admin/ai/test-features', {});
      setResult(r);
      addToast(r.ok ? `Tes fitur selesai (${usd(r.costUsd)})` : 'Tes fitur selesai tanpa jawaban', r.ok ? 'success' : 'error');
    } catch (e) { addToast(e.message || 'Tes fitur gagal', 'error'); }
    finally { setTesting(false); }
  }

  const c = result?.checks || {};
  return (
    <div className="aiGrid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
        <Card title="Fitur agen draf tiket" icon={Bot} tint="violet" extra={!canWrite && <span style={{ fontSize: 11.5, color: '#94a3b8' }}>hanya baca</span>}>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.55 }}>
            Setiap draf dibuat oleh agen Claude yang menyelidiki tiket memakai data NodeKPT milik pelanggan itu saja (hanya baca), lalu menulis balasan yang tetap dikirim staf.
          </p>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.03em', margin: '0 0 6px' }}>Selalu aktif</div>
          <ul style={{ listStyle: 'none', margin: '0 0 14px', padding: 0, display: 'grid', gap: 7 }}>
            <Check state label="Tool use" detail="agen memanggil fungsi NodeKPT: cek layanan, status VPS, invoice, tiket, katalog, knowledge base" />
            <Check state label="Strict tool use" detail="parameter tool selalu sesuai skema (nomor order, enum, dll.)" />
            <Check state label="Tool Runner SDK" detail="loop tanya → panggil tool → jawab dijalankan SDK resmi Anthropic" />
            <Check state label="Prompt caching" detail="aturan, instruksi, katalog & SOP di-cache sehingga langkah berikutnya jauh lebih murah" />
          </ul>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.03em', margin: '0 0 6px' }}>Bisa diatur</div>
          <div style={{ display: 'grid', gap: 12 }}>
            {AGENT_KEYS.map((k) => <Field key={k} row={byKey[k]} value={form[k]} onChange={(v) => set(k, v)} disabled={!canWrite} />)}
            {canWrite && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={!hasChanges || saving}>
                  <CheckCircle2 size={15} /> {saving ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
        <Card title="Tes fitur (panggilan sungguhan)" icon={FlaskConical} tint="teal"
          extra={canWrite && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={runTest} disabled={testing || !st.usable || hasChanges}
              title={hasChanges ? 'Simpan perubahan dulu' : !st.usable ? st.blockedMessage || undefined : undefined}>
              <FlaskConical size={14} /> {testing ? 'Menguji… (±30 dtk)' : 'Jalankan tes'}
            </button>
          )}>
          <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 10px', lineHeight: 1.55 }}>
            Satu run agen kecil ke Claude API (biaya kira-kira $0,02–0,10) yang menyentuh semua fitur di kiri, memakai akun Anda sendiri sebagai &ldquo;pelanggan&rdquo; dengan akses hanya baca. Jalankan sekali setelah API key dipasang atau setelah mengubah fitur.
          </p>
          {result ? (
            <div style={{ display: 'grid', gap: 10 }}>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
                <Check state={c.toolUse} label="Tool use" />
                <Check state={c.strictTools} label="Strict tool use" detail={c.strictTools ? 'tool triage terisi' : 'tool triage tidak dipanggil'} />
                <Check state={c.citations} label="Citations" detail={`${(result.sources || []).length} sumber dikutip`} />
                <Check state={c.memory} label="Memory" detail={c.memory === null ? 'dimatikan' : undefined} />
                <Check state={c.skills === 'off' ? null : true} label="Skills" detail={c.skills === 'container' ? 'container (tersinkron, prompt ramping)' : c.skills === 'inline' ? 'inline di prompt (belum tersinkron)' : 'dimatikan'} />
                <Check state={c.contextEditing ? true : null} label="Context editing" detail={c.contextEditing ? 'diterima API' : 'dimatikan'} />
                <Check state={c.compaction ? true : null} label="Compaction" detail={c.compaction ? 'diterima API' : 'dimatikan'} />
                <Check state={c.promptCaching} label="Prompt caching" />
                <Check state={c.mcp == null ? null : c.mcp} label="MCP server" detail={c.mcp == null ? 'dimatikan' : c.mcp ? 'data pelanggan diambil lewat MCP' : c.mcpNote || 'fallback ke panggilan langsung'} />
              </ul>
              {result.degraded && <p style={{ margin: 0, fontSize: 12.5, color: '#b45309' }}>API menolak kombinasi fitur, jadi tes diulang dalam mode aman: {result.degraded}</p>}
              {result.answer && (
                <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.6, color: '#1e293b', background: '#f8fafc', border: '1px solid #eef2f7', borderRadius: 10, padding: '10px 12px' }}>{result.answer}</div>
              )}
              <div style={{ fontSize: 12, color: '#64748b' }}>
                {MODEL_LABEL[result.model] || result.model} · {result.requests} request · {(result.latencyMs / 1000).toFixed(1)} dtk · {usd(result.costUsd)}
                {(result.steps || []).length > 0 && <> · langkah: {result.steps.map((s) => STEP_LABEL[s.tool] || s.tool).join(' → ')}</>}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>{st.usable ? 'Belum dijalankan di sesi ini.' : 'AI belum aktif / API key belum dipasang.'}</div>
          )}
        </Card>

        <Card title="Kondisi saat ini" icon={Gauge} tint="slate">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 7 }}>
            <Check state={f.skills ? (overview.skills?.every((s) => s.synced) ? true : null) : null} label="Skills"
              detail={!f.skills ? 'dimatikan' : overview.skills?.every((s) => s.synced) ? 'tersinkron ke Anthropic (container)' : 'belum tersinkron — SOP masuk ke prompt (tab Skills → Sinkronkan)'} />
            <Check state={f.memory ? true : null} label="Memory" detail={`${overview.memory?.files || 0} file untuk ${overview.memory?.customers || 0} pelanggan`} />
            <Check state={f.citations ? (overview.knowledge?.documents ? true : null) : null} label="Knowledge base" detail={`${overview.knowledge?.documents || 0} dokumen bisa dikutip`} />
            <Check state label="Draf bulan ini" detail={overview.drafts?.month ? `${overview.drafts.month} draf · rata-rata ${usd(overview.drafts.avgCostUsd)} · ${(overview.drafts.avgLatencyMs / 1000).toFixed(0)} dtk` : 'belum ada'} />
          </ul>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Tab: Skills
// ---------------------------------------------------------------------------------------------
function SkillsTab({ canWrite, usable }) {
  const { addToast } = useToast();
  const [list, setList] = useState(null);
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get('/api/admin/ai/skills').then((r) => { if (alive) setList(r.skills); }).catch((e) => { if (alive) setErr(e.message || 'Gagal memuat skills'); });
    return () => { alive = false; };
  }, []);

  const val = (s, k) => edits[s.role]?.[k] ?? s[k];
  const dirty = (s) => !!edits[s.role] && (val(s, 'description') !== s.description || val(s, 'body') !== s.body);
  const edit = (role, k, v) => setEdits((e) => ({ ...e, [role]: { ...(e[role] || {}), [k]: v } }));
  const replace = (skill) => { setList((l) => l.map((x) => (x.role === skill.role ? skill : x))); setEdits((e) => ({ ...e, [skill.role]: undefined })); };

  async function saveSkill(s) {
    setBusy(`save:${s.role}`);
    try {
      const r = await api.put(`/api/admin/ai/skills/${s.role}`, { description: val(s, 'description'), body: val(s, 'body') });
      replace(r.skill);
      addToast(`SOP ${ROLE_LABEL[s.role]} tersimpan${usable ? ' — klik Sinkronkan agar agen memakai versi baru lewat container' : ''}`, 'success');
    } catch (e) { addToast(e.message || 'Gagal menyimpan SOP', 'error'); }
    finally { setBusy(null); }
  }
  async function resetSkill(s) {
    if (!window.confirm(`Kembalikan SOP ${ROLE_LABEL[s.role]} ke versi bawaan? Perubahan Anda hilang.`)) return;
    setBusy(`reset:${s.role}`);
    try { replace((await api.post(`/api/admin/ai/skills/${s.role}/reset`, {})).skill); addToast('SOP dikembalikan ke bawaan', 'success'); }
    catch (e) { addToast(e.message || 'Gagal mengembalikan SOP', 'error'); }
    finally { setBusy(null); }
  }
  async function sync() {
    setBusy('sync');
    try {
      const r = await api.post('/api/admin/ai/skills/sync', {});
      setList(r.skills);
      const bad = r.results.filter((x) => !x.ok);
      if (bad.length) addToast(`Sinkronisasi gagal untuk ${bad.map((x) => x.role).join(', ')}: ${bad[0].error}`, 'error');
      else addToast('Skills tersinkron ke Anthropic — agen memuat SOP hanya saat relevan', 'success');
    } catch (e) { addToast(e.message || 'Sinkronisasi gagal', 'error'); }
    finally { setBusy(null); }
  }

  if (err) return <div style={{ color: '#b91c1c', fontSize: 13.5 }}>{err}</div>;
  if (!list) return <PageSkeleton />;
  const allSynced = list.every((s) => s.synced);
  const anyDirty = list.some(dirty);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card title="Agent Skills per peran" icon={BookOpen} tint="violet"
        extra={canWrite && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={sync} disabled={!usable || !!busy || anyDirty || allSynced}
            title={!usable ? 'Aktifkan AI & pasang API key dulu' : anyDirty ? 'Simpan perubahan dulu' : allSynced ? 'Semua sudah tersinkron' : undefined}>
            <RefreshCw size={14} className={busy === 'sync' ? 'aiSpin' : undefined} /> {busy === 'sync' ? 'Menyinkronkan…' : 'Sinkronkan ke Anthropic'}
          </button>
        )}>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: 0, lineHeight: 1.6 }}>
          Tiap SOP menjadi <i>skill</i> Claude. Setelah disinkronkan, agen hanya melihat nama & deskripsinya dan baru membaca isi SOP saat tiket membutuhkannya, sehingga prompt tetap ramping.
          Sebelum tersinkron, ketiga SOP dimasukkan langsung ke prompt (tetap dipakai, hanya kurang hemat).{' '}
          <b style={{ color: allSynced ? '#15803d' : '#b45309' }}>{allSynced ? 'Status: tersinkron (container).' : 'Status: belum tersinkron (inline).'}</b>
        </p>
      </Card>
      {list.map((s) => (
        <Card key={s.role} title={`${ROLE_LABEL[s.role]} · ${s.name}`} icon={FileText} tint={s.role === 'billing' ? 'amber' : s.role === 'sales' ? 'blue' : 'teal'}
          extra={(
            <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
              {s.isDefault && <span style={pillStyle('#475569', '#f1f5f9')}>bawaan</span>}
              {s.synced ? <span style={pillStyle('#15803d', '#dcfce7')}>tersinkron</span>
                : s.syncError ? <span title={s.syncError} style={pillStyle('#b91c1c', '#fee2e2')}>gagal sinkron</span>
                  : <span style={pillStyle('#b45309', '#fef3c7')}>belum sinkron</span>}
            </span>
          )}>
          <div style={{ display: 'grid', gap: 10 }}>
            <div>
              <label htmlFor={`sk-d-${s.role}`} style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Deskripsi — kapan skill ini dipakai</label>
              <textarea id={`sk-d-${s.role}`} className="form-textarea" rows={3} disabled={!canWrite} value={val(s, 'description')}
                onChange={(e) => edit(s.role, 'description', e.target.value)} style={{ width: '100%', fontSize: 13, lineHeight: 1.5, resize: 'vertical' }} />
            </div>
            <div>
              <label htmlFor={`sk-b-${s.role}`} style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Isi SOP (Markdown)</label>
              <textarea id={`sk-b-${s.role}`} className="form-textarea" rows={14} disabled={!canWrite} value={val(s, 'body')} spellCheck={false}
                onChange={(e) => edit(s.role, 'body', e.target.value)} style={{ width: '100%', fontSize: 12.5, lineHeight: 1.55, fontFamily: 'var(--font-mono)', resize: 'vertical' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: '#94a3b8', flex: 1, minWidth: 160 }}>
                {s.syncedAt ? `Sinkron terakhir ${dt(s.syncedAt)}` : 'Belum pernah disinkronkan'}{s.syncError && !s.synced ? ` · ${s.syncError}` : ''}
              </span>
              {canWrite && (
                <>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => resetSkill(s)} disabled={!!busy || s.isDefault}><RotateCcw size={14} /> Kembalikan bawaan</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => saveSkill(s)} disabled={!!busy || !dirty(s)}><Save size={14} /> {busy === `save:${s.role}` ? 'Menyimpan…' : 'Simpan'}</button>
                </>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Tab: Memory
// ---------------------------------------------------------------------------------------------
function relPath(p) {
  const m = /^\/memories\/customers\/[^/]+\/(.+)$/.exec(p);
  if (m) return `customer/${m[1]}`;
  return p.replace(/^\/memories\//, '');
}

function MemoryTab({ canWrite }) {
  const { addToast } = useToast();
  const [files, setFiles] = useState(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null); // { path, content, isNew, name }
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [limit, setLimit] = useState(8000);

  const load = (query = '') => api.get(`/api/admin/ai/memory${query ? `?q=${encodeURIComponent(query)}` : ''}`);
  useEffect(() => {
    let alive = true;
    load().then((r) => { if (alive) { setFiles(r.files); setLimit(r.limit || 8000); } }).catch((e) => { if (alive) setErr(e.message || 'Gagal memuat memory'); });
    return () => { alive = false; };
  }, []);

  async function search(e) {
    e?.preventDefault();
    try { setFiles((await load(q.trim())).files); } catch (x) { addToast(x.message || 'Gagal mencari', 'error'); }
  }
  async function openFile(f) {
    setBusy(`open:${f.path}`);
    try {
      const r = await api.get(`/api/admin/ai/memory/file?path=${encodeURIComponent(f.path)}`);
      setOpen({ path: f.path, content: r.file.content, isNew: false, customer: f.customer });
    } catch (x) { addToast(x.message || 'Gagal membuka file', 'error'); }
    finally { setBusy(null); }
  }
  async function saveFile() {
    const path = open.isNew ? `/memories/team/${String(open.name || '').trim()}` : open.path;
    setBusy('save');
    try {
      await api.put('/api/admin/ai/memory/file', { path, content: open.content });
      addToast('Memory tersimpan', 'success');
      setOpen(null);
      setFiles((await load(q.trim())).files);
    } catch (x) { addToast(x.message || 'Gagal menyimpan memory', 'error'); }
    finally { setBusy(null); }
  }
  async function removeFile(path) {
    if (!window.confirm(`Hapus ${relPath(path)}? Agen tidak akan mengingat catatan ini lagi.`)) return;
    setBusy(`del:${path}`);
    try {
      await api.delete(`/api/admin/ai/memory/file?path=${encodeURIComponent(path)}`);
      addToast('Memory dihapus', 'success');
      setOpen(null);
      setFiles((f) => f.filter((x) => x.path !== path));
    } catch (x) { addToast(x.message || 'Gagal menghapus', 'error'); }
    finally { setBusy(null); }
  }

  if (err) return <div style={{ color: '#b91c1c', fontSize: 13.5 }}>{err}</div>;
  if (!files) return <PageSkeleton />;
  return (
    <>
      <Card title="Memory agen" icon={Brain} tint="violet"
        extra={canWrite && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen({ isNew: true, name: 'catatan.md', content: '' })}>
            <Plus size={14} /> Catatan tim baru
          </button>
        )}>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.6 }}>
          Agen menulis catatan singkat per pelanggan (<span style={{ fontFamily: 'var(--font-mono)' }}>customer/…</span>) dan membacanya lagi di tiket berikutnya dari pelanggan yang sama. Pelanggan tidak bisa saling melihat memory.
          Catatan tim (<span style={{ fontFamily: 'var(--font-mono)' }}>team/…</span>) hanya bisa ditulis staf dan dibaca agen untuk semua tiket. Password & token otomatis disamarkan.
        </p>
        <form onSubmit={search} style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input className="form-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari isi atau nama file…" style={{ flex: '1 1 220px', fontSize: 13.5 }} aria-label="Cari memory" />
          <button type="submit" className="btn btn-secondary btn-sm"><Search size={14} /> Cari</button>
        </form>
        {files.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada catatan. Memory terisi saat agen membuat draf tiket.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="aiTable">
              <thead><tr><th>Pelanggan</th><th>File</th><th style={{ textAlign: 'right' }}>Ukuran</th><th>Diperbarui</th><th>Sumber</th><th /></tr></thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.path}>
                    <td>{f.customer ? <><div style={{ fontWeight: 600, color: '#0f172a' }}>{f.customer.name}</div><div style={{ fontSize: 11.5, color: '#94a3b8' }}>{f.customer.email}</div></> : <span style={pillStyle('#475569', '#f1f5f9')}>Tim</span>}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{relPath(f.path)}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(f.sizeBytes / 1024).toFixed(1)} KB</td>
                    <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{dt(f.updatedAt)}<div style={{ fontSize: 11.5 }}>{String(f.updatedBy || '').startsWith('staff') ? 'oleh staf' : 'oleh AI'}</div></td>
                    <td>{/^ticket:/.test(f.sourceRef || '') ? <Link href={`/admin/tickets/${f.sourceRef.slice(7)}`} style={{ color: '#0d9488', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>#{f.sourceRef.slice(7, 15)}</Link> : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openFile(f)} disabled={!!busy}>{busy === `open:${f.path}` ? 'Membuka…' : 'Buka'}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {open && (
        <Modal title={open.isNew ? 'Catatan tim baru' : relPath(open.path)} onClose={() => setOpen(null)}
          footer={(
            <>
              {!open.isNew && canWrite && <button type="button" className="btn btn-danger btn-sm" onClick={() => removeFile(open.path)} disabled={!!busy}><Trash2 size={14} /> Hapus</button>}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(null)}>Batal</button>
              {canWrite && <button type="button" className="btn btn-primary btn-sm" onClick={saveFile} disabled={!!busy || (open.isNew && !/^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(open.name || ''))}><Save size={14} /> {busy === 'save' ? 'Menyimpan…' : 'Simpan'}</button>}
            </>
          )}>
          {open.customer && <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#64748b' }}>Pelanggan: <b>{open.customer.name}</b> ({open.customer.email})</p>}
          {open.isNew && (
            <div style={{ marginBottom: 10 }}>
              <label htmlFor="mem-name" style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Nama file (di folder team/)</label>
              <input id="mem-name" className="form-input" value={open.name} onChange={(e) => setOpen((o) => ({ ...o, name: e.target.value }))} style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: 13 }} />
            </div>
          )}
          <textarea className="form-textarea" rows={16} value={open.content} disabled={!canWrite} spellCheck={false} aria-label="Isi memory"
            onChange={(e) => setOpen((o) => ({ ...o, content: e.target.value }))}
            style={{ width: '100%', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.55, resize: 'vertical' }} />
          <div style={{ fontSize: 11.5, color: open.content.length > limit ? '#b91c1c' : '#94a3b8', marginTop: 4, textAlign: 'right' }}>{open.content.length.toLocaleString('id-ID')} / {limit.toLocaleString('id-ID')} karakter</div>
        </Modal>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Tab: Knowledge base
// ---------------------------------------------------------------------------------------------
function KnowledgeTab({ goToSettings }) {
  const { addToast } = useToast();
  const [docs, setDocs] = useState(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get('/api/admin/ai/knowledge').then((r) => { if (alive) setDocs(r.documents); }).catch((e) => { if (alive) setErr(e.message || 'Gagal memuat knowledge base'); });
    return () => { alive = false; };
  }, []);

  async function search(e) {
    e.preventDefault();
    if (!q.trim()) return;
    setBusy(true);
    try { setHits((await api.get(`/api/admin/ai/knowledge?q=${encodeURIComponent(q.trim())}`)).hits || []); }
    catch (x) { addToast(x.message || 'Gagal mencari', 'error'); }
    finally { setBusy(false); }
  }

  if (err) return <div style={{ color: '#b91c1c', fontSize: 13.5 }}>{err}</div>;
  if (!docs) return <PageSkeleton />;
  return (
    <div className="aiGrid">
      <Card title={`Dokumen yang bisa dikutip (${docs.length})`} icon={Library} tint="blue">
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.6 }}>
          Agen mencari di sini sebelum menyebut kebijakan atau prosedur, dan draf menampilkan rujukannya ([1], [2]). Sumbernya: field <b>Pengetahuan</b> (dipecah per judul <span style={{ fontFamily: 'var(--font-mono)' }}>## Judul</span>),
          macro publik, dan halaman CMS yang terbit. Harga & paket diambil langsung dari katalog marketplace.{' '}
          <button type="button" className="tkLinkBtnAi" onClick={goToSettings}>Edit Pengetahuan</button>
        </p>
        {docs.length === 0 ? (
          <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada dokumen. Isi field Pengetahuan di tab Ringkasan.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="aiTable" style={{ minWidth: 420 }}>
              <thead><tr><th>Jenis</th><th>Judul</th><th style={{ textAlign: 'right' }}>Karakter</th></tr></thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={d.id}>
                    <td><span style={pillStyle(d.kind === 'page' ? '#1d4ed8' : d.kind === 'macro' ? '#6d28d9' : '#0f766e', d.kind === 'page' ? '#dbeafe' : d.kind === 'macro' ? '#ede9fe' : '#ccfbf1')}>{KIND_LABEL[d.kind] || d.kind}</span></td>
                    <td>{d.url ? <a href={d.url} target="_blank" rel="noopener noreferrer" style={{ color: '#0d9488', fontWeight: 600 }}>{d.title} <ExternalLink size={11} /></a> : d.title}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{d.chars.toLocaleString('id-ID')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Coba cari seperti agen" icon={Search} tint="teal">
        <form onSubmit={search} style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <input className="form-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="mis. refund saldo wallet" style={{ flex: '1 1 200px', fontSize: 13.5 }} aria-label="Kata kunci" />
          <button type="submit" className="btn btn-secondary btn-sm" disabled={busy || !q.trim()}><Search size={14} /> {busy ? 'Mencari…' : 'Cari'}</button>
        </form>
        {hits == null ? <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Hasil pencarian yang akan diterima agen muncul di sini.</div>
          : hits.length === 0 ? <div style={{ fontSize: 12.5, color: '#b45309' }}>Tidak ada dokumen yang cocok — agen akan menandai tiket untuk dicek staf, bukan mengarang jawaban.</div>
            : (
              <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 10 }}>
                {hits.map((h) => (
                  <li key={h.id} style={{ fontSize: 12.5, color: '#334155' }}>
                    <b>{h.title}</b>
                    <div style={{ marginTop: 3, whiteSpace: 'pre-wrap', color: '#475569', maxHeight: 120, overflow: 'hidden', lineHeight: 1.5 }}>{h.blocks.join('\n\n')}</div>
                  </li>
                ))}
              </ol>
            )}
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Tab: MCP server
// ---------------------------------------------------------------------------------------------
function CopyField({ value, label, mono = true }) {
  const { addToast } = useToast();
  const copy = () => navigator.clipboard?.writeText(value).then(() => addToast(`${label} disalin`, 'success')).catch(() => addToast('Gagal menyalin — salin manual', 'error'));
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'stretch', minWidth: 0 }}>
      <code style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontFamily: mono ? 'var(--font-mono)' : undefined, fontSize: 12.5, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '8px 10px', color: '#0f172a' }}>{value}</code>
      <button type="button" className="btn btn-secondary btn-sm" onClick={copy} aria-label={`Salin ${label}`}><Copy size={14} /></button>
    </div>
  );
}

function McpTab({ byKey, form, set, canWrite, save, saving, dirty }) {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [label, setLabel] = useState('Claude Code');
  const [days, setDays] = useState(90);
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = () => api.get('/api/admin/ai/mcp');
  useEffect(() => {
    let alive = true;
    load().then((r) => { if (alive) setData(r); }).catch((e) => { if (alive) setErr(e.message || 'Gagal memuat MCP'); });
    return () => { alive = false; };
  }, []);

  async function saveToggle() {
    await save();
    try { setData(await load()); } catch { /* keep the old view */ }
  }
  async function createToken() {
    setBusy('create');
    try {
      const r = await api.post('/api/admin/ai/mcp/tokens', { label: label.trim() || 'Claude Code', expiresInDays: Number(days) });
      setCreated(r);
      setData(await load());
      addToast('Token dibuat — salin sekarang, tidak akan ditampilkan lagi', 'success');
    } catch (e) { addToast(e.message || 'Gagal membuat token', 'error'); }
    finally { setBusy(null); }
  }
  async function revoke(a) {
    if (!window.confirm(a.kind === 'token' ? `Cabut token "${a.label}"? Klien yang memakainya langsung terputus.` : `Putuskan ${a.label}? Aplikasi harus login ulang lewat OAuth.`)) return;
    setBusy(`rev:${a.id}`);
    try {
      await api.delete(`/api/admin/ai/mcp/tokens/${a.id}`);
      addToast('Akses dicabut', 'success');
      setData(await load());
    } catch (e) { addToast(e.message || 'Gagal mencabut akses', 'error'); }
    finally { setBusy(null); }
  }

  if (err) return <div style={{ color: '#b91c1c', fontSize: 13.5 }}>{err}</div>;
  if (!data) return <PageSkeleton />;
  const toggleDirty = !!dirty['ai.mcp.enabled'];
  const cmd = created ? `claude mcp add --transport http nodekpt ${created.url} --header "Authorization: Bearer ${created.token}"` : '';
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="aiGrid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <Card title="MCP server NodeKPT" icon={Plug} tint="teal"
            extra={<span style={data.enabled ? pillStyle('#15803d', '#dcfce7') : pillStyle('#475569', '#f1f5f9')}>{data.enabled ? 'Aktif' : 'Mati'}</span>}>
            <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 12px', lineHeight: 1.6 }}>
              Satu server MCP yang membungkus data & aksi NodeKPT (pelanggan, layanan, invoice, tiket, katalog, provision). Dipakai agen draf tiket (token sementara per pelanggan, hanya baca)
              dan oleh Anda sendiri dari Claude.ai atau Claude Code (akses Super Admin). Setiap panggilan tercatat di log audit.
            </p>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>URL server</div>
            <CopyField value={data.url} label="URL MCP" />
            <div style={{ marginTop: 14 }}>
              <Field row={byKey['ai.mcp.enabled']} value={form['ai.mcp.enabled']} onChange={(v) => set('ai.mcp.enabled', v)} disabled={!canWrite || !data.canManage} />
            </div>
            {canWrite && data.canManage && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={saveToggle} disabled={!toggleDirty || saving}>
                  <CheckCircle2 size={15} /> {saving ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            )}
            {!data.canManage && <p style={{ margin: '10px 0 0', fontSize: 12.5, color: '#b45309' }}>Hanya Super Admin yang bisa mengelola MCP server.</p>}
          </Card>

          <Card title="Hubungkan Claude.ai (OAuth)" icon={Globe} tint="violet">
            <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, fontSize: 13, color: '#334155', lineHeight: 1.55 }}>
              <li>Pastikan MCP server <b>Aktif</b> (kartu di atas).</li>
              <li>Di Claude.ai buka <b>Settings → Connectors → Add custom connector</b>. Nama: <b>NodeKPT</b>, URL: <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{data.url}</span>.</li>
              <li>Klik <b>Connect</b>. Halaman NodeKPT terbuka: login sebagai Super Admin, periksa aplikasinya, lalu klik <b>Izinkan</b>.</li>
              <li>Di chat Claude, aktifkan connector NodeKPT. Claude meminta persetujuan Anda sebelum memakai tool; aksi seperti provision order selalu lewat pratinjau + kode konfirmasi.</li>
            </ol>
            <p style={{ margin: '10px 0 0', fontSize: 12, color: '#64748b' }}>Token OAuth berlaku 1 jam dan diperpanjang otomatis; koneksi bisa diputus kapan saja di daftar akses.</p>
          </Card>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <Card title="Hubungkan Claude Code (token)" icon={Terminal} tint="slate">
            {created ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ margin: 0, fontSize: 12.5, color: '#b45309', lineHeight: 1.5 }}>Token ini hanya ditampilkan <b>sekali</b>. Simpan seperti password — siapa pun yang memegangnya bisa membaca data platform.</p>
                <CopyField value={created.token} label="Token" />
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>Perintah untuk terminal:</div>
                <CopyField value={cmd} label="Perintah" />
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreated(null)} style={{ justifySelf: 'start' }}>Selesai, sembunyikan token</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ margin: 0, fontSize: 12.5, color: '#64748b', lineHeight: 1.55 }}>Untuk Claude Code / skrip di komputer Anda. Token bertindak atas nama akun Anda dengan izin Super Admin.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 10 }}>
                  <div>
                    <label htmlFor="mcp-label" style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Nama token</label>
                    <input id="mcp-label" className="form-input" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} style={{ width: '100%', fontSize: 13.5 }} disabled={!data.canManage} />
                  </div>
                  <div>
                    <label htmlFor="mcp-days" style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Berlaku</label>
                    <select id="mcp-days" className="form-select" value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: '100%', fontSize: 13.5 }} disabled={!data.canManage}>
                      {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} hari</option>)}
                    </select>
                  </div>
                </div>
                {canWrite && data.canManage && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={createToken} disabled={!!busy || !data.enabled} style={{ justifySelf: 'start' }}
                    title={!data.enabled ? 'Aktifkan MCP server dulu' : undefined}>
                    <KeyRound size={14} /> {busy === 'create' ? 'Membuat…' : 'Buat token'}
                  </button>
                )}
              </div>
            )}
          </Card>

          <Card title={`Tool yang tersedia (${data.tools.length})`} icon={ListChecks} tint="blue">
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
              {data.tools.map((t) => (
                <li key={t.name} style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontSize: 12.5 }}>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#0f172a' }}>{t.name}</span>
                  <span style={{ color: '#64748b' }}>{t.title}</span>
                  <span style={t.write ? pillStyle('#b45309', '#fef3c7') : pillStyle('#15803d', '#dcfce7')}>{t.write ? (t.destructive ? 'tulis · 2 langkah' : 'tulis') : 'baca'}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {data.canManage && (
        <Card title={`Akses aktif (${data.access.length})`} icon={ShieldCheck} tint="amber">
          {data.access.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada token atau aplikasi terhubung.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="aiTable">
                <thead><tr><th>Jenis</th><th>Nama</th><th>Milik</th><th>Dibuat</th><th>Terakhir dipakai</th><th>Kedaluwarsa</th><th /></tr></thead>
                <tbody>
                  {data.access.map((a) => (
                    <tr key={a.id}>
                      <td><span style={a.kind === 'token' ? pillStyle('#475569', '#f1f5f9') : pillStyle('#6d28d9', '#ede9fe')}>{a.kind === 'token' ? 'Token' : 'OAuth'}</span></td>
                      <td>{a.label}{a.prefix && <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#94a3b8' }}>{a.prefix}…</div>}{a.client?.redirectHost && <div style={{ fontSize: 11, color: '#94a3b8' }}>{a.client.redirectHost}</div>}</td>
                      <td>{a.user?.name || '—'}<div style={{ fontSize: 11, color: '#94a3b8' }}>{a.user?.email}</div></td>
                      <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{dt(a.createdAt)}</td>
                      <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{a.lastUsedAt ? dt(a.lastUsedAt) : 'belum'}{a.lastUsedIp && <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>{a.lastUsedIp}</div>}</td>
                      <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{a.expiresAt ? dt(a.expiresAt) : 'tidak'}</td>
                      <td style={{ textAlign: 'right' }}>
                        {canWrite && <button type="button" className="btn btn-danger btn-sm" onClick={() => revoke(a)} disabled={!!busy}>{busy === `rev:${a.id}` ? 'Mencabut…' : 'Cabut'}</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {data.canManage && (
        <Card title="Log audit MCP" icon={Activity} tint="slate"
          extra={<span style={{ fontSize: 12, color: '#64748b' }}>7 hari: {data.stats7d.ok} ok · {data.stats7d.error} gagal</span>}>
          {data.audit.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada panggilan MCP.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="aiTable">
                <thead><tr><th>Waktu</th><th>Oleh</th><th>Jalur</th><th>Tool / aksi</th><th style={{ textAlign: 'right' }}>Durasi</th><th>Status</th></tr></thead>
                <tbody>
                  {data.audit.map((a) => (
                    <tr key={a.id}>
                      <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{dt(a.createdAt)}</td>
                      <td>{a.actor?.name || (a.via === 'agent' ? 'Agen draf' : '—')}</td>
                      <td>{VIA_LABEL[a.via] || (a.kind === 'oauth' ? 'OAuth' : '—')}</td>
                      <td>
                        {a.tool ? <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{a.tool}</span> : (a.action === 'token_created' ? 'Token dibuat' : a.action === 'revoked' ? 'Akses dicabut' : a.kind === 'oauth' ? `Izin OAuth${a.clientName ? ` · ${a.clientName}` : ''}` : '—')}
                        {a.write && <span style={{ ...pillStyle('#b45309', '#fef3c7'), marginLeft: 6 }}>tulis</span>}
                      </td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{a.latencyMs != null ? `${a.latencyMs} ms` : '—'}</td>
                      <td>
                        {a.status === 'ok' ? <span style={pillStyle('#15803d', '#dcfce7')}>OK</span>
                          : a.status === 'refused' ? <span style={pillStyle('#475569', '#f1f5f9')}>Ditolak</span>
                            : <span title={a.error || ''} style={{ ...pillStyle('#b91c1c', '#fee2e2'), cursor: a.error ? 'help' : 'default' }}>Gagal</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------------------------
// ---------------------------------------------------------------------------------------------
// Tab: Rekomendasi perbaikan — the AI proposes, the owner decides, Claude Code implements.
// ---------------------------------------------------------------------------------------------
const SEVERITY = {
  critical: { label: 'Kritis', fg: '#b91c1c', bg: '#fee2e2' },
  high: { label: 'Tinggi', fg: '#c2410c', bg: '#ffedd5' },
  medium: { label: 'Sedang', fg: '#a16207', bg: '#fef9c3' },
  low: { label: 'Rendah', fg: '#475569', bg: '#f1f5f9' },
};
const CATEGORY = { bug: 'Bug', missing_feature: 'Fitur baru', ux: 'UX', operations: 'Operasional', knowledge_base: 'Knowledge base', performance: 'Performa', security: 'Keamanan' };
const REC_STATUS = {
  NEW: { label: 'Perlu keputusan', fg: '#1d4ed8', bg: '#dbeafe' },
  APPROVED: { label: 'Disetujui', fg: '#0f766e', bg: '#ccfbf1' },
  IN_PROGRESS: { label: 'Dikerjakan', fg: '#6d28d9', bg: '#ede9fe' },
  DONE: { label: 'Selesai', fg: '#15803d', bg: '#dcfce7' },
  REJECTED: { label: 'Ditolak', fg: '#475569', bg: '#f1f5f9' },
  SNOOZED: { label: 'Ditunda', fg: '#a16207', bg: '#fef9c3' },
};
const EFFORT = { S: 'usaha kecil', M: 'usaha sedang', L: 'usaha besar' };
const REC_FILTERS = [
  { id: 'decide', label: 'Perlu keputusan', statuses: ['NEW'] },
  { id: 'approved', label: 'Disetujui', statuses: ['APPROVED', 'IN_PROGRESS'] },
  { id: 'done', label: 'Selesai', statuses: ['DONE'] },
  { id: 'closed', label: 'Ditolak / ditunda', statuses: ['REJECTED', 'SNOOZED'] },
  { id: 'all', label: 'Semua', statuses: null },
];
const REC_SECTIONS = [
  ['evidence', 'Bukti'], ['impact', 'Dampak'], ['proposal', 'Usulan perbaikan'], ['acceptance', 'Kriteria selesai'], ['risk', 'Risiko'],
];
const DECISION_TOAST = { approve: 'Disetujui — salin prompt untuk Claude Code', reject: 'Ditolak — tidak diusulkan lagi 30 hari', snooze: 'Ditunda 7 hari', reopen: 'Dibuka lagi' };
const copyText = (text) => (typeof navigator !== 'undefined' && navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error('clipboard')));

function RecItem({ r, open, onToggle, showStatus, canWrite, note, setNote, busy, onDecide, onProgress, onCopy }) {
  const sev = SEVERITY[r.severity] || SEVERITY.medium;
  const stt = REC_STATUS[r.status] || REC_STATUS.NEW;
  const refs = Array.isArray(r.refs) ? r.refs : [];
  const is = (k) => busy === `${k}:${r.id}`;
  const anyBusy = typeof busy === 'string' && busy.endsWith(`:${r.id}`);
  const implementable = r.status === 'APPROVED' || r.status === 'IN_PROGRESS';
  return (
    <li className="recItem">
      <button type="button" className="recHead" aria-expanded={open} aria-controls={`rec-${r.id}`} onClick={onToggle}>
        <span style={pillStyle(sev.fg, sev.bg)}>{sev.label}</span>
        <span className="recTitle">{r.title}</span>
        <ChevronDown size={16} className="recChevron" aria-hidden="true" />
      </button>
      <div className="recMeta">
        {showStatus && <span style={pillStyle(stt.fg, stt.bg)}>{stt.label}</span>}
        <span>{CATEGORY[r.category] || r.category}</span>
        {r.occurrences > 1 && <span>terlihat {r.occurrences}×</span>}
        {r.effort && <span>{EFFORT[r.effort] || r.effort}</span>}
        <span>sejak {dt(r.firstSeenAt)}</span>
      </div>
      <p className="recSummary">{r.summary}</p>
      {open && (
        <div id={`rec-${r.id}`} className="recBody">
          <dl className="recSections">
            {REC_SECTIONS.filter(([k]) => r[k]).map(([k, label]) => (
              <div key={k}>
                <dt>{label}</dt>
                <dd>{r[k]}</dd>
              </div>
            ))}
          </dl>
          {refs.length > 0 && (
            <div className="recRefs" aria-label="Referensi">
              {refs.map((x) => <code key={x}>{x}</code>)}
            </div>
          )}
          {(r.decisionNote || r.workNote) && (
            <div className="recNotes">
              {r.decisionNote && <p><b>Catatan keputusan{r.decidedByName ? ` (${r.decidedByName})` : ''}:</b> {r.decisionNote}</p>}
              {r.workNote && <p><b>Catatan pengerjaan:</b> {r.workNote}</p>}
            </div>
          )}
          {implementable && (
            <details className="recPrompt">
              <summary>Lihat prompt untuk Claude Code</summary>
              <pre>{r.prompt}</pre>
            </details>
          )}
          {canWrite && (
            <div className="recDecide">
              <label htmlFor={`rec-note-${r.id}`}>
                {r.status === 'NEW' ? 'Catatan untuk pelaksana (opsional)' : implementable ? 'Catatan pengerjaan (opsional)' : 'Catatan (opsional)'}
              </label>
              <textarea id={`rec-note-${r.id}`} className="form-textarea" rows={2} value={note} maxLength={1000}
                onChange={(e) => setNote(e.target.value)}
                placeholder={r.status === 'NEW' ? 'mis. "kerjakan setelah promo selesai" atau batasan yang harus diikuti' : ''} />
              <div className="recActions">
                {r.status === 'NEW' && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" disabled={anyBusy} onClick={() => onDecide(r, 'approve')}>
                      {is('approve') ? <Loader2 size={14} className="aiSpin" /> : <CheckIcon size={14} />} Setujui
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={anyBusy} onClick={() => onDecide(r, 'snooze')}>
                      {is('snooze') ? <Loader2 size={14} className="aiSpin" /> : <Clock size={14} />} Tunda 7 hari
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm recReject" disabled={anyBusy} onClick={() => onDecide(r, 'reject')}>
                      {is('reject') ? <Loader2 size={14} className="aiSpin" /> : <Ban size={14} />} Tolak
                    </button>
                  </>
                )}
                {implementable && (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => onCopy(r)}>
                      <Copy size={14} /> Salin prompt untuk Claude Code
                    </button>
                    {r.status === 'APPROVED' && (
                      <button type="button" className="btn btn-secondary btn-sm" disabled={anyBusy} onClick={() => onProgress(r, 'IN_PROGRESS')}>
                        {is('IN_PROGRESS') ? <Loader2 size={14} className="aiSpin" /> : <Hammer size={14} />} Sedang dikerjakan
                      </button>
                    )}
                    <button type="button" className="btn btn-secondary btn-sm" disabled={anyBusy} onClick={() => onProgress(r, 'DONE')}>
                      {is('DONE') ? <Loader2 size={14} className="aiSpin" /> : <CheckCheck size={14} />} Tandai selesai
                    </button>
                    {r.status === 'APPROVED' && (
                      <button type="button" className="btn btn-secondary btn-sm" disabled={anyBusy} onClick={() => onDecide(r, 'reopen')}>
                        {is('reopen') ? <Loader2 size={14} className="aiSpin" /> : <Undo2 size={14} />} Batalkan persetujuan
                      </button>
                    )}
                  </>
                )}
                {['DONE', 'REJECTED', 'SNOOZED'].includes(r.status) && (
                  <button type="button" className="btn btn-secondary btn-sm" disabled={anyBusy} onClick={() => onDecide(r, 'reopen')}>
                    {is('reopen') ? <Loader2 size={14} className="aiSpin" /> : <Undo2 size={14} />} Buka lagi
                  </button>
                )}
              </div>
            </div>
          )}
          {(r.decidedAt || r.doneAt) && (
            <p className="recStamp">
              {r.decidedAt && <>Diputuskan {dt(r.decidedAt)}{r.snoozedUntil ? ` · ditunda sampai ${dt(r.snoozedUntil)}` : ''}</>}
              {r.doneAt && <> · selesai {dt(r.doneAt)}</>}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function RecsTab({ byKey, form, set, canWrite, save, saving, dirty, usable, onCountChange }) {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [errors, setErrors] = useState(null);
  const [err, setErr] = useState(null);
  const [filter, setFilter] = useState('decide');
  const [openId, setOpenId] = useState(null);
  const [notes, setNotes] = useState({});
  const [busy, setBusy] = useState(null);
  const [waiting, setWaiting] = useState(null); // when the analysis we are waiting for started
  const [tick, setTick] = useState(0);

  const load = () => api.get('/api/admin/ai/recommendations?status=ALL');
  const loadErrors = () => api.get('/api/admin/ai/errors?days=7');
  // Keep the tab badge (parent) in step with what this tab shows.
  const newCount = data ? data.counts?.NEW || 0 : null;
  useEffect(() => { if (newCount != null) onCountChange(newCount); }, [newCount, onCountChange]);

  useEffect(() => {
    let alive = true;
    Promise.all([load(), loadErrors()])
      .then(([r, e]) => {
        if (!alive) return;
        setData(r);
        setErrors(e.groups || []);
        if (r.running) setWaiting(r.running.startedAt || new Date().toISOString());
        if (!(r.counts?.NEW > 0) && (r.counts?.APPROVED || 0) + (r.counts?.IN_PROGRESS || 0) > 0) setFilter('approved');
      })
      .catch((e) => { if (alive) setErr(e.message || 'Gagal memuat rekomendasi'); });
    return () => { alive = false; };
  }, []);

  // While an analysis runs (lock held), poll every 5 s; when it ends, report what it produced.
  useEffect(() => {
    if (!waiting) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      load().then((r) => {
        if (!alive) return;
        setData(r);
        if (r.running) { setTick((n) => n + 1); return; }
        setWaiting(null);
        const lr = r.lastRun;
        const fresh = lr && new Date(lr.createdAt).getTime() >= new Date(waiting).getTime() - 5000;
        if (fresh && lr.status === 'ok') addToast(`Analisis selesai — ${lr.meta?.created || 0} usulan baru, ${lr.meta?.updated || 0} diperbarui`, 'success');
        else if (fresh) addToast(lr.error || 'Analisis gagal', 'error');
        else addToast('Analisis berhenti tanpa hasil — coba lagi nanti', 'error');
        loadErrors().then((e) => { if (alive) setErrors(e.groups || []); }).catch(() => {});
      }).catch(() => { if (alive) setTick((n) => n + 1); });
    }, 5000);
    return () => { alive = false; clearTimeout(timer); };
  }, [waiting, tick, addToast]);

  function replaceItem(item, prevStatus) {
    setData((d) => {
      const counts = { ...(d.counts || {}) };
      if (prevStatus !== item.status) {
        counts[prevStatus] = Math.max(0, (counts[prevStatus] || 0) - 1);
        counts[item.status] = (counts[item.status] || 0) + 1;
      }
      return { ...d, counts, items: d.items.map((x) => (x.id === item.id ? { ...x, ...item } : x)) };
    });
    setNotes((n) => ({ ...n, [item.id]: '' }));
  }

  async function runNow() {
    setBusy('run');
    try {
      const r = await api.post('/api/admin/ai/recommendations/run', {});
      if (r.started) addToast('Analisis dimulai — biasanya 1–3 menit. Halaman ini memberi tahu saat selesai.', 'info');
      else addToast('Analisis lain sedang berjalan — menunggu hasilnya', 'info');
      setWaiting(r.running?.startedAt || new Date().toISOString());
    } catch (e) { addToast(e.message || 'Gagal memulai analisis', 'error'); }
    finally { setBusy(null); }
  }
  async function decide(rec, decision) {
    setBusy(`${decision}:${rec.id}`);
    try {
      const { item } = await api.post(`/api/admin/ai/recommendations/${rec.id}/decision`, { decision, note: notes[rec.id] || '' });
      replaceItem(item, rec.status);
      addToast(DECISION_TOAST[decision], 'success');
    } catch (e) { addToast(e.message || 'Gagal menyimpan keputusan', 'error'); }
    finally { setBusy(null); }
  }
  async function progress(rec, status) {
    setBusy(`${status}:${rec.id}`);
    try {
      const { item } = await api.post(`/api/admin/ai/recommendations/${rec.id}/progress`, { status, note: notes[rec.id] || '' });
      replaceItem(item, rec.status);
      addToast(status === 'DONE' ? 'Ditandai selesai' : 'Ditandai sedang dikerjakan', 'success');
    } catch (e) { addToast(e.message || 'Gagal menyimpan progres', 'error'); }
    finally { setBusy(null); }
  }
  const copyPrompt = (rec) => copyText(rec.prompt)
    .then(() => addToast('Prompt disalin — tempel di Claude Code', 'success'))
    .catch(() => { setOpenId(rec.id); addToast('Gagal menyalin — buka "Lihat prompt" dan salin manual', 'error'); });
  async function resolveError(g) {
    setBusy(`err:${g.fingerprint}`);
    try {
      await api.post(`/api/admin/ai/errors/${g.fingerprint}/resolve`, {});
      setErrors((list) => list.filter((x) => x.fingerprint !== g.fingerprint));
      addToast('Ditandai beres — muncul lagi bila error terulang', 'success');
    } catch (e) { addToast(e.message || 'Gagal menandai error', 'error'); }
    finally { setBusy(null); }
  }
  async function saveCfg() {
    await save();
    try { setData(await load()); } catch { /* keep the old view */ }
  }

  if (err) return <div style={{ color: '#b91c1c', fontSize: 13.5 }}>{err}</div>;
  if (!data) return <PageSkeleton />;

  const current = REC_FILTERS.find((x) => x.id === filter) || REC_FILTERS[0];
  const items = data.items.filter((r) => !current.statuses || current.statuses.includes(r.status));
  const countOf = (x) => (x.statuses || Object.keys(REC_STATUS)).reduce((s, k) => s + (data.counts?.[k] || 0), 0);
  const lr = data.lastRun;
  const hour = `${String(data.config?.hourWib ?? 6).padStart(2, '0')}.00`;
  const cfgDirty = !!(dirty['ai.recs.enabled'] || dirty['ai.recs.hourWib']);
  const total = countOf(REC_FILTERS[4]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="aiGrid">
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="recFilters" role="group" aria-label="Saring rekomendasi">
            {REC_FILTERS.map((x) => (
              <button key={x.id} type="button" className="recFilter" aria-pressed={filter === x.id} onClick={() => setFilter(x.id)}>
                {x.label} <span className="recCount">{countOf(x)}</span>
              </button>
            ))}
          </div>
          {items.length ? (
            <ul className="recList">
              {items.map((r) => (
                <RecItem key={r.id} r={r} open={openId === r.id} onToggle={() => setOpenId(openId === r.id ? null : r.id)} showStatus={!current.statuses || current.statuses.length > 1}
                  canWrite={canWrite} note={notes[r.id] || ''} setNote={(v) => setNotes((n) => ({ ...n, [r.id]: v }))}
                  busy={busy} onDecide={decide} onProgress={progress} onCopy={copyPrompt} />
              ))}
            </ul>
          ) : (
            <div className="recEmpty">
              <Lightbulb size={22} color="#94a3b8" aria-hidden="true" />
              <p>
                {total === 0
                  ? (usable
                    ? `Belum ada rekomendasi. Analisis pertama berjalan otomatis jam ${hour} WIB, atau klik "Analisis sekarang".`
                    : 'Belum ada rekomendasi. Aktifkan AI Assistant dan isi API key di tab Ringkasan dulu — analisis butuh Claude API.')
                  : filter === 'decide' ? 'Tidak ada usulan yang menunggu keputusan Anda.' : 'Tidak ada rekomendasi dengan status ini.'}
              </p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <Card title="Analisis harian" icon={Lightbulb} tint="amber"
            extra={waiting ? <span style={pillStyle('#b45309', '#fef3c7')}><Loader2 size={12} className="aiSpin" /> Menganalisis…</span> : null}>
            <p style={{ fontSize: 12.5, color: '#475569', margin: '0 0 10px', lineHeight: 1.6 }}>
              Tiap hari jam {hour} WIB AI membaca error server & browser, provisioning / reinstall yang gagal, order macet, tiket 7 hari terakhir,
              dan pertanyaan yang tidak terjawab knowledge base — lalu mengusulkan perbaikan beserta buktinya.
            </p>
            <p style={{ fontSize: 12.5, color: '#0f766e', background: '#f0fdfa', borderRadius: 10, padding: '8px 10px', margin: '0 0 12px', lineHeight: 1.55 }}>
              Tidak ada yang diubah otomatis. Usulan yang Anda setujui dikerjakan lewat Claude Code: salin prompt-nya, atau minta Claude Code membaca
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}> list_recommendations</span> dari MCP NodeKPT.
            </p>
            <div style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.6 }}>
              {lr ? (
                <>
                  <div>
                    Terakhir: <b>{dt(lr.createdAt)}</b>
                    {lr.status === 'ok'
                      ? <> · {lr.meta?.proposed ?? 0} usulan ({lr.meta?.created || 0} baru) · {usd(lr.costUsd)}</>
                      : <span style={{ color: '#b91c1c' }}> · gagal</span>}
                  </div>
                  {lr.status === 'ok' && lr.notes && <div style={{ color: '#64748b', marginTop: 4 }}>{lr.notes}</div>}
                  {lr.status !== 'ok' && lr.error && <div style={{ color: '#b91c1c', marginTop: 4, overflowWrap: 'anywhere' }}>{lr.error}</div>}
                </>
              ) : <span style={{ color: '#64748b' }}>Belum pernah dijalankan.</span>}
            </div>
            {canWrite && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={runNow} disabled={!!waiting || busy === 'run' || !usable}
                  title={!usable ? 'AI Assistant belum aktif / API key belum diisi / batas biaya tercapai' : undefined}>
                  {waiting || busy === 'run' ? <Loader2 size={14} className="aiSpin" /> : <RefreshCw size={14} />} {waiting ? 'Menganalisis…' : 'Analisis sekarang'}
                </button>
              </div>
            )}
          </Card>

          <Card title="Pengaturan" icon={Settings2} tint="slate">
            <div style={{ display: 'grid', gap: 12 }}>
              <Field row={byKey['ai.recs.enabled']} value={form['ai.recs.enabled']} onChange={(v) => set('ai.recs.enabled', v)} disabled={!canWrite} />
              <Field row={byKey['ai.recs.hourWib']} value={form['ai.recs.hourWib']} onChange={(v) => set('ai.recs.hourWib', v)} disabled={!canWrite} />
            </div>
            {canWrite && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={saveCfg} disabled={!cfgDirty || saving}>
                  <CheckCircle2 size={15} /> {saving ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card title="Error terdeteksi — 7 hari" icon={Bug} tint="slate"
        extra={<span style={{ fontSize: 12, color: '#64748b' }}>{errors?.length ? `${errors.length} grup` : ''}</span>}>
        <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 10px', lineHeight: 1.55 }}>
          Error server (5xx) dan error di browser pengunjung, dikelompokkan otomatis. Ini bahan analisis AI; &ldquo;Tandai beres&rdquo; menyembunyikan grup sampai error itu terjadi lagi.
        </p>
        {!errors ? <PageSkeleton /> : errors.length === 0 ? (
          <p style={{ fontSize: 13, color: '#15803d', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={15} /> Tidak ada error tercatat dalam 7 hari terakhir.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="aiTable recErrTable">
              <thead>
                <tr><th>Sumber</th><th>Error</th><th className="errNum">Hari ini</th><th className="errNum">7 hari</th><th>Terakhir</th>{canWrite && <th aria-label="Aksi" />}</tr>
              </thead>
              <tbody>
                {errors.map((g) => (
                  <tr key={g.fingerprint}>
                    <td className="errSrc">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        {g.source === 'client' ? <Monitor size={13} color="#64748b" /> : <Server size={13} color="#64748b" />}
                        <span title={g.source === 'client' && g.sample?.ua ? g.sample.ua : undefined}>{g.source === 'client' ? 'Browser' : 'Server'}</span>
                      </span>
                    </td>
                    <td className="errMsg">
                      <div style={{ color: '#0f172a', fontWeight: 600, overflowWrap: 'anywhere' }}>{g.message}</div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: '#64748b', marginTop: 2, overflowWrap: 'anywhere' }}>
                        {g.method ? `${g.method} ` : ''}{g.route || '—'}{g.statusCode ? ` · ${g.statusCode}` : ''}
                      </div>
                    </td>
                    <td className="errNum" data-label="Hari ini">{g.today}</td>
                    <td className="errNum errTotal" data-label="7 hari">{g.period}</td>
                    <td className="errLast" data-label="Terakhir">{dt(g.lastSeenAt)}</td>
                    {canWrite && (
                      <td className="errAct">
                        <button type="button" className="btn btn-secondary btn-sm" disabled={busy === `err:${g.fingerprint}`} onClick={() => resolveError(g)}>
                          <CheckIcon size={13} /> Tandai beres
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function AdminAiPage() {
  const { addToast } = useToast();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('settings.write');

  // ?tab= opens a tab directly (notification links → /admin/ai?tab=recs). Only read on the client;
  // the server and the first client render both show the skeleton, so there is no mismatch.
  const [tab, setTab] = useState(() => {
    if (typeof window === 'undefined') return 'overview';
    const t = new URLSearchParams(window.location.search).get('tab');
    return TABS.some((x) => x.id === t) ? t : 'overview';
  });
  const [recsNew, setRecsNew] = useState(null);
  const [overview, setOverview] = useState(null);
  const [rows, setRows] = useState(null);
  const [form, setForm] = useState({});
  const [dirty, setDirty] = useState({});
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(null); // 'test' | 'digest'
  const [loadErr, setLoadErr] = useState(null);

  const fetchAll = () => Promise.all([api.get('/api/admin/ai/overview'), api.get('/api/admin/settings/category/ai')]);
  const apply = ([ov, st]) => {
    const list = st.settings || [];
    setOverview(ov);
    setRows(list);
    setForm(Object.fromEntries(list.map((r) => [r.key, r.value])));
    setDirty({});
  };

  useEffect(() => {
    let alive = true;
    fetchAll().then((r) => { if (alive) apply(r); }).catch((e) => { if (alive) setLoadErr(e.message || 'Gagal memuat halaman AI'); });
    return () => { alive = false; };
  }, []);

  async function reload() {
    try { apply(await fetchAll()); } catch (e) { addToast(e.message || 'Gagal memuat ulang', 'error'); }
  }

  const ready = !!overview && !!rows;
  useEffect(() => {
    if (ready) document.getElementById(`ai-tab-${tab}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tab, ready]);

  const byKey = useMemo(() => Object.fromEntries((rows || []).map((r) => [r.key, r])), [rows]);
  const set = (key, v) => { setForm((f) => ({ ...f, [key]: v })); setDirty((d) => ({ ...d, [key]: true })); };
  const hasChanges = Object.values(dirty).some(Boolean) || apiKey.trim().length > 0;

  async function save() {
    const values = {};
    for (const k of FORM_KEYS) if (dirty[k]) values[k] = form[k];
    if (apiKey.trim()) values['ai.anthropicApiKey'] = apiKey.trim();
    if (!Object.keys(values).length) return;
    setSaving(true);
    try {
      await api.put('/api/admin/settings', { values });
      addToast('Pengaturan AI tersimpan', 'success');
      setApiKey('');
      await reload();
    } catch (e) { addToast(e.message || 'Gagal menyimpan pengaturan AI', 'error'); }
    finally { setSaving(false); }
  }

  async function testConnection() {
    setBusy('test');
    try {
      const r = await api.post('/api/admin/ai/test', {});
      addToast(`Terhubung — ${MODEL_LABEL[r.model] || r.model} menjawab "${r.reply}" (${(r.latencyMs / 1000).toFixed(1)} dtk, ${usd(r.costUsd)})`, 'success');
      await reload();
    } catch (e) { addToast(e.message || 'Tes koneksi gagal', 'error'); }
    finally { setBusy(null); }
  }

  async function sendDigest() {
    if (!window.confirm('Kirim ringkasan harian sekarang ke semua Super Admin (notifikasi + email)?')) return;
    setBusy('digest');
    try {
      const r = await api.post('/api/admin/ai/digest/run', {});
      addToast(`Ringkasan terkirim ke ${r.sent} Super Admin`, 'success');
      await reload();
    } catch (e) { addToast(e.message || 'Gagal mengirim ringkasan', 'error'); }
    finally { setBusy(null); }
  }

  if (loadErr) {
    return <div style={{ maxWidth: 640, padding: 20, background: '#fff', border: '1px solid #fecaca', borderRadius: 12, color: '#b91c1c', fontSize: 14 }}>{loadErr}</div>;
  }
  if (!overview || !rows) return <PageSkeleton />;

  const st = overview.status;
  const newRecs = recsNew ?? overview.recommendations?.awaitingDecision ?? 0;
  const selectTab = (id) => {
    setTab(id);
    try { window.history.replaceState(null, '', id === 'overview' ? window.location.pathname : `?tab=${id}`); } catch { /* ignore */ }
  };
  const month = st.month || {};
  const budget = Number(st.budgetUsd || 0);
  const pct = budget > 0 ? Math.min(100, (month.costUsd / budget) * 100) : 100;
  const barColor = pct >= 90 ? '#dc2626' : pct >= 70 ? '#d97706' : '#0d9488';
  const keyRow = byKey['ai.anthropicApiKey'];
  const pill = st.usable
    ? { fg: '#15803d', bg: '#dcfce7', text: 'Aktif' }
    : st.enabled ? { fg: '#b45309', bg: '#fef3c7', text: 'Aktif, tapi terhenti' } : { fg: '#475569', bg: '#f1f5f9', text: 'Nonaktif' };
  const steps = [
    { done: !!st.configured, text: <>Buat API key di <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" style={{ color: '#0d9488', fontWeight: 600 }}>console.anthropic.com <ExternalLink size={11} /></a> (menu API Keys).</> },
    { done: !!st.configured, text: 'Isi saldo / metode bayar di Console (Billing). Tagihan API terpisah dari langganan Claude Pro — bisa juga pasang batas pengeluaran di sana.' },
    { done: !!st.configured && st.enabled, text: 'Tempel API key di form di bawah, centang "Aktifkan AI Assistant", lalu Simpan.' },
    { done: overview.recent.some((r) => r.status === 'ok'), text: 'Klik "Tes koneksi", lalu di tab Fitur agen klik "Jalankan tes" dan di tab Skills klik "Sinkronkan".' },
  ];

  return (
    <div style={{ maxWidth: 1180 }}>
      <style>{`
        .aiGrid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 16px; align-items: start; }
        .aiWrap { container-type: inline-size; }
        @container (max-width: 860px) { .aiGrid { grid-template-columns: minmax(0, 1fr); } }
        .aiTable { width: 100%; border-collapse: collapse; font-size: 12.5px; min-width: 640px; }
        .aiTable th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; color: #94a3b8; font-weight: 700; padding: 4px 10px 8px; }
        .aiTable td { padding: 9px 10px; border-top: 1px solid #f1f5f9; color: #334155; vertical-align: top; }
        .aiTabs { display: flex; gap: 6px; margin-bottom: 16px; overflow-x: auto; padding-bottom: 2px; }
        .aiTab { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 999px; border: 1px solid #e2e8f0; background: #fff; color: #334155; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .aiTab:hover { border-color: #cbd5e1; }
        .aiTab[aria-selected="true"] { background: #0d9488; border-color: #0d9488; color: #fff; }
        .aiTab:focus-visible { outline: 2px solid #0d9488; outline-offset: 2px; }
        .aiTabCount { min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; background: #dc2626; color: #fff; font-size: 11px; font-weight: 800; display: inline-flex; align-items: center; justify-content: center; }
        .recFilters { display: flex; gap: 6px; flex-wrap: wrap; }
        .recFilter { display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 7px; border: 1px solid #e2e8f0; background: #fff; color: #334155; font-size: 12.5px; font-weight: 600; cursor: pointer; }
        .recFilter:hover { border-color: #cbd5e1; }
        .recFilter[aria-pressed="true"] { background: #0f172a; border-color: #0f172a; color: #fff; }
        .recFilter:focus-visible, .recHead:focus-visible { outline: 2px solid #0d9488; outline-offset: 2px; }
        .recCount { font-size: 11.5px; font-weight: 700; opacity: .75; font-variant-numeric: tabular-nums; }
        .recList { list-style: none; margin: 0; padding: 0; background: #fff; border: 1px solid #eef2f7; border-radius: 14px; box-shadow: ${CARD_SHADOW}; }
        .recItem { padding: 13px 16px 14px; min-width: 0; }
        .recItem + .recItem { border-top: 1px solid #f1f5f9; }
        .recHead { display: flex; align-items: flex-start; gap: 9px; width: 100%; background: none; border: 0; padding: 0; text-align: left; cursor: pointer; color: #0f172a; border-radius: 7px; }
        .recTitle { flex: 1; min-width: 0; font-size: 14px; font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
        .recHead:hover .recTitle { color: #0f766e; }
        .recChevron { flex-shrink: 0; margin-top: 2px; color: #94a3b8; transition: transform .2s cubic-bezier(.16,1,.3,1); }
        .recHead[aria-expanded="true"] .recChevron { transform: rotate(180deg); }
        .recMeta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 7px; font-size: 12px; color: #64748b; }
        .recSummary { margin: 7px 0 0; font-size: 13px; color: #334155; line-height: 1.55; overflow-wrap: anywhere; }
        .recBody { margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; display: grid; gap: 12px; }
        .recSections { margin: 0; display: grid; gap: 10px; }
        .recSections dt { font-size: 11.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: .03em; margin-bottom: 2px; }
        .recSections dd { margin: 0; font-size: 13px; color: #1e293b; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
        .recRefs { display: flex; flex-wrap: wrap; gap: 6px; }
        .recRefs code { font-family: var(--font-mono); font-size: 11.5px; background: #f1f5f9; color: #334155; border-radius: 6px; padding: 2px 7px; overflow-wrap: anywhere; }
        .recNotes p { margin: 0 0 4px; font-size: 12.5px; color: #334155; line-height: 1.55; overflow-wrap: anywhere; }
        .recPrompt summary { font-size: 12.5px; font-weight: 600; color: #0f766e; cursor: pointer; }
        .recPrompt pre { margin: 8px 0 0; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; font-family: var(--font-mono); font-size: 12px; line-height: 1.55; color: #0f172a; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 320px; overflow-y: auto; }
        .recDecide { display: grid; gap: 6px; }
        .recDecide label { font-size: 12.5px; font-weight: 700; color: #334155; }
        .recDecide textarea { width: 100%; font-size: 13px; resize: vertical; line-height: 1.5; }
        .recActions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
        .recReject { color: #b91c1c; }
        .recStamp { margin: 0; font-size: 11.5px; color: #94a3b8; }
        .recEmpty { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; padding: 28px 16px; background: #fff; border: 1px dashed #e2e8f0; border-radius: 14px; }
        .recEmpty p { margin: 0; max-width: 420px; font-size: 13px; color: #64748b; line-height: 1.55; }
        .recErrTable td.errSrc, .recErrTable td.errLast, .recErrTable td.errAct { white-space: nowrap; }
        .recErrTable td.errMsg { min-width: 260px; }
        .recErrTable .errNum { text-align: right; font-variant-numeric: tabular-nums; }
        .recErrTable td.errTotal { font-weight: 700; }
        @container (max-width: 640px) {
          .recErrTable, .recErrTable tbody { display: block; min-width: 0; }
          .recErrTable thead { display: none; }
          .recErrTable tr { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 11px 0; border-top: 1px solid #f1f5f9; }
          .recErrTable tbody tr:first-child { border-top: 0; padding-top: 2px; }
          .recErrTable td { border: 0; padding: 0; }
          .recErrTable td.errMsg { flex-basis: 100%; order: -1; min-width: 0; }
          .recErrTable .errNum { text-align: left; }
          .recErrTable td[data-label]::before { content: attr(data-label) " "; color: #94a3b8; font-weight: 600; }
          .recErrTable td.errAct { margin-left: auto; }
        }
        @media (prefers-reduced-motion: reduce) { .recChevron { transition: none; } }
        .tkLinkBtnAi { background: none; border: 0; padding: 0; color: #0d9488; font-weight: 600; cursor: pointer; font-size: inherit; }
        @keyframes aiSpin { to { transform: rotate(360deg); } }
        .aiSpin { animation: aiSpin 1s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .aiSpin { animation: none; } }
      `}</style>
      <div className="aiWrap">
        <header style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <div style={{ flex: '1 1 420px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 24, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>AI Assistant</h1>
              <span style={{ fontSize: 12, fontWeight: 700, color: pill.fg, background: pill.bg, padding: '3px 10px', borderRadius: 999 }}>{pill.text}</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#64748b', lineHeight: 1.55, maxWidth: 760 }}>
              Agen Claude yang menyelidiki tiket (layanan, invoice, knowledge base, memory pelanggan) lalu menyusun draf balasan — staf tetap yang mengirim — plus ringkasan operasional harian
              dan rekomendasi perbaikan yang menunggu persetujuan Anda.
              Tagihan Claude API dihitung per pemakaian, terpisah dari langganan Claude Pro.
            </p>
            {st.blockedMessage && st.enabled && (
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#b45309' }}>{st.blockedMessage}</p>
            )}
          </div>
        </header>

        <div className="aiTabs" role="tablist" aria-label="Bagian AI Assistant">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" id={`ai-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`ai-panel-${t.id}`}
              className="aiTab" onClick={() => selectTab(t.id)}>
              <t.Icon size={14} /> {t.label}
              {t.id === 'recs' && newRecs > 0 && <span className="aiTabCount" aria-label={`${newRecs} menunggu keputusan`}>{newRecs}</span>}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`ai-panel-${tab}`} aria-labelledby={`ai-tab-${tab}`}>
          {tab === 'agent' && <AgentTab overview={overview} byKey={byKey} form={form} set={set} canWrite={canWrite} save={save} saving={saving} hasChanges={hasChanges} />}
          {tab === 'skills' && <SkillsTab canWrite={canWrite} usable={st.usable} />}
          {tab === 'memory' && <MemoryTab canWrite={canWrite} />}
          {tab === 'knowledge' && <KnowledgeTab goToSettings={() => setTab('overview')} />}
          {tab === 'mcp' && <McpTab byKey={byKey} form={form} set={set} canWrite={canWrite} save={save} saving={saving} dirty={dirty} />}
          {tab === 'recs' && <RecsTab byKey={byKey} form={form} set={set} canWrite={canWrite} save={save} saving={saving} dirty={dirty} usable={st.usable} onCountChange={setRecsNew} />}
          {tab === 'overview' && (
            <>
              <div className="aiGrid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
                  <Card title="Pengaturan" icon={Settings2} tint="teal"
                    extra={!canWrite && <span style={{ fontSize: 11.5, color: '#94a3b8' }}>hanya baca</span>}>
                    <div style={{ display: 'grid', gap: 14 }}>
                      <Field row={byKey['ai.enabled']} value={form['ai.enabled']} onChange={(v) => set('ai.enabled', v)} disabled={!canWrite} />
                      {keyRow && (
                        <div>
                          <label htmlFor="ai-key" style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#334155', marginBottom: 5 }}>
                            <KeyRound size={13} style={{ verticalAlign: -2 }} /> {keyRow.label}
                          </label>
                          <input id="ai-key" className="form-input" type="password" autoComplete="off" spellCheck={false} disabled={!canWrite}
                            value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                            placeholder={keyRow.isSet ? `Tersimpan (${keyRow.value}) — isi hanya untuk mengganti` : 'sk-ant-…'}
                            style={{ width: '100%', fontSize: 13.5, fontFamily: 'var(--font-mono)' }} />
                          {keyRow.help && <p style={{ fontSize: 12, color: '#64748b', margin: '5px 0 0', lineHeight: 1.45 }}>{keyRow.help}</p>}
                        </div>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 14 }}>
                        <Field row={byKey['ai.model']} value={form['ai.model']} onChange={(v) => set('ai.model', v)} disabled={!canWrite} />
                        <Field row={byKey['ai.effort']} value={form['ai.effort']} onChange={(v) => set('ai.effort', v)} disabled={!canWrite} />
                      </div>
                      <Field row={byKey['ai.monthlyBudgetUsd']} value={form['ai.monthlyBudgetUsd']} onChange={(v) => set('ai.monthlyBudgetUsd', v)} disabled={!canWrite} />
                      <Field row={byKey['ai.support.autoDraft']} value={form['ai.support.autoDraft']} onChange={(v) => set('ai.support.autoDraft', v)} disabled={!canWrite} />
                      <Field row={byKey['ai.digest.enabled']} value={form['ai.digest.enabled']} onChange={(v) => set('ai.digest.enabled', v)} disabled={!canWrite} />
                      <Field row={byKey['ai.digest.hourWib']} value={form['ai.digest.hourWib']} onChange={(v) => set('ai.digest.hourWib', v)} disabled={!canWrite} />
                      <Field row={byKey['ai.instructions']} value={form['ai.instructions']} onChange={(v) => set('ai.instructions', v)} disabled={!canWrite} />
                      <Field row={byKey['ai.knowledge']} value={form['ai.knowledge']} onChange={(v) => set('ai.knowledge', v)} disabled={!canWrite} />
                      {canWrite && (
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={testConnection} disabled={!st.configured || !!busy || hasChanges}
                            title={hasChanges ? 'Simpan perubahan dulu' : undefined}>
                            <PlugZap size={15} /> {busy === 'test' ? 'Menguji…' : 'Tes koneksi'}
                          </button>
                          <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={!hasChanges || saving}>
                            <CheckCircle2 size={15} /> {saving ? 'Menyimpan…' : 'Simpan'}
                          </button>
                        </div>
                      )}
                    </div>
                  </Card>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
                  <Card title="Biaya bulan ini" icon={Gauge} tint="violet">
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 26, fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{usd(month.costUsd)}</span>
                      <span style={{ fontSize: 13, color: '#64748b' }}>dari batas {usd(budget)}</span>
                    </div>
                    {overview.usdIdr && <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>≈ {idr(month.costUsd * overview.usdIdr)} (kurs {idr(overview.usdIdr)}/USD)</div>}
                    <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Pemakaian batas biaya bulanan"
                      style={{ height: 8, background: '#f1f5f9', borderRadius: 999, marginTop: 12, overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: 999 }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 14, fontSize: 12.5 }}>
                      <div><div style={{ color: '#94a3b8' }}>Panggilan</div><div style={{ fontWeight: 700, color: '#0f172a' }}>{month.calls || 0}</div></div>
                      <div><div style={{ color: '#94a3b8' }}>Token input</div><div style={{ fontWeight: 700, color: '#0f172a' }}>{(month.inputTokens || 0).toLocaleString('id-ID')}</div></div>
                      <div><div style={{ color: '#94a3b8' }}>Token output</div><div style={{ fontWeight: 700, color: '#0f172a' }}>{(month.outputTokens || 0).toLocaleString('id-ID')}</div></div>
                    </div>
                    <p style={{ fontSize: 12, color: '#64748b', margin: '12px 0 0', lineHeight: 1.5 }}>
                      Model <b>{MODEL_LABEL[st.model] || st.model}</b>, effort <b>{st.effort}</b>.
                      {overview.drafts?.month ? <> Rata-rata {usd(overview.drafts.avgCostUsd)} per draf tiket ({overview.drafts.month} draf bulan ini).</> : ' Biaya dihitung dari token yang benar-benar dipakai.'}
                    </p>
                  </Card>

                  {(!st.configured || !st.enabled) && (
                    <Card title="Cara mulai" icon={Sparkles} tint="amber">
                      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: 10 }}>
                        {steps.map((s, i) => (
                          <li key={i} style={{ display: 'flex', gap: 9, fontSize: 13, color: '#334155', lineHeight: 1.5 }}>
                            {s.done ? <CheckCircle2 size={16} color="#15803d" style={{ flexShrink: 0, marginTop: 2 }} /> : <Circle size={16} color="#cbd5e1" style={{ flexShrink: 0, marginTop: 2 }} />}
                            <span>{s.text}</span>
                          </li>
                        ))}
                      </ol>
                    </Card>
                  )}

                  <Card title="Ringkasan harian" icon={FileText} tint="blue"
                    extra={canWrite && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={sendDigest} disabled={!st.usable || !!busy}>
                        <Send size={14} /> {busy === 'digest' ? 'Mengirim…' : 'Kirim sekarang'}
                      </button>
                    )}>
                    <p style={{ fontSize: 12.5, color: '#64748b', margin: '0 0 10px', lineHeight: 1.5 }}>
                      {st.digestEnabled ? `Dikirim otomatis tiap hari mulai jam ${String(st.digestHourWib).padStart(2, '0')}.00 WIB ke semua Super Admin (notifikasi + email).` : 'Ringkasan harian sedang dimatikan.'}
                    </p>
                    {overview.lastDigest ? (
                      <>
                        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>Terakhir: {dt(overview.lastDigest.createdAt)} · {usd(overview.lastDigest.costUsd)}</div>
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.6, color: '#1e293b', background: '#f8fafc', border: '1px solid #eef2f7', borderRadius: 10, padding: '10px 12px', maxHeight: 320, overflowY: 'auto' }}>
                          {overview.lastDigest.text}
                        </div>
                      </>
                    ) : (
                      <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada ringkasan yang terkirim.</div>
                    )}
                  </Card>
                </div>
              </div>

              <div style={{ marginTop: 16 }}>
                <Card title="Aktivitas AI terbaru" icon={Activity} tint="slate">
                  {overview.recent.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: '#94a3b8' }}>Belum ada pemakaian AI. Setelah aktif, draf tiket dan ringkasan harian muncul di sini beserta biayanya.</div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table className="aiTable">
                        <thead>
                          <tr><th>Waktu</th><th>Fitur</th><th>Tiket</th><th>Model</th><th style={{ textAlign: 'right' }}>Token in / out</th><th style={{ textAlign: 'right' }}>Langkah · sumber</th><th style={{ textAlign: 'right' }}>Biaya</th><th>Status</th></tr>
                        </thead>
                        <tbody>
                          {overview.recent.map((r) => (
                            <tr key={r.id}>
                              <td style={{ whiteSpace: 'nowrap', color: '#64748b' }}>{dt(r.createdAt)}</td>
                              <td>{FEATURE[r.feature] || r.feature}</td>
                              <td>{r.ticketId ? <Link href={`/admin/tickets/${r.ticketId}`} style={{ color: '#0d9488', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>#{r.ticketId.slice(0, 8)}</Link> : '—'}</td>
                              <td>{MODEL_LABEL[r.model] || r.model || '—'}</td>
                              <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{(r.inputTokens || 0).toLocaleString('id-ID')} / {(r.outputTokens || 0).toLocaleString('id-ID')}</td>
                              <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: '#64748b' }}>{r.steps != null ? `${r.steps} · ${r.sources ?? 0}` : '—'}</td>
                              <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{usd(r.costUsd)}</td>
                              <td>
                                {r.status === 'ok'
                                  ? <span title={r.degraded ? 'Mode aman: sebagian fitur agen dilewati' : undefined} style={pillStyle(r.degraded ? '#b45309' : '#15803d', r.degraded ? '#fef3c7' : '#dcfce7')}>{r.degraded ? 'OK (aman)' : 'OK'}</span>
                                  : r.status === 'running'
                                    ? <span style={pillStyle('#5b21b6', '#ede9fe')}>Berjalan</span>
                                    : <span title={r.error || ''} style={{ ...pillStyle('#b91c1c', '#fee2e2'), cursor: r.error ? 'help' : 'default' }}>{r.status === 'refused' ? 'Ditolak' : 'Gagal'}</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
