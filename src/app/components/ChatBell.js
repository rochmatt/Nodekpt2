'use client';

/**
 * ChatBell — header chat icon + popup.
 *
 *   - Polls the role-appropriate conversation list every 20s.
 *   - Badge = how many distinct people have unread messages waiting
 *     ("berapa orang ngechat"), capped at 9+.
 *   - Pops an in-app toast when a conversation's unread count rises between
 *     polls. Toast emission is a module-level singleton so a responsive header
 *     that mounts ChatBell twice (desktop + mobile via CSS) fires it only once.
 *   - Click icon → popup with conversation list. Click a conversation →
 *     popup switches to a mini-thread (no page navigation). Back arrow
 *     returns to the list. "Lihat semua" footer routes to the full
 *     /{role}/messages page.
 *   - Hover only PREVIEWS the popup (mouse devices): it closes again when the
 *     cursor leaves. The moment the user works in it (click, focus, typing,
 *     icon click) it is PINNED and stays open — also across sending replies
 *     and clicks elsewhere on the page — until closed with X, the icon or Esc.
 *   - Avatar shows the store logo (buyer view) or buyer's avatar (seller
 *     view), falling back to a coloured initial.
 *
 * Buyer hits /api/buyer/conversations, seller hits /api/seller/conversations.
 * Admin has no conversations → renders nothing.
 *
 * Takes `user` as a prop (not useAuth) because the landing page uses
 * useSoftAuth locally and isn't wrapped in AuthProvider.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MessageSquare, ArrowLeft, Send, Paperclip, X, Check, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useChatAiDraft, ChatAiDraftButton, ChatAiDraftPanel } from './ChatAiDraft';
import { useToast } from './Toast';
import { subscribeRealtime } from '../lib/realtime';
import ChatAttachmentPicker from './ChatAttachmentPicker';
import ChatAttachmentBubble from './ChatAttachmentBubble';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (u) => (!u ? null : u.startsWith('http') ? u : `${API_BASE}${u}`);

// Only ONE mounted ChatBell may emit new-message toasts. Responsive headers
// (e.g. PublicShell) render ChatBell twice — one shown per breakpoint via CSS —
// but CSS display:none doesn't unmount, so both would otherwise toast. The
// first instance to detect a rise claims ownership; it's released on unmount.
let toastOwner = null;

function timeAgo(date, t) {
  if (!date) return '';
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('justNow');
  const m = Math.floor(s / 60);
  if (m < 60) return t('minShort', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('hourShort', { n: h });
  return t('dayShort', { n: Math.floor(h / 24) });
}

/** Initial-circle fallback when no logo/avatar is set. */
function Avatar({ name, src, size = 34 }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name || ''}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '1px solid var(--border-color)' }} />;
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: 'var(--border-color)', color: 'var(--text-tertiary)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: Math.round(size * 0.4),
    }}>{(name || '?').charAt(0).toUpperCase()}</div>
  );
}

export default function ChatBell({ user, portal }) {
  const router = useRouter();
  const tc = useTranslations('common');
  const tch = useTranslations('chat');
  const { addToast } = useToast();
  const ref = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const closeTimer = useRef(null);
  const openTimer = useRef(null);
  const prevUnread = useRef(null); // Map<conversationId, myUnread> from the last poll; null until baselined
  const activeIdRef = useRef(null); // id of the thread currently open (skip toasting it)
  const selfRef = useRef(null); // stable identity for this instance's toast-ownership claim
  if (selfRef.current === null) selfRef.current = {};
  const loadThreadRef = useRef(null); // latest loadThread, for the realtime effect
  // Release toast ownership when this instance unmounts so a surviving one can claim it.
  useEffect(() => {
    const self = selfRef.current;
    return () => { if (toastOwner === self) toastOwner = null; };
  }, []);
  const [open, setOpen] = useState(false);
  // true once the user works in the popup (see header comment): hover-leave
  // and outside clicks no longer close it, only X / icon / Esc do.
  const [pinned, setPinned] = useState(false);
  const [convos, setConvos] = useState([]);
  // null = list view; otherwise the active conversation object → thread view.
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAtt, setPendingAtt] = useState([]);

  // Hover-to-open works only on devices with a real mouse — otherwise iOS /
  // Android emulate `mouseenter` from touch and the popup pops up under the
  // tapping finger, which is bad UX. matchMedia must run client-side after
  // mount to avoid an SSR/hydration mismatch.
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);
  function hoverOpen() {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    // Small delay (~120ms) so a cursor passing OVER the icon doesn't open it.
    openTimer.current = setTimeout(() => setOpen(true), 120);
  }
  function hoverClose() {
    if (!hoverable) return;
    // A popup the user is working in never closes on hover-out — replying used
    // to close it the moment the cursor drifted off after pressing Enter.
    if (pinned) return;
    // Don't auto-close while the attachment-picker modal is open — its
    // backdrop covers the wrapper and the cursor leaves the popup's visual
    // bounds, but we need to keep the thread visible underneath.
    if (pickerOpen) return;
    clearTimeout(openTimer.current);
    // Generous close delay so the user can move the cursor from icon INTO
    // the popup without it disappearing mid-traverse, and to tolerate brief
    // re-entries (e.g. crossing the icon → popup gap on a 2-row header).
    closeTimer.current = setTimeout(closePanel, 400);
  }
  function pin() {
    clearTimeout(closeTimer.current);
    if (!pinned) setPinned(true);
  }
  function closePanel() {
    clearTimeout(closeTimer.current);
    clearTimeout(openTimer.current);
    setOpen(false);
    setActive(null);
    setPinned(false);
  }

  // Chat is buyer↔seller. Which inbox this bell shows follows the current PORTAL
  // when the dashboard passes one (so a seller in the Client Area sees their
  // BUYER inbox), falling back to the account role on the landing page.
  // The platform owner signs in as ADMIN but holds the SellerProfile, so their
  // customer chat IS the seller inbox — always surfaced at /admin/messages so
  // opening/replying never bounces them into the /seller portal. A plain admin
  // with no seller profile just gets an empty list (the API 404s → caught).
  const role = user?.role;
  const isAdmin = role === 'ADMIN';
  const effective = isAdmin ? 'SELLER'
    : portal === 'SELLER' ? 'SELLER'
    : portal === 'BUYER' ? 'BUYER'
    : (role === 'SELLER' ? 'SELLER' : 'BUYER');
  const isParticipant = isAdmin || role === 'BUYER' || role === 'SELLER';
  // Order/product deep-links: an admin views the chat AS a seller (effective='SELLER') for
  // send/scoping, but their order cards must deep-link into the ADMIN shell (/admin/orders/<id>)
  // — NOT /seller/orders — so clicking one keeps them in super-admin instead of dropping into
  // the seller context. Only the VIEWING bubble uses this; the picker keeps `effective`.
  const bubbleRole = isAdmin ? 'ADMIN' : effective;
  const basePath = isAdmin ? '/admin' : (effective === 'SELLER' ? '/seller' : '/buyer');
  const apiPath = effective === 'SELLER' ? '/api/seller/conversations' : '/api/buyer/conversations';
  // AI reply draft — admin only (the owner's own store inbox); a suggestion, never sent by itself.
  const aiDraft = useChatAiDraft(isAdmin && active ? active.id : null);

  // Badge = distinct people with at least one unread message.
  const unreadPeople = convos.filter((c) => (c.buyerUnread || c.sellerUnread || 0) > 0).length;

  // Keep the open-thread id in a ref so loadList can skip toasting it without
  // re-creating the callback (which would reset the poll interval).
  useEffect(() => { activeIdRef.current = active?.id || null; }, [active]);

  const loadList = useCallback(async () => {
    try {
      const d = await api.get(apiPath);
      const list = d.conversations || [];
      setConvos(list);

      // Toast when a conversation's unread count rises since the last poll.
      // Skip the very first load (baseline) so pre-existing unread isn't
      // announced, and skip the thread the user currently has open.
      const myUnread = (c) => (effective === 'SELLER' ? (c.sellerUnread || 0) : (c.buyerUnread || 0));
      const nameOf = (c) => (effective === 'SELLER' ? (c.buyer?.name || tch('buyer')) : (c.seller?.storeName || tch('storeFallback')));
      const snapshot = new Map(list.map((c) => [c.id, myUnread(c)]));
      if (prevUnread.current) {
        const risen = list.filter((c) => myUnread(c) > (prevUnread.current.get(c.id) ?? 0) && c.id !== activeIdRef.current);
        // Emit at most once across duplicate mounts (see toastOwner).
        if (toastOwner === null) toastOwner = selfRef.current;
        if (risen.length && toastOwner === selfRef.current) {
          if (risen.length === 1) addToast(tch('newFrom', { name: nameOf(risen[0]) }), 'info');
          else addToast(tch('newCount', { n: risen.length }), 'info');
        }
      }
      prevUnread.current = snapshot;
    } catch { /* ignore — header chrome must never error out */ }
  }, [apiPath, effective, addToast, tch]);

  // Background poll list (drives the badge + new-message toast even when the
  // popup is closed). Also the fallback if the realtime stream is unavailable.
  useEffect(() => {
    if (!isParticipant) return undefined;
    loadList();
    const t = setInterval(loadList, 20_000);
    return () => clearInterval(t);
  }, [isParticipant, loadList]);

  // Realtime: a 'chat' nudge refetches the list (→ badge + new-message toast)
  // the instant a message arrives, and reloads the open thread if it matches.
  useEffect(() => {
    if (!isParticipant) return undefined;
    return subscribeRealtime('chat', (payload) => {
      loadList();
      const cid = payload?.conversationId;
      if (cid && cid === activeIdRef.current) loadThreadRef.current?.(cid);
    });
  }, [isParticipant, loadList]);

  // Close popup on outside click / outside touch (touch covers iOS). Not while
  // the attachment picker is up: it renders through a portal, so clicks inside
  // it land "outside" this wrapper. And on mouse devices not once pinned — the
  // user may be copying something off the page into the reply.
  useEffect(() => {
    function onDown(e) {
      if (pickerOpen || (pinned && hoverable)) return;
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setActive(null);
        setPinned(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', onDown);
      document.addEventListener('touchstart', onDown);
    }
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, pinned, hoverable, pickerOpen]);

  // Esc closes the popup (the attachment picker handles its own Esc first).
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key !== 'Escape' || pickerOpen) return;
      setOpen(false);
      setActive(null);
      setPinned(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, pickerOpen]);

  // Thread loader + polling while a conversation is active.
  const loadThread = useCallback(async (cid) => {
    try {
      const d = await api.get(`${apiPath}/${cid}`);
      setMessages(d.messages || []);
      // Marking as read on the server (GET handler does it) means the next
      // list poll will drop this conversation from the unread count.
    } catch { /* ignore */ }
  }, [apiPath]);
  useEffect(() => { loadThreadRef.current = loadThread; }, [loadThread]);

  useEffect(() => {
    if (!active) return undefined;
    setLoadingThread(true);
    loadThread(active.id).finally(() => setLoadingThread(false));
    const t = setInterval(() => loadThread(active.id), 5000);
    return () => clearInterval(t);
  }, [active, loadThread]);

  // Auto-scroll thread to the bottom on new messages.
  useEffect(() => {
    if (!active) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, active]);

  function openThread(c) {
    setActive(c);
    setMessages([]);
    setInput('');
    // Optimistically zero out the unread on the list so the badge updates
    // immediately; the next loadList() will confirm from the server.
    setConvos((prev) => prev.map((x) => x.id === c.id
      ? { ...x, buyerUnread: 0, sellerUnread: 0 } : x));
  }

  async function send(e) {
    e?.preventDefault?.();
    const body = input.trim();
    const atts = pendingAtt;
    if ((!body && atts.length === 0) || !active || sending) return;
    setSending(true);
    // Optimistic append so the message + its attachments appear instantly.
    const optimistic = {
      id: `tmp-${Date.now()}`, senderId: user.id, senderRole: effective,
      body: body || '', attachments: atts.length ? atts : undefined,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    setPendingAtt([]);
    try {
      const r = await api.post(`${apiPath}/${active.id}/messages`, {
        body: body || '(file terlampir)',
        attachments: atts.length ? atts : undefined,
      });
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? (r.message || m) : m)));
      // Update the list snippet without a full refetch.
      const preview = body || (atts[0]?.type === 'image' ? `🖼 ${tch('photo')}`
        : atts[0]?.type === 'video' ? `🎬 ${tch('video')}`
        : atts[0]?.type === 'product' ? `🛍 ${tch('product')}`
        : atts[0]?.type === 'order' ? `🧾 ${tch('order')}`
        : `📎 ${tch('attachmentFallback')}`);
      setConvos((prev) => prev.map((x) => x.id === active.id
        ? { ...x, lastMessage: preview, lastMessageAt: new Date().toISOString(), lastSenderRole: effective } : x));
    } catch {
      // Roll back so the operator can try again — without clobbering anything
      // they already started typing (the input stays enabled while sending).
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setInput((cur) => cur || body);
      setPendingAtt((cur) => (cur.length ? cur : atts));
    } finally {
      setSending(false);
      // Stay in the conversation: keep the cursor in the box for the next reply.
      inputRef.current?.focus();
    }
  }

  if (!isParticipant) return null;

  // What to show in each conversation row's header position.
  const title = (c) => (effective === 'SELLER' ? (c.buyer?.name || tch('buyer')) : (c.seller?.storeName || tch('storeFallback')));
  const avatarSrc = (c) => absUrl(effective === 'SELLER' ? c.buyer?.avatarUrl : c.seller?.logoUrl);

  return (
    <div
      ref={ref}
      style={{ position: 'relative' }}
      onMouseEnter={hoverOpen}
      onMouseLeave={hoverClose}
    >
      <style>{`
        .cbPanel {
          position: absolute; top: calc(100% + 8px); right: 0;
          width: 360px; max-width: 90vw;
          background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 14px;
          box-shadow: 0 12px 40px rgba(15,23,42,0.16); z-index: 200; overflow: hidden;
          display: flex; flex-direction: column;
        }
        @media (max-width: 560px) {
          .cbPanel { position: fixed; top: 60px; left: 8px; right: 8px; width: auto; max-width: none; }
        }
        .cbRow { width: 100%; text-align: left; border: none; background: var(--bg-card); cursor: pointer;
          padding: 12px 16px; border-bottom: 1px solid var(--bg-secondary); display: flex; gap: 12px; align-items: flex-start;
          transition: background 0.15s ease; }
        .cbRow:hover { background: rgba(13, 148, 136, 0.06); }
        .cbRow:last-child { border-bottom: 0; }
        /* Bubble width is bounded by the outer wrapper's maxWidth (85% of the
           scroll body). Don't re-apply a percentage max-width here — combined
           with the wrapper's shrink-to-fit behavior in a column flex it
           creates a feedback loop that collapses the bubble to a few chars. */
        .cbBubble { padding: 8px 12px; border-radius: 12px; font-size: 13px; line-height: 1.45;
          white-space: pre-wrap; overflow-wrap: anywhere; }
        .cbInput { width: 100%; min-width: 0; border: 1px solid var(--border-color-hover); border-radius: 8px;
          padding: 7px 10px; font-size: 13px; outline: none; box-sizing: border-box; }
        .cbInput:focus { border-color: var(--accent-primary); box-shadow: 0 0 0 3px rgba(13,148,136,.15); }
        .cbClose { flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center;
          width: 28px; height: 28px; border: none; border-radius: 7px; background: transparent;
          color: var(--text-tertiary); cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
        .cbClose:hover { background: var(--bg-secondary); color: var(--text-primary); }
      `}</style>

      <button
        type="button"
        onClick={() => {
          // Closed → open pinned. Open from a hover preview → just pin it (a
          // click on a hovered icon means "keep this open", not "close").
          if (!open) { setOpen(true); pin(); return; }
          if (!pinned) { pin(); return; }
          closePanel();
        }}
        aria-label={tch('messagesAria')}
        aria-expanded={open}
        className="hdr-icon-btn"
        style={{ touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' }}
      >
        <MessageSquare size={19} />
        {unreadPeople > 0 && (
          <span className="hdr-icon-badge">{unreadPeople > 9 ? '9+' : unreadPeople}</span>
        )}
      </button>

      {open && (
        <div className="cbPanel" onMouseDown={pin} onFocusCapture={pin}>
          {/* ===== Header — list mode vs thread mode ===== */}
          {active ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderBottom: '1px solid var(--bg-secondary)', background: 'var(--bg-primary)' }}>
              <button
                type="button"
                onClick={() => { setActive(null); setMessages([]); }}
                aria-label={tch('back')}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 4, color: 'var(--text-tertiary)', display: 'inline-flex' }}
              >
                <ArrowLeft size={18} />
              </button>
              <Avatar name={title(active)} src={avatarSrc(active)} size={28} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {title(active)}
                </div>
                {active.package?.name && (
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {active.package.name}
                  </div>
                )}
              </div>
              <button type="button" onClick={closePanel} aria-label={tc('close')} title={tc('close')} className="cbClose">
                <X size={16} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 12px 12px 16px', borderBottom: '1px solid var(--bg-secondary)' }}>
              <strong style={{ fontSize: 15, color: 'var(--text-primary)', letterSpacing: '-0.005em' }}>{tch('messages')}</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => { closePanel(); router.push(`${basePath}/messages`); }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tint-accent-fg)', fontSize: 12, fontWeight: 600 }}
                >
                  {tch('openInbox')}
                </button>
                <button type="button" onClick={closePanel} aria-label={tc('close')} title={tc('close')} className="cbClose">
                  <X size={16} />
                </button>
              </div>
            </div>
          )}

          {/* ===== Body ===== */}
          {active ? (
            <>
              <div ref={scrollRef} style={{
                padding: 12, maxHeight: 320, minHeight: 200, overflowY: 'auto',
                display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--bg-card)',
              }}>
                {loadingThread && messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 16, fontSize: 12 }}>{tch('loading')}</div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: 16, fontSize: 12 }}>{tch('noMessages')}</div>
                ) : messages.map((m) => {
                  const mine = m.senderRole === effective;
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  const isOptimistic = String(m.id || '').startsWith('tmp-');
                  return (
                    <div key={m.id} style={{
                      alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%',
                      display: 'flex', flexDirection: 'column', gap: 4,
                      alignItems: mine ? 'flex-end' : 'flex-start',
                    }}>
                      {m.body && (
                        <div className="cbBubble" style={{
                          background: mine ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                          color: mine ? 'var(--text-inverse)' : 'var(--text-primary)',
                        }}>
                          {m.body}
                        </div>
                      )}
                      {m.contextPackage && <ChatAttachmentBubble attachment={{ type: 'product', packageId: m.contextPackage.id, snapshot: m.contextPackage }} viewerRole={bubbleRole} mine={mine} />}
                      {atts.map((att, idx) => (
                        <ChatAttachmentBubble
                          key={`${m.id}-att-${idx}`}
                          attachment={att}
                          viewerRole={bubbleRole}
                          mine={mine}
                        />
                      ))}
                      {mine && !isOptimistic && (
                        <span title={m.isRead ? tch('read') : tch('delivered')}
                          style={{ display: 'inline-flex', alignItems: 'center', color: m.isRead ? 'var(--accent-primary)' : 'var(--text-tertiary)' }}>
                          {m.isRead ? <CheckCheck size={13} strokeWidth={2.2} /> : <Check size={13} strokeWidth={2.2} />}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pending-attachment chips (before send) — same chip style as the
                  full messages page so dismiss-on-X works without confusion. */}
              {pendingAtt.length > 0 && (
                <div style={{ padding: '6px 10px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-primary)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {pendingAtt.map((a, i) => (
                    <span key={i} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px 3px 10px', background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)', borderRadius: 999, fontSize: 11,
                    }}>
                      {a.type === 'image' ? `🖼 ${tch('photo')}` : a.type === 'video' ? `🎬 ${tch('video')}` : a.type === 'product' ? `🛍 ${tch('product')}` : a.type === 'order' ? `🧾 ${tch('order')}` : `📎 ${tch('file')}`}
                      <button type="button"
                        onClick={() => setPendingAtt((prev) => prev.filter((_, j) => j !== i))}
                        aria-label={tch('remove')}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'inline-flex', color: 'var(--text-tertiary)', padding: 2 }}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {isAdmin && (
                <ChatAiDraftPanel compact state={aiDraft.state}
                  onUse={(text) => { setInput(text.slice(0, 2000)); aiDraft.dismiss(); inputRef.current?.focus(); }}
                  onRegenerate={() => aiDraft.request(true)} onDismiss={aiDraft.dismiss} />
              )}
              <form onSubmit={send} style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid var(--bg-secondary)', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  disabled={sending}
                  aria-label={tch('attach')}
                  style={{
                    flexShrink: 0,
                    width: 36, height: 36, borderRadius: 8,
                    border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-tertiary)',
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Paperclip size={15} />
                </button>
                {isAdmin && <ChatAiDraftButton compact state={aiDraft.state} onClick={() => aiDraft.request(false)} disabled={sending} />}
                {/* Stays enabled while a reply is in flight (send() guards double
                    submits) so focus — and the conversation — isn't lost. */}
                <input
                  ref={inputRef}
                  className="cbInput"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tch('writeMessage')}
                  maxLength={2000}
                  style={{ flex: 1, minWidth: 0 }}
                />
                <button
                  type="submit"
                  disabled={sending || (!input.trim() && pendingAtt.length === 0)}
                  aria-label={tch('send')}
                  style={{
                    flexShrink: 0,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 36, height: 36, borderRadius: 8, border: 'none',
                    background: (sending || (!input.trim() && pendingAtt.length === 0)) ? 'var(--border-color-hover)' : 'var(--accent-primary)', color: 'var(--text-inverse)',
                    cursor: (sending || (!input.trim() && pendingAtt.length === 0)) ? 'not-allowed' : 'pointer',
                  }}
                >
                  <Send size={15} />
                </button>
              </form>

              <div style={{ padding: '8px 14px', borderTop: '1px solid var(--bg-secondary)', textAlign: 'center' }}>
                <button
                  onClick={() => { const id = active.id; closePanel(); router.push(`${basePath}/messages?c=${id}`); }}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                  {tch('openFull')}
                </button>
              </div>
            </>
          ) : (
            <>
              <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                {convos.length === 0 ? (
                  <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
                    <MessageSquare size={26} color="#cbd5e1" />
                    <div style={{ marginTop: 8 }}>{tch('noConversations')}</div>
                  </div>
                ) : convos.slice(0, 8).map((c) => {
                  const unread = (c.buyerUnread || c.sellerUnread || 0) > 0;
                  return (
                    <button key={c.id} className="cbRow" type="button" onClick={() => openThread(c)}>
                      <Avatar name={title(c)} src={avatarSrc(c)} size={36} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ fontSize: 14, fontWeight: unread ? 700 : 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.3 }}>
                            {title(c)}
                          </span>
                          {unread && (
                            <span
                              aria-hidden="true"
                              style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--accent-primary)', flexShrink: 0 }}
                            />
                          )}
                        </div>
                        <div style={{
                          fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 400,
                          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                          overflow: 'hidden', lineHeight: 1.4, marginTop: 2,
                        }}>
                          {c.lastMessage
                            ? `${c.lastSenderRole === effective ? `${tch('you')}: ` : ''}${c.lastMessage}`
                            : tch('noMessages')}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 3, letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 500 }}>
                          {timeAgo(c.lastMessageAt, tch)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div style={{ padding: '10px 14px', borderTop: '1px solid var(--bg-secondary)', textAlign: 'center' }}>
                <button
                  onClick={() => { closePanel(); router.push(`${basePath}/messages`); }}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                  {tch('viewAll')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Attachment picker — modal lives outside the popup so its backdrop
          covers the whole screen. Pass the active conversation id so the
          uploader's product/order pickers can scope by it. */}
      <ChatAttachmentPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        conversationId={active?.id}
        viewerRole={effective}
        onPick={(picked) => { setPendingAtt((prev) => [...prev, ...picked]); setPickerOpen(false); }}
      />
    </div>
  );
}
