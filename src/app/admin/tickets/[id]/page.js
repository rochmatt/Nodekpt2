'use client';

/**
 * Admin ticket detail — the support agent's workspace for ONE ticket.
 *
 *   Main column: the conversation as a single timeline (the reporter's messages, staff replies and
 *   internal notes, oldest first) and the composer (reply to the user / internal note, macros,
 *   Ctrl+Enter, per-ticket draft kept in localStorage).
 *   Side panel: who is asking (+ their other tickets), what they run (their latest orders and the
 *   host/IP each delivered — the one the ticket mentions is flagged), handling (assignee, priority,
 *   category, tags — each saves on change) and SLA / timeline.
 *
 * Backed by GET /api/support/tickets/:id (admins also receive internal notes), GET
 * /api/admin/tickets/:id/context, and PUT /api/admin/tickets/:id{,/assign,/meta}. The thread
 * refreshes every 30 s while the tab is visible, without touching the draft. Admin copy is
 * Indonesian-only by convention.
 */
import { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, AlertTriangle, CheckCircle2, Clock, Copy, Check, ExternalLink, Lock, MessageSquare,
  BookOpen, ChevronDown, Search, Send, RotateCcw, XCircle, User, Server, Tag, Timer, UserCheck,
  ListChecks, X, Inbox, Sparkles, RefreshCw, Loader2,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { useAuth } from '../../../components/AuthProvider';
import { PageSkeleton } from '../../../components/Skeleton';
import styles from '../../../components/dashboard.module.css';

const CARD_SHADOW = '0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)';
const TINT = {
  teal: { bg: '#f0fdfa', fg: '#0d9488' }, blue: { bg: '#eff6ff', fg: '#2563eb' },
  amber: { bg: '#fffbeb', fg: '#d97706' }, violet: { bg: '#f5f3ff', fg: '#7c3aed' },
  slate: { bg: '#f1f5f9', fg: '#475569' },
};
const STATUS_LABEL = { OPEN: 'Open', IN_PROGRESS: 'In Progress', RESOLVED: 'Resolved', CLOSED: 'Closed' };
const PRIORITY = {
  LOW: { fg: '#15803d', bg: '#dcfce7' }, MEDIUM: { fg: '#a16207', bg: '#fef9c3' },
  HIGH: { fg: '#c2410c', bg: '#ffedd5' }, URGENT: { fg: '#b91c1c', bg: '#fee2e2' },
};
const CATEGORY = { TECHNICAL: 'Teknis', BILLING: 'Billing', ACCOUNT: 'Akun', ABUSE: 'Abuse', OTHER: 'Lainnya' };
const MAX_LEN = 5000;
const POLL_MS = 30000;

const dt = (d) => (d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
function dur(ms) {
  const min = Math.max(0, Math.round(Math.abs(ms) / 60000));
  if (min < 60) return `${min} mnt`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} jam ${min % 60} mnt` : `${h} jam`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} hari ${h % 24} jam` : `${d} hari`;
}
function rel(d) {
  if (!d) return '—';
  const ms = Date.now() - new Date(d).getTime();
  if (ms < 60000) return 'baru saja';
  return `${dur(ms)} lalu`;
}
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const statusClass = (s) => ({ OPEN: styles.statusOpen, IN_PROGRESS: styles.statusInProgress, RESOLVED: styles.statusResolved, CLOSED: styles.statusClosed }[s] || '');
const orderStatusClass = (s) => ({
  PENDING_PAYMENT: styles.statusPendingPayment, PAID: styles.statusPaid, SELLER_REVIEW: styles.statusSellerReview,
  PROVISIONING: styles.statusProvisioning, ACTIVE: styles.statusActive, SUSPENDED: styles.statusSuspended,
  COMPLETED: styles.statusCompleted, CANCELLED: styles.statusCancelled, EXPIRED: styles.statusExpired,
}[s] || '');

// Draft per ticket, so a refresh or a detour to another tab never loses a half-written reply.
const draftKey = (id) => `nodekpt:ticketDraft:${id}`;
function readDraft(id) {
  if (typeof window === 'undefined') return { text: '', internal: false };
  try { const d = JSON.parse(window.localStorage.getItem(draftKey(id)) || 'null'); return { text: String(d?.text || ''), internal: !!d?.internal }; }
  catch { return { text: '', internal: false }; }
}
function writeDraft(id, text, internal) {
  try {
    if (text) window.localStorage.setItem(draftKey(id), JSON.stringify({ text, internal }));
    else window.localStorage.removeItem(draftKey(id));
  } catch { /* storage unavailable: the draft just isn't kept */ }
}

function Card({ title, icon: Icon, tint = 'teal', extra, children, bodyStyle }) {
  const t = TINT[tint] || TINT.teal;
  return (
    <section style={{ background: '#fff', border: '1px solid #eef2f7', borderRadius: 14, boxShadow: CARD_SHADOW, minWidth: 0 }}>
      {/* Wraps on a phone: wide header actions (Draf AI + Macro) move to their own line
          instead of squeezing the title to one word per line. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, rowGap: 8, flexWrap: 'wrap', padding: '13px 16px', borderBottom: '1px solid #f4f6fa' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 9, background: t.bg, color: t.fg, flexShrink: 0 }}>{Icon && <Icon size={15} />}</span>
        <h2 style={{ fontWeight: 700, fontSize: 13.5, color: '#0f172a', margin: 0, flex: '1 1 120px', minWidth: 0 }}>{title}</h2>
        {extra && <div style={{ marginLeft: 'auto', maxWidth: '100%' }}>{extra}</div>}
      </div>
      <div style={{ padding: '12px 16px 14px', ...bodyStyle }}>{children}</div>
    </section>
  );
}

function Row({ label, children }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 14, padding: '8px 0', borderTop: '1px solid #f4f6fa' }}>
      <span style={{ color: '#64748b', fontSize: 12.5, flexShrink: 0 }}>{label}</span>
      <span style={{ color: '#334155', fontWeight: 600, fontSize: 12.5, textAlign: 'right', minWidth: 0, wordBreak: 'break-word' }}>{children}</span>
    </div>
  );
}

function Pill({ fg, bg, children, title }) {
  return (
    <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, color: fg, background: bg, padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap' }}>
      {children}
    </span>
  );
}

function CopyButton({ value, label }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(String(value)); setDone(true); setTimeout(() => setDone(false), 1500); }
    catch { /* clipboard blocked (insecure context) — nothing to do */ }
  }
  return (
    <button type="button" onClick={copy} className="tkIconBtn" aria-label={done ? 'Tersalin' : label} title={done ? 'Tersalin' : label}>
      {done ? <Check size={13} color="#0d9488" /> : <Copy size={13} />}
    </button>
  );
}

function MacroPicker({ vars, onInsert }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && list === null) {
      api.get('/api/admin/macros').then((r) => setList(r.macros || [])).catch(() => setList([]));
    }
  }
  function insert(m) {
    // Same substitution as the server (supportService.applyMacroVariables); the server fills
    // anything left on submit, so a raw {{placeholder}} never reaches the user.
    onInsert(String(m.body).replace(/\{\{\s*(\w+)\s*\}\}/g, (_x, k) => (vars[k] != null && vars[k] !== '' ? vars[k] : `{{${k}}}`)));
    setOpen(false); setQ('');
  }
  const needle = q.trim().toLowerCase();
  const shown = (list || []).filter((m) => !needle || `${m.title} ${m.category || ''} ${m.body}`.toLowerCase().includes(needle));

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <button type="button" onClick={toggle} className="btn btn-secondary btn-sm" aria-expanded={open}>
        <BookOpen size={14} /> Macro <ChevronDown size={13} />
      </button>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 'min(340px, 86vw)', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, boxShadow: '0 12px 32px -8px rgba(15,23,42,0.22)', zIndex: 50, overflow: 'hidden' }}>
          <div style={{ padding: 8, borderBottom: '1px solid #f1f5f9', position: 'relative' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)' }} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari macro…" aria-label="Cari macro"
              className="form-input" style={{ width: '100%', padding: '7px 10px 7px 30px', fontSize: 13 }} />
          </div>
          <div style={{ maxHeight: 300, overflowY: 'auto' }}>
            {list === null ? (
              <div style={{ padding: 14, fontSize: 12.5, color: '#64748b' }}>Memuat macro…</div>
            ) : shown.length === 0 ? (
              <div style={{ padding: 14, fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
                {list.length === 0 ? 'Belum ada macro.' : 'Tidak ada macro yang cocok.'}
              </div>
            ) : shown.map((m) => (
              <button key={m.id} type="button" onClick={() => insert(m)} className="tkMacroItem">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13, color: '#0f172a' }}>
                  {m.title}
                  {m.category && <span style={{ fontSize: 10.5, fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '1px 6px', borderRadius: 5 }}>{m.category}</span>}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: '#64748b', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.body}</span>
              </button>
            ))}
          </div>
          <Link href="/admin/macros" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', borderTop: '1px solid #f1f5f9', fontSize: 12, fontWeight: 600, color: '#0d9488', textDecoration: 'none' }}>
            <ExternalLink size={12} /> Kelola macro
          </Link>
        </div>
      )}
    </div>
  );
}

function Message({ item }) {
  const kind = item.kind; // 'user' | 'staff' | 'internal'
  const look = {
    user: { bg: '#fff', bd: '#e2e8f0', av: { bg: '#e2e8f0', fg: '#334155' }, chip: item.origin ? 'Pesan awal' : 'Pelapor', chipC: TINT.slate },
    staff: { bg: '#f0fdfa', bd: '#ccfbf1', av: { bg: '#99f6e4', fg: '#115e59' }, chip: 'Staff', chipC: { bg: '#ccfbf1', fg: '#0f766e' } },
    internal: { bg: '#fffbeb', bd: '#fde68a', av: { bg: '#fde68a', fg: '#92400e' }, chip: 'Catatan internal', chipC: { bg: '#fef3c7', fg: '#92400e' } },
  }[kind];
  return (
    <li style={{ display: 'flex', gap: 12, listStyle: 'none' }}>
      <span aria-hidden="true" style={{ flexShrink: 0, width: 34, height: 34, borderRadius: '50%', background: look.av.bg, color: look.av.fg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, marginTop: 2 }}>
        {kind === 'internal' ? <Lock size={14} /> : initials(item.user?.name)}
      </span>
      <div style={{ flex: 1, minWidth: 0, background: look.bg, border: `1px solid ${look.bd}`, borderRadius: 12, padding: '10px 14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
          <strong style={{ fontSize: 13.5, color: '#0f172a' }}>{item.user?.name || 'User'}</strong>
          <span style={{ fontSize: 10.5, fontWeight: 700, color: look.chipC.fg, background: look.chipC.bg, padding: '1px 7px', borderRadius: 5 }}>{look.chip}</span>
          <time dateTime={item.createdAt} title={dt(item.createdAt)} style={{ marginLeft: 'auto', fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>{rel(item.createdAt)}</time>
        </div>
        <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 14, lineHeight: 1.6, color: kind === 'internal' ? '#78350f' : '#1e293b' }}>{String(item.message || '').trim()}</div>
      </div>
    </li>
  );
}

const MODEL_LABEL = { 'claude-opus-5-5': 'Opus 5.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-opus-5': 'Opus 5', 'claude-opus-4-8': 'Opus 4.8', 'claude-sonnet-5': 'Sonnet 5' };
const usdAi = (n) => { const v = Number(n || 0); return `$${v < 1 ? v.toFixed(4) : v.toFixed(2)}`; };

const STEP_LABEL = {
  memory: 'Memory', list_services: 'Cek layanan', get_vps_status: 'Status VPS', list_invoices: 'Daftar invoice', get_invoice: 'Cek invoice',
  get_customer_overview: 'Profil pelanggan', list_tickets: 'Tiket lain', get_ticket: 'Baca tiket', search_knowledge: 'Cari knowledge base',
  search_catalog: 'Cari katalog', submit_draft_triage: 'Triage', 'skill/code': 'Baca SOP (skill)',
};
const SKILL_LABEL = { support: 'SOP support', billing: 'SOP billing', sales: 'SOP sales' };

/** Reply text with citation markers [n] after each cited passage (markers are display-only). */
function CitedReply({ draft }) {
  const segs = Array.isArray(draft.segments) && draft.segments.length ? draft.segments : [{ text: draft.reply, refs: [] }];
  return segs.map((s, i) => (
    <span key={i}>
      {s.text}
      {(s.refs || []).map((n) => {
        const src = draft.sources?.[n - 1];
        return <sup key={n} title={src ? `${src.title}${src.quotes?.[0] ? ` — “${src.quotes[0]}”` : ''}` : undefined}
          style={{ color: '#6d28d9', fontWeight: 700, fontSize: 10.5, marginLeft: 1, cursor: 'help' }}>[{n}]</sup>;
      })}
    </span>
  ));
}

/** The ticket's AI reply draft: text to use in the composer, staff-only summary/notes, triage hints. */
function AiDraftPanel({ draft, drafting, pendingSince, stale, canApplyMeta, metaBusy, onUse, onRegenerate, onApplySuggestions, onHide }) {
  if (!draft) {
    return (
      <div className="tkAiPanel" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#5b21b6', fontSize: 13 }}>
        <Loader2 size={15} className="tkSpin" /> Agen AI sedang menyelidiki tiket (layanan, invoice, knowledge base) lalu menyusun draf… biasanya 20–90 detik.
        {pendingSince && <span style={{ color: '#7c6f9f', fontSize: 11.5 }}>mulai {rel(pendingSince)}</span>}
      </div>
    );
  }
  const pr = PRIORITY[draft.suggestedPriority];
  const notes = String(draft.notes || '').trim();
  const steps = Array.isArray(draft.steps) ? draft.steps : [];
  const sources = Array.isArray(draft.sources) ? draft.sources : [];
  return (
    <div className="tkAiPanel" aria-live="polite">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <Sparkles size={15} color="#7c3aed" />
        <strong style={{ fontSize: 13, color: '#4c1d95' }}>Draf AI</strong>
        <span title={dt(draft.createdAt)} style={{ fontSize: 11.5, color: '#7c6f9f' }}>
          {rel(draft.createdAt)} · {MODEL_LABEL[draft.model] || draft.model} · {usdAi(draft.costUsd)}{draft.auto ? ' · otomatis' : ''}
        </span>
        {draft.skillUsed && SKILL_LABEL[draft.skillUsed] && <Pill fg="#5b21b6" bg="#ede9fe">{SKILL_LABEL[draft.skillUsed]}</Pill>}
        {draft.needsHuman && <Pill fg="#b45309" bg="#fef3c7">Perlu tindakan staff</Pill>}
        {stale && <Pill fg="#b45309" bg="#fef3c7">Ada pesan baru sejak draf ini</Pill>}
        {drafting && <Pill fg="#5b21b6" bg="#ede9fe"><Loader2 size={11} className="tkSpin" /> menyusun draf baru…</Pill>}
        <button type="button" className="tkIconBtn" style={{ marginLeft: 'auto' }} onClick={onHide} aria-label="Sembunyikan draf AI" title="Sembunyikan"><X size={14} /></button>
      </div>
      <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 13.5, lineHeight: 1.6, color: '#1e1b4b', background: '#fff', border: '1px solid #e9e5ff', borderRadius: 9, padding: '10px 12px', maxHeight: 280, overflowY: 'auto' }}>
        <CitedReply draft={draft} />
      </div>
      {sources.length > 0 && (
        <ol style={{ margin: '8px 0 0', padding: '0 0 0 18px', fontSize: 12, color: '#475569', lineHeight: 1.5, display: 'grid', gap: 2 }}>
          {sources.map((s, i) => (
            <li key={i} title={(s.quotes || []).join('\n\n') || undefined}>
              {/^https?:\/\//.test(s.source)
                ? <a href={s.source} target="_blank" rel="noopener noreferrer" style={{ color: '#6d28d9', fontWeight: 600 }}>{s.title}</a>
                : <strong style={{ color: '#334155' }}>{s.title}</strong>}
              {s.quotes?.[0] && <span style={{ color: '#7c6f9f' }}> — “{s.quotes[0].length > 140 ? `${s.quotes[0].slice(0, 140)}…` : s.quotes[0]}”</span>}
            </li>
          ))}
        </ol>
      )}
      {draft.degraded && (
        <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#b45309' }}>Dibuat dalam mode aman (sebagian fitur agen dilewati): {draft.degraded}</p>
      )}
      {(draft.summary || (notes && notes !== '-')) && (
        <div style={{ marginTop: 9, fontSize: 12.5, color: '#475569', lineHeight: 1.55, display: 'grid', gap: 4 }}>
          {draft.summary && <div><strong style={{ color: '#334155' }}>Ringkasan:</strong> {draft.summary}</div>}
          {notes && notes !== '-' && <div style={{ whiteSpace: 'pre-wrap' }}><strong style={{ color: '#334155' }}>Catatan untuk staff:</strong> {notes}</div>}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 9 }}>
        <span style={{ fontSize: 11.5, color: '#7c6f9f' }}>Saran:</span>
        {pr && <Pill fg={pr.fg} bg={pr.bg}>{draft.suggestedPriority}</Pill>}
        {draft.suggestedCategory && <Pill fg="#475569" bg="#f1f5f9"><Tag size={11} /> {CATEGORY[draft.suggestedCategory] || draft.suggestedCategory}</Pill>}
        {(draft.suggestedTags || []).map((t) => <span key={t} style={{ fontSize: 11.5, fontWeight: 600, color: '#334155', background: '#f1f5f9', padding: '2px 8px', borderRadius: 6 }}>{t}</span>)}
        {canApplyMeta && (
          <button type="button" className="tkLinkBtn" onClick={onApplySuggestions} disabled={metaBusy === 'ai'}>
            {metaBusy === 'ai' ? 'Menerapkan…' : 'Terapkan saran'}
          </button>
        )}
      </div>
      {steps.length > 0 && (
        <details style={{ marginTop: 9, fontSize: 12, color: '#475569' }}>
          <summary style={{ cursor: 'pointer', color: '#6d28d9', fontWeight: 600 }}>Langkah agen ({steps.length})</summary>
          <ol style={{ margin: '6px 0 0', padding: '0 0 0 18px', display: 'grid', gap: 2, lineHeight: 1.45 }}>
            {steps.map((s, i) => (
              <li key={i} style={{ color: s.ok === false ? '#b91c1c' : '#475569' }}>
                <strong style={{ color: s.ok === false ? '#b91c1c' : '#334155' }}>{STEP_LABEL[s.tool] || s.tool}</strong>
                {s.input && s.input !== '{}' && <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#64748b' }}> {s.input}</span>}
                {s.hits != null && <span> · {s.hits} hasil</span>}
                {s.via === 'mcp' && <span style={{ color: '#6d28d9' }}> · via MCP</span>}
                {s.ok === false && s.error && <span> · {s.error}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 11 }}>
        <button type="button" className="btn btn-outline btn-sm" onClick={onUse} disabled={drafting}><CheckCircle2 size={15} /> Pakai draf</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRegenerate} disabled={drafting}>
          {drafting ? <Loader2 size={15} className="tkSpin" /> : <RefreshCw size={15} />} {drafting ? 'Menyusun…' : 'Buat ulang'}
        </button>
      </div>
      <p style={{ margin: '8px 0 0', fontSize: 11.5, color: '#7c6f9f' }}>Periksa & sunting sebelum mengirim — AI bisa keliru; angka [1] merujuk ke sumber di atas dan tidak ikut terkirim. Draf tidak pernah terkirim otomatis.</p>
    </div>
  );
}

export default function AdminTicketDetailPage({ params }) {
  const { id } = use(params);
  const { addToast } = useToast();
  const { user: me, hasPermission } = useAuth();
  const canStatus = hasPermission('tickets.update_status');
  const canAssign = hasPermission('tickets.reply');

  const [ticket, setTicket] = useState(null);
  const [sla, setSla] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [context, setContext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(null);

  const [mode, setMode] = useState(() => (readDraft(id).internal ? 'internal' : 'public'));
  const [reply, setReply] = useState(() => readDraft(id).text);
  const [sending, setSending] = useState(null); // 'send' | 'resolve' | 'note'
  const [statusBusy, setStatusBusy] = useState(null);
  const [metaBusy, setMetaBusy] = useState(null);
  const [tagInput, setTagInput] = useState('');
  const textareaRef = useRef(null);
  const sendingRef = useRef(false);
  const lastSeenRef = useRef(null);
  // AI reply draft (Admin → AI Assistant): { status, draft, pending, lastError } from
  // /api/admin/ai/tickets/:id/draft. A draft is an agent run in the background: POST starts it,
  // then the page polls until `pending` clears.
  const [ai, setAi] = useState(null);
  const [posting, setPosting] = useState(false);
  const [draftHidden, setDraftHidden] = useState(false);
  const aiAutoRef = useRef(false);
  const drafting = posting || !!ai?.pending;
  const pendingId = ai?.pending?.id || null;

  // Initial load: the ticket is required; assignees + context are best-effort side data.
  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get(`/api/support/tickets/${id}`),
      api.get('/api/admin/tickets/assignees').catch(() => ({ admins: [] })),
      api.get(`/api/admin/tickets/${id}/context`).catch(() => null),
      api.get(`/api/admin/ai/tickets/${id}/draft`).catch(() => null),
    ]).then(([t, ad, ctx, aiRes]) => {
      if (!alive) return;
      setTicket(t.ticket); setSla(t.sla || null); setAdmins(ad.admins || []); setContext(ctx);
      setAi(aiRes); aiAutoRef.current = !!aiRes?.status?.autoDraft;
      lastSeenRef.current = (t.ticket.replies || []).length;
      // Auto-draft ON but this ticket has no draft (it came in before the AI was switched on): start
      // one now so it is ready while staff read — once, only for an open ticket whose last public
      // message is the customer's, and never after a failure (the button still retries).
      const pub = (t.ticket.replies || []).filter((r) => !r.isInternal);
      const customerSpokeLast = pub.length === 0 || !pub[pub.length - 1].isStaff;
      if (aiRes?.status?.usable && aiRes.status.autoDraft && !aiRes.draft && !aiRes.pending && !aiRes.lastError
        && ['OPEN', 'IN_PROGRESS'].includes(t.ticket.status) && customerSpokeLast) {
        api.post(`/api/admin/ai/tickets/${id}/draft`, {}).then((r) => {
          if (alive && r?.eventId) setAi((cur) => ({ ...(cur || {}), pending: { id: r.eventId, startedAt: new Date().toISOString(), auto: true }, lastError: null }));
        }).catch(() => { /* no permission / over budget — the "Draf AI" button still works */ });
      }
    }).catch((e) => { if (alive) setLoadErr(e.message || 'Gagal memuat tiket'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id]);

  // Keep the thread fresh while the agent has the tab open (user replies land without a reload).
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || sendingRef.current) return;
      api.get(`/api/support/tickets/${id}`).then((t) => {
        const n = (t.ticket.replies || []).length;
        const newest = t.ticket.replies?.[n - 1];
        if (lastSeenRef.current != null && n > lastSeenRef.current && newest && !newest.isStaff) {
          addToast(`Balasan baru dari ${newest.user?.name || 'user'}`, 'info');
        }
        lastSeenRef.current = n;
        setTicket(t.ticket); setSla(t.sla || null);
      }).catch(() => { /* transient: next tick retries */ });
      // With auto-draft ON, a customer message is followed by a fresh AI draft — pick it up too.
      if (aiAutoRef.current) {
        api.get(`/api/admin/ai/tickets/${id}/draft`).then((r) => {
          setAi((cur) => (r && (r.draft?.id !== cur?.draft?.id || !!r.pending !== !!cur?.pending) ? r : cur));
        }).catch(() => { /* transient */ });
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, addToast]);

  // While an agent run is in progress, poll its state; announce a failure once when it ends.
  useEffect(() => {
    if (!pendingId) return undefined;
    const timer = setInterval(() => {
      api.get(`/api/admin/ai/tickets/${id}/draft`).then((r) => {
        if (!r) return;
        setAi(r);
        if (r.pending) return;
        const failed = r.lastError && (!r.draft || new Date(r.lastError.at) > new Date(r.draft.createdAt));
        if (failed) addToast(r.lastError.message || 'Draf AI gagal dibuat', 'error');
        else setDraftHidden(false);
      }).catch(() => { /* transient: next tick retries */ });
    }, 2500);
    return () => clearInterval(timer);
  }, [id, pendingId, addToast]);

  async function refresh() {
    try {
      const t = await api.get(`/api/support/tickets/${id}`);
      lastSeenRef.current = (t.ticket.replies || []).length;
      setTicket(t.ticket); setSla(t.sla || null);
    } catch (e) { addToast(e.message || 'Gagal memuat ulang tiket', 'error'); }
  }

  async function generateDraft() {
    if (drafting) return;
    setPosting(true);
    try {
      const r = await api.post(`/api/admin/ai/tickets/${id}/draft`, {});
      setAi((cur) => ({ ...(cur || {}), pending: { id: r.eventId, startedAt: new Date().toISOString() }, lastError: null }));
      setDraftHidden(false);
    } catch (e) { addToast(e.message || 'Gagal membuat draf AI', 'error'); }
    finally { setPosting(false); }
  }

  function applyDraft() {
    const text = ai?.draft?.reply || '';
    if (!text) return;
    if (reply.trim() && reply.trim() !== text.trim() && !window.confirm('Ganti isi kolom balasan dengan draf AI?')) return;
    setMode('public');
    setReply(text);
    writeDraft(id, text, false);
    requestAnimationFrame(() => { const el = textareaRef.current; if (el) { el.focus(); el.setSelectionRange(text.length, text.length); } });
  }

  async function applySuggestions() {
    const d = ai?.draft;
    if (!d) return;
    const patch = {};
    if (d.suggestedPriority && d.suggestedPriority !== ticket.priority) patch.priority = d.suggestedPriority;
    if (d.suggestedCategory && d.suggestedCategory !== ticket.category) patch.category = d.suggestedCategory;
    const merged = [...new Set([...(ticket.tags || []), ...(d.suggestedTags || [])])];
    if (merged.length !== (ticket.tags || []).length) patch.tags = merged;
    if (!Object.keys(patch).length) { addToast('Prioritas, kategori & tag sudah sesuai saran AI', 'info'); return; }
    setMetaBusy('ai');
    try {
      await api.put(`/api/admin/tickets/${id}/meta`, patch);
      addToast('Saran AI diterapkan', 'success');
      await refresh();
    } catch (e) { addToast(e.message || 'Gagal menerapkan saran', 'error'); }
    finally { setMetaBusy(null); }
  }

  function changeReply(text) { setReply(text); writeDraft(id, text, mode === 'internal'); }
  function changeMode(next) { setMode(next); writeDraft(id, reply, next === 'internal'); }

  function insertAtCursor(text) {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : reply.length;
    const end = el ? el.selectionEnd : reply.length;
    const before = reply.slice(0, start);
    const glue = before && !before.endsWith('\n') ? '\n' : '';
    const next = `${before}${glue}${text}${reply.slice(end)}`.slice(0, MAX_LEN);
    changeReply(next);
    requestAnimationFrame(() => { if (el) { el.focus(); const pos = Math.min(next.length, before.length + glue.length + text.length); el.setSelectionRange(pos, pos); } });
  }

  async function submit(action) {
    const text = reply.replace(/\s+$/, '');
    if (!text.trim() || sending) return;
    setSending(action); sendingRef.current = true;
    try {
      await api.post(`/api/support/tickets/${id}/replies`, {
        message: text,
        isInternal: action === 'note',
        ...(action === 'resolve' ? { status: 'RESOLVED' } : {}),
      });
      addToast(action === 'note' ? 'Catatan internal tersimpan' : action === 'resolve' ? 'Balasan terkirim, tiket ditandai selesai' : 'Balasan terkirim', 'success');
      setReply(''); writeDraft(id, '', false);
      await refresh();
    } catch (e) { addToast(e.message || 'Gagal mengirim balasan', 'error'); }
    finally { setSending(null); sendingRef.current = false; }
  }

  async function setStatus(next) {
    setStatusBusy(next);
    try {
      await api.put(`/api/admin/tickets/${id}`, { status: next });
      addToast({ RESOLVED: 'Tiket ditandai selesai — user diberi tahu', CLOSED: 'Tiket ditutup — user diberi tahu', IN_PROGRESS: 'Tiket dibuka kembali' }[next] || 'Status diperbarui', 'success');
      await refresh();
    } catch (e) { addToast(e.message || 'Gagal mengubah status', 'error'); }
    finally { setStatusBusy(null); }
  }

  async function assign(assigneeId) {
    setMetaBusy('assign');
    try {
      await api.put(`/api/admin/tickets/${id}/assign`, { assigneeId: assigneeId || null });
      addToast(assigneeId ? (assigneeId === me?.id ? 'Tiket kamu ambil' : 'Assignee diperbarui') : 'Assignee dilepas', 'success');
      await refresh();
    } catch (e) { addToast(e.message || 'Gagal mengubah assignee', 'error'); }
    finally { setMetaBusy(null); }
  }

  async function saveMeta(patch, what) {
    setMetaBusy(what);
    try {
      await api.put(`/api/admin/tickets/${id}/meta`, patch);
      addToast(`${{ priority: 'Prioritas', category: 'Kategori', tags: 'Tag' }[what]} tersimpan`, 'success');
      await refresh();
    } catch (e) { addToast(e.message || 'Gagal menyimpan', 'error'); }
    finally { setMetaBusy(null); }
  }
  function addTag() {
    const tag = tagInput.trim().toLowerCase();
    if (!tag) return;
    const tags = ticket.tags || [];
    setTagInput('');
    if (!tags.includes(tag)) saveMeta({ tags: [...tags, tag] }, 'tags');
  }

  // Everything the ticket says, to flag which of the user's services it is about.
  const haystack = useMemo(() => (ticket
    ? [ticket.subject, ticket.message, ...(ticket.replies || []).map((r) => r.message)].join('\n').toLowerCase()
    : ''), [ticket]);
  const timeline = useMemo(() => (ticket ? [
    { id: 'origin', kind: 'user', origin: true, user: ticket.user, message: ticket.message, createdAt: ticket.createdAt },
    ...(ticket.replies || []).map((r) => ({ id: r.id, kind: r.isInternal ? 'internal' : (r.isStaff ? 'staff' : 'user'), user: r.user, message: r.message, createdAt: r.createdAt })),
  ] : []), [ticket]);

  if (loading) return <PageSkeleton />;

  if (loadErr || !ticket) {
    return (
      <div style={{ maxWidth: 640 }}>
        <Link href="/admin/tickets" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0d9488', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}><ArrowLeft size={15} /> Semua tiket</Link>
        <div style={{ marginTop: 16, padding: 20, background: '#fff', border: '1px solid #fecaca', borderRadius: 12, color: '#b91c1c', fontSize: 14 }}>
          {loadErr || 'Tiket tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const status = ticket.status;
  const settled = status === 'RESOLVED' || status === 'CLOSED';
  const internalMode = mode === 'internal';
  const pr = PRIORITY[ticket.priority] || PRIORITY.MEDIUM;
  const replies = ticket.replies || [];
  const publicCount = replies.filter((r) => !r.isInternal).length;
  const noteCount = replies.length - publicCount;
  const tags = ticket.tags || [];
  const orders = context?.orders;
  const mentioned = (o) => [o.hostname, o.ip, o.orderNumber].some((v) => v && haystack.includes(String(v).toLowerCase()));
  const sortedOrders = orders ? [...orders].sort((a, b) => Number(mentioned(b)) - Number(mentioned(a))) : null;
  const otherTickets = context?.otherTickets || [];

  // SLA, spelled out: when it was due, and how early/late the answer was.
  const firstDue = sla?.firstResponseDueAt ? new Date(sla.firstResponseDueAt) : null;
  const resDue = sla?.resolutionDueAt ? new Date(sla.resolutionDueAt) : null;
  const firstLateMs = ticket.firstResponseAt && firstDue ? new Date(ticket.firstResponseAt) - firstDue : null;
  const resolvedLateMs = ticket.resolvedAt && resDue ? new Date(ticket.resolvedAt) - resDue : null;
  const late = (ms) => <span style={{ color: '#b91c1c' }}>{ms}</span>;
  const good = (ms) => <span style={{ color: '#15803d' }}>{ms}</span>;

  const busy = !!statusBusy;
  const statusActions = canStatus ? (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {!settled && (
        <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => setStatus('RESOLVED')}>
          <CheckCircle2 size={15} /> {statusBusy === 'RESOLVED' ? 'Menyimpan…' : 'Tandai selesai'}
        </button>
      )}
      {settled && (
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setStatus('IN_PROGRESS')}>
          <RotateCcw size={15} /> {statusBusy === 'IN_PROGRESS' ? 'Menyimpan…' : 'Buka lagi'}
        </button>
      )}
      {status !== 'CLOSED' && (
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setStatus('CLOSED')}>
          <XCircle size={15} /> {statusBusy === 'CLOSED' ? 'Menyimpan…' : 'Tutup tiket'}
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className="tkWrap" style={{ maxWidth: 1280 }}>
      <style>{`
        .tkWrap { container-type: inline-size; }
        .tkGrid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; margin-top: 16px; }
        .tkSide { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
        @container (max-width: 880px) { .tkGrid { grid-template-columns: minmax(0, 1fr); } }
        .tkIconBtn { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 7px; border: 1px solid transparent; background: transparent; color: #64748b; cursor: pointer; flex-shrink: 0; }
        .tkIconBtn:hover { background: #f1f5f9; color: #0f172a; }
        .tkMacroItem { display: block; width: 100%; text-align: left; padding: 10px 12px; border: 0; border-bottom: 1px solid #f8fafc; background: #fff; cursor: pointer; }
        .tkMacroItem:hover, .tkMacroItem:focus-visible { background: #f0fdfa; outline: none; }
        .tkSeg { display: inline-flex; padding: 3px; background: #f1f5f9; border-radius: 9px; gap: 2px; }
        .tkSeg button { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border: 0; border-radius: 7px; background: transparent; color: #475569; font-size: 13px; font-weight: 600; cursor: pointer; white-space: nowrap; }
        .tkSeg button[aria-pressed="true"] { background: #fff; color: #0f172a; box-shadow: 0 1px 2px rgba(15,23,42,0.08); }
        .tkSeg button[aria-pressed="true"].tkNote { color: #92400e; }
        .tkLink { color: #0d9488; font-weight: 600; text-decoration: none; }
        .tkLink:hover { text-decoration: underline; }
        .tkIconBtn:focus-visible, .tkSeg button:focus-visible, .tkChipX:focus-visible { outline: 2px solid #0d9488; outline-offset: 2px; }
        .tkChipX { display: inline-flex; border: 0; background: transparent; padding: 0; color: #64748b; cursor: pointer; border-radius: 4px; }
        .tkChipX:hover { color: #b91c1c; }
        .tkBtnNote { background: #d97706; color: #fff; }
        .tkSpin { animation: spin 0.8s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .tkSpin { animation: none; } }
        .tkAiPanel { background: #faf8ff; border: 1px solid #ddd6fe; border-radius: 12px; padding: 12px 14px; margin-bottom: 12px; }
        .tkLinkBtn { display: inline-flex; align-items: center; gap: 5px; border: 0; background: transparent; padding: 2px 4px; font-size: 12.5px; font-weight: 600; color: #6d28d9; cursor: pointer; border-radius: 6px; }
        .tkLinkBtn:hover:not(:disabled) { background: #ede9fe; }
        .tkLinkBtn:disabled { opacity: .55; cursor: not-allowed; }
        .tkLinkBtn:focus-visible { outline: 2px solid #7c3aed; outline-offset: 2px; }
        .tkNoteArea:focus { border-color: #d97706 !important; box-shadow: 0 0 0 1px #d97706, 0 0 12px rgba(217, 119, 6, 0.22); }
        .tkActions { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
        @container (max-width: 520px) { .tkActions { margin-left: 0; width: 100%; } .tkActions > .btn { flex: 1 1 100%; } }
        .tkBtnNote:hover:not(:disabled) { background: #b45309; color: #fff; }
      `}</style>

      <Link href="/admin/tickets" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0d9488', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>
        <ArrowLeft size={15} /> Semua tiket
      </Link>

      {/* Header: what, how urgent, where it stands — and the status actions */}
      <header style={{ marginTop: 12, background: '#fff', border: '1px solid #eef2f7', borderRadius: 16, boxShadow: CARD_SHADOW, padding: '18px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 380px', minWidth: 0 }}>
            <h1 style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.01em', overflowWrap: 'anywhere' }}>{ticket.subject}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
              <span className={`${styles.statusBadge} ${statusClass(status)}`}>{STATUS_LABEL[status] || status}</span>
              <Pill fg={pr.fg} bg={pr.bg} title="Prioritas">{ticket.priority}</Pill>
              {ticket.category && <Pill fg="#475569" bg="#f1f5f9" title="Kategori"><Tag size={11} /> {CATEGORY[ticket.category] || ticket.category}</Pill>}
              {sla?.breached
                ? <Pill fg="#b91c1c" bg="#fee2e2"><AlertTriangle size={12} /> SLA terlampaui</Pill>
                : (!settled && <Pill fg="#15803d" bg="#dcfce7"><Timer size={12} /> Dalam SLA</Pill>)}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 10, fontSize: 12.5, color: '#64748b' }}>
              <span style={{ fontFamily: 'var(--font-mono)', color: '#334155', fontWeight: 600 }}>#{ticket.id.slice(0, 8)}</span>
              <CopyButton value={ticket.id} label="Salin ID tiket" />
              <span style={{ marginLeft: 4 }}>
                Dibuka {rel(ticket.createdAt)} oleh <strong style={{ color: '#334155' }}>{ticket.user?.name || 'user'}</strong>
                {' · '}{publicCount} balasan{noteCount ? `, ${noteCount} catatan internal` : ''}
              </span>
            </div>
          </div>
          {statusActions}
        </div>
      </header>

      <div className="tkGrid">
        {/* ================= Conversation + composer ================= */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <Card title="Percakapan" icon={MessageSquare} tint="teal"
            extra={<span style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>{timeline.length} pesan</span>}>
            <ol style={{ margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {timeline.map((item) => <Message key={item.id} item={item} />)}
            </ol>
          </Card>

          <Card
            title={internalMode ? 'Catatan internal' : 'Balas ke user'}
            icon={internalMode ? Lock : Send}
            tint={internalMode ? 'amber' : 'teal'}
            extra={(
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {ai?.status?.enabled && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={generateDraft} disabled={drafting || !ai.status.usable}
                    title={ai.status.usable ? 'Buat draf balasan dengan AI (staff tetap yang mengirim)' : ai.status.blockedMessage || undefined}>
                    {drafting ? <Loader2 size={14} className="tkSpin" /> : <Sparkles size={14} />} {drafting ? 'Menyusun…' : ai.draft ? 'Draf AI baru' : 'Draf AI'}
                  </button>
                )}
                <MacroPicker vars={{ userName: ticket.user?.name, userEmail: ticket.user?.email, ticketId: ticket.id.slice(0, 8), subject: ticket.subject, agentName: me?.name }} onInsert={insertAtCursor} />
              </div>
            )}
          >
            {(drafting || (ai?.draft && !draftHidden)) && (
              <AiDraftPanel
                draft={ai?.draft}
                drafting={drafting}
                pendingSince={ai?.pending?.startedAt}
                stale={!!ai?.draft && ai.draft.basedOnReplies != null && ai.draft.basedOnReplies !== replies.length}
                canApplyMeta={canStatus}
                metaBusy={metaBusy}
                onUse={applyDraft}
                onRegenerate={generateDraft}
                onApplySuggestions={applySuggestions}
                onHide={() => setDraftHidden(true)}
              />
            )}
            {ai?.draft && draftHidden && !drafting && (
              <button type="button" className="tkLinkBtn" style={{ marginBottom: 10 }} onClick={() => setDraftHidden(false)}>
                <Sparkles size={13} /> Tampilkan draf AI ({rel(ai.draft.createdAt)})
              </button>
            )}
            {!drafting && ai?.lastError && (!ai.draft || new Date(ai.lastError.at) > new Date(ai.draft.createdAt)) && (
              <p role="status" style={{ margin: '0 0 10px', fontSize: 12.5, color: '#b91c1c' }}>
                Draf AI terakhir gagal ({rel(ai.lastError.at)}): {ai.lastError.message}
              </p>
            )}
            <form onSubmit={(e) => { e.preventDefault(); submit(internalMode ? 'note' : 'send'); }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <div className="tkSeg" role="group" aria-label="Jenis balasan">
                  <button type="button" aria-pressed={!internalMode} onClick={() => changeMode('public')}><MessageSquare size={14} /> Balasan publik</button>
                  <button type="button" className="tkNote" aria-pressed={internalMode} onClick={() => changeMode('internal')}><Lock size={14} /> Catatan internal</button>
                </div>
                <span style={{ fontSize: 12, color: internalMode ? '#92400e' : '#64748b' }}>
                  {internalMode ? 'Hanya terlihat oleh staff — user tidak diberi tahu.' : 'User menerima notifikasi & email.'}
                </span>
              </div>
              <textarea
                ref={textareaRef}
                className={`form-textarea${internalMode ? ' tkNoteArea' : ''}`}
                rows={6}
                value={reply}
                maxLength={MAX_LEN}
                onChange={(e) => changeReply(e.target.value)}
                onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); submit(internalMode ? 'note' : 'send'); } }}
                placeholder={internalMode ? 'Catatan untuk tim — konteks, temuan, langkah berikutnya…' : `Tulis balasan untuk ${ticket.user?.name || 'user'}…`}
                aria-label={internalMode ? 'Catatan internal' : 'Balasan untuk user'}
                style={{ width: '100%', resize: 'vertical', minHeight: 132, lineHeight: 1.55, background: internalMode ? '#fffbeb' : undefined, borderColor: internalMode ? '#fde68a' : undefined }}
              />
              {!internalMode && settled && (
                <p style={{ margin: '8px 0 0', fontSize: 12, color: '#64748b' }}>
                  Tiket berstatus {STATUS_LABEL[status]} — membalas tidak mengubah status. Pakai <strong>Buka lagi</strong> di atas bila perlu ditangani lagi.
                </p>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                <span style={{ fontSize: 11.5, color: reply.length > MAX_LEN * 0.9 ? '#b45309' : '#94a3b8' }}>
                  {reply.length}/{MAX_LEN} · Ctrl + Enter untuk kirim
                </span>
                <div className="tkActions">
                  {internalMode ? (
                    <button type="submit" className="btn btn-sm tkBtnNote" disabled={!reply.trim() || !!sending}>
                      <Lock size={15} /> {sending === 'note' ? 'Menyimpan…' : 'Simpan catatan'}
                    </button>
                  ) : (
                    <>
                      {canStatus && !settled && (
                        <button type="button" className="btn btn-secondary btn-sm" disabled={!reply.trim() || !!sending} onClick={() => submit('resolve')}>
                          <CheckCircle2 size={15} /> {sending === 'resolve' ? 'Mengirim…' : 'Kirim & selesaikan'}
                        </button>
                      )}
                      <button type="submit" className="btn btn-primary btn-sm" disabled={!reply.trim() || !!sending}>
                        <Send size={15} /> {sending === 'send' ? 'Mengirim…' : 'Kirim balasan'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          </Card>
        </div>

        {/* ================= Side panel ================= */}
        <aside className="tkSide">
          <Card title="Pelapor" icon={User} tint="blue">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span aria-hidden="true" style={{ width: 38, height: 38, borderRadius: '50%', background: '#dbeafe', color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, flexShrink: 0 }}>{initials(ticket.user?.name)}</span>
              <div style={{ minWidth: 0 }}>
                <Link href={`/admin/users/${ticket.user?.id}`} className="tkLink" style={{ fontSize: 14, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ticket.user?.name || '—'}</Link>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#475569', background: '#f1f5f9', padding: '1px 7px', borderRadius: 5 }}>{ticket.user?.role === 'SELLER' ? 'Seller' : ticket.user?.role === 'ADMIN' ? 'Admin' : 'Buyer'}</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 10, fontSize: 12.5, color: '#334155' }}>
              <span style={{ fontFamily: 'var(--font-mono)', overflowWrap: 'anywhere', minWidth: 0 }}>{ticket.user?.email}</span>
              {ticket.user?.email && <CopyButton value={ticket.user.email} label="Salin email" />}
            </div>
            {context && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 4 }}>Tiket lain</div>
                {otherTickets.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#94a3b8' }}>Belum ada tiket lain dari user ini.</div>
                ) : otherTickets.map((t) => (
                  <Link key={t.id} href={`/admin/tickets/${t.id}`} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderTop: '1px solid #f4f6fa', textDecoration: 'none' }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.subject}</span>
                    <span className={`${styles.statusBadge} ${statusClass(t.status)}`} style={{ fontSize: 10.5 }}>{STATUS_LABEL[t.status] || t.status}</span>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {sortedOrders && (
            <Card title="Layanan user" icon={Server} tint="violet"
              extra={<Link href={`/admin/orders?q=${encodeURIComponent(ticket.user?.email || '')}`} className="tkLink" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>Semua order</Link>}>
              {sortedOrders.length === 0 ? (
                <div style={{ fontSize: 12.5, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}><Inbox size={14} /> User ini belum punya order.</div>
              ) : sortedOrders.map((o, i) => (
                <div key={o.id} style={{ padding: '9px 0', borderTop: i ? '1px solid #f4f6fa' : 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Link href={`/admin/orders/${o.orderNumber || o.id}`} className="tkLink" style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{o.orderNumber || o.id.slice(0, 8)}</Link>
                    <span className={`${styles.statusBadge} ${orderStatusClass(o.status)}`} style={{ fontSize: 10.5 }}>{o.status}</span>
                    {mentioned(o) && <Pill fg="#7c3aed" bg="#ede9fe">Disebut di tiket</Pill>}
                  </div>
                  {o.product && <div style={{ fontSize: 12.5, color: '#334155', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.product}</div>}
                  {(o.hostname || o.ip) && (
                    <div style={{ fontSize: 12, color: '#64748b', fontFamily: 'var(--font-mono)', marginTop: 2, overflowWrap: 'anywhere' }}>
                      {[o.hostname, o.ip].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </Card>
          )}

          <Card title="Penanganan" icon={ListChecks} tint="teal">
            <label htmlFor="tk-assignee" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Assignee</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select id="tk-assignee" className="form-select" value={ticket.assignedToId || ''} disabled={!canAssign || metaBusy === 'assign'}
                onChange={(e) => assign(e.target.value)} style={{ flex: 1, minWidth: 0, fontSize: 13, padding: '8px 10px' }}>
                <option value="">Belum di-assign</option>
                {admins.map((a) => <option key={a.id} value={a.id}>{a.name || a.email}{a.adminRole ? ` (${a.adminRole})` : ''}</option>)}
              </select>
              {canAssign && me?.id && ticket.assignedToId !== me.id && (
                <button type="button" className="btn btn-secondary btn-sm" disabled={metaBusy === 'assign'} onClick={() => assign(me.id)} title="Assign ke saya">
                  <UserCheck size={14} /> Ambil
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 10, marginTop: 12 }}>
              <div>
                <label htmlFor="tk-priority" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Prioritas</label>
                <select id="tk-priority" className="form-select" value={ticket.priority} disabled={!canStatus || metaBusy === 'priority'}
                  onChange={(e) => saveMeta({ priority: e.target.value }, 'priority')} style={{ width: '100%', fontSize: 13, padding: '8px 10px' }}>
                  {Object.keys(PRIORITY).map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="tk-category" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Kategori</label>
                <select id="tk-category" className="form-select" value={ticket.category || ''} disabled={!canStatus || metaBusy === 'category'}
                  onChange={(e) => saveMeta({ category: e.target.value || null }, 'category')} style={{ width: '100%', fontSize: 13, padding: '8px 10px' }}>
                  <option value="">Belum</option>
                  {Object.entries(CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <label htmlFor="tk-tag" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 5 }}>Tag</label>
              {tags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 7 }}>
                  {tags.map((t) => (
                    <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600, color: '#334155', background: '#f1f5f9', padding: '2px 6px 2px 8px', borderRadius: 6 }}>
                      {t}
                      {canStatus && (
                        <button type="button" className="tkChipX" aria-label={`Hapus tag ${t}`} disabled={metaBusy === 'tags'}
                          onClick={() => saveMeta({ tags: tags.filter((x) => x !== t) }, 'tags')}><X size={12} /></button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {canStatus && (
                <input id="tk-tag" className="form-input" value={tagInput} disabled={metaBusy === 'tags'}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.nativeEvent.isComposing || e.keyCode === 229) return; if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }}
                  onBlur={() => { if (tagInput.trim()) addTag(); }}
                  placeholder="Tambah tag, Enter untuk simpan" style={{ width: '100%', fontSize: 13, padding: '8px 10px' }} />
              )}
              {!canStatus && tags.length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Belum ada tag.</div>}
            </div>
          </Card>

          <Card title="SLA & waktu" icon={Clock} tint="amber" bodyStyle={{ paddingTop: 4 }}>
            <Row label="Dibuka">{dt(ticket.createdAt)}</Row>
            <Row label="Balasan pertama">
              {ticket.firstResponseAt ? (
                <>
                  {dt(ticket.firstResponseAt)}
                  {firstLateMs != null && <div style={{ fontSize: 11.5, fontWeight: 500 }}>{firstLateMs > 0 ? late(`terlambat ${dur(firstLateMs)}`) : good('tepat waktu')}</div>}
                </>
              ) : sla?.firstResponseRemainingMs != null ? (
                sla.firstResponseRemainingMs < 0 ? late(`belum — lewat ${dur(sla.firstResponseRemainingMs)}`) : `belum — sisa ${dur(sla.firstResponseRemainingMs)}`
              ) : 'belum'}
            </Row>
            {firstDue && <Row label="Target balasan pertama">{dt(firstDue)}</Row>}
            {settled ? (
              <Row label="Diselesaikan">
                {ticket.resolvedAt ? (
                  <>
                    {dt(ticket.resolvedAt)}
                    {resolvedLateMs != null && <div style={{ fontSize: 11.5, fontWeight: 500 }}>{resolvedLateMs > 0 ? late(`melewati target ${dur(resolvedLateMs)}`) : good('dalam target')}</div>}
                  </>
                ) : STATUS_LABEL[status]}
              </Row>
            ) : resDue && (
              <Row label="Target resolusi">
                {dt(resDue)}
                {sla?.resolutionRemainingMs != null && (
                  <div style={{ fontSize: 11.5, fontWeight: 500 }}>
                    {sla.resolutionRemainingMs < 0 ? late(`lewat ${dur(sla.resolutionRemainingMs)}`) : `sisa ${dur(sla.resolutionRemainingMs)}`}
                  </div>
                )}
              </Row>
            )}
            <Row label="Aktivitas terakhir"><span title={dt(ticket.lastActivityAt || ticket.updatedAt)}>{rel(ticket.lastActivityAt || ticket.updatedAt)}</span></Row>
          </Card>
        </aside>
      </div>
    </div>
  );
}
