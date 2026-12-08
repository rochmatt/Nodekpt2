'use client';

/**
 * SellerInbox — the full-page seller conversation inbox (list + thread + composer).
 *
 * Shared by BOTH `/seller/messages` and `/admin/messages`: the platform owner
 * signs in as ADMIN but holds the SellerProfile, so their customer chat IS the
 * seller inbox. Mounting the same component under /admin lets the admin read and
 * reply WITHOUT being bounced into the /seller portal (which is what happened
 * when only /seller/messages existed). Both routes call /api/seller/conversations
 * and send as senderRole SELLER — the only difference is which shell wraps it.
 */

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MessageSquare, Send, ArrowLeft, Paperclip, Smile, X, Check, CheckCheck, Trash2, CornerUpLeft } from 'lucide-react';
import { api } from '../lib/api';
import { useChatAiDraft, ChatAiDraftButton, ChatAiDraftPanel } from './ChatAiDraft';
import ChatAttachmentPicker from './ChatAttachmentPicker';
import ChatAttachmentBubble from './ChatAttachmentBubble';
import ChatEmojiPicker from './ChatEmojiPicker';
import ChatQuotedMessage from './ChatQuotedMessage';
import styles from './dashboard.module.css';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url ? (url.startsWith('http') ? url : `${API_BASE}${url}`) : null);

function timeAgo(iso, t) {
  if (!iso) return '';
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return t('justNow');
  if (min < 60) return `${min}${t('minAbbr')}`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}${t('hourAbbr')}`;
  return `${Math.floor(h / 24)}${t('dayAbbr')}`;
}

function MessagesInner({ admin = false }) {
  // The admin messages page reuses this seller inbox. Chat send/scoping stays as a seller,
  // but order cards must deep-link into the ADMIN shell (/admin/orders/<id>) so the admin
  // isn't dropped into the seller context on click — only the order-card bubble uses this.
  const orderCardRole = admin ? 'ADMIN' : 'SELLER';
  const t = useTranslations('sellerMessages');
  const tc = useTranslations('common');
  const tchat = useTranslations('chat');
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null); // { conversation, messages }
  const [input, setInput] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pendingAtt, setPendingAtt] = useState([]);
  const scrollRef = useRef(null);
  const pollRef = useRef(null);
  const inputRef = useRef(null);
  // AI reply draft — only in the admin inbox (the owner's own store); a suggestion, never sent by itself.
  const aiDraft = useChatAiDraft(admin && activeId ? activeId : null);

  const scrollDown = () => requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; });

  const loadList = useCallback(async () => {
    try {
      const r = await api.get('/api/seller/conversations');
      setConversations(r.conversations || []);
    } catch { /* ignore */ } finally { setLoadingList(false); }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  // Preselect from ?c=<id> (notification deep link).
  useEffect(() => {
    const c = searchParams.get('c');
    if (c) setActiveId(c);
  }, [searchParams]);

  const loadThread = useCallback(async (id, { silent } = {}) => {
    if (!silent) setLoadingThread(true);
    try {
      const r = await api.get(`/api/seller/conversations/${id}`);
      if (r.conversation?.id && r.conversation.id !== id) setActiveId(r.conversation.id);
      setConversations(prev => prev.some(c => c.id === (r.conversation?.id || id) && c.sellerUnread > 0)
        ? prev.map(c => c.id === (r.conversation?.id || id) ? { ...c, sellerUnread: 0 } : c) : prev);
      setThread((prev) => {
        if (silent && prev?.conversation?.id === r.conversation?.id && JSON.stringify(prev.messages) === JSON.stringify(r.messages)) return prev;
        scrollDown();
        return r;
      });
    } catch { /* ignore */ } finally { if (!silent) setLoadingThread(false); }
  }, []);

  useEffect(() => {
    if (!activeId) { setThread(null); return; }
    loadThread(activeId);
    pollRef.current = setInterval(() => loadThread(activeId, { silent: true }), 6000);
    return () => clearInterval(pollRef.current);
  }, [activeId, loadThread]);

  const [replyingTo, setReplyingTo] = useState(null); // { id, senderRole, text }

  // The reply box grows with its text (up to ~45% of the screen) and can be dragged
  // taller; it never shrinks while typing (a box dragged bigger stays big) and goes back
  // to one line once the message is sent.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    if (!input) { el.style.height = ''; return; }
    if (el.scrollHeight > el.clientHeight) el.style.height = `${Math.min(el.scrollHeight + 2, Math.round(window.innerHeight * 0.45))}px`;
  }, [input]);

  // Desktop: Enter sends, Shift+Enter starts a new line. Phones: Enter is a new line and
  // the Send button sends (a virtual keyboard has no Shift+Enter).
  function onReplyKey(e) {
    if (e.key !== 'Enter' || e.shiftKey || e.altKey || e.nativeEvent.isComposing) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;
    e.preventDefault();
    if (!sending) e.currentTarget.form?.requestSubmit();
  }

  async function send(e) {
    e.preventDefault();
    const body = input.trim();
    if ((!body && pendingAtt.length === 0) || !activeId) return;
    setSending(true);
    const savedBody = body, savedAtt = pendingAtt, savedReply = replyingTo;
    const optimistic = {
      id: `tmp-${Date.now()}`, senderRole: 'SELLER', body,
      attachments: savedAtt, createdAt: new Date().toISOString(),
      ...(savedReply ? { replyTo: { senderRole: savedReply.senderRole, text: savedReply.text } } : {}),
    };
    setThread((t) => ({ ...t, messages: [...(t?.messages || []), optimistic] }));
    setInput(''); setPendingAtt([]); setReplyingTo(null);
    scrollDown();
    try {
      const r = await api.post(`/api/seller/conversations/${activeId}/messages`,
        { body: savedBody, attachments: savedAtt.length ? savedAtt : undefined, replyToId: savedReply?.id });
      setThread((t) => ({ ...t, messages: t.messages.map((m) => (m.id === optimistic.id ? r.message : m)) }));
      loadList();
    } catch (err) {
      setThread((t) => ({ ...t, messages: t.messages.filter((m) => m.id !== optimistic.id) }));
      setInput(savedBody); setPendingAtt(savedAtt); setReplyingTo(savedReply);
      if (err?.message) alert(err.message);
    } finally { setSending(false); }
  }

  async function unsend(messageId) {
    if (!confirm(t('unsendConfirm'))) return;
    const prevMsgs = thread?.messages || [];
    setThread((tt) => ({ ...tt, messages: tt.messages.filter((m) => m.id !== messageId) }));
    try {
      await api.delete(`/api/seller/conversations/${activeId}/messages/${messageId}`);
      loadList();
    } catch (err) {
      setThread((tt) => ({ ...tt, messages: prevMsgs })); // restore on failure
      alert(err?.message || t('unsendFailed'));
    }
  }

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <style>{`
        .msgGrid { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 16px; align-items: start; }
        .msgGrid > * { min-width: 0; }
        /* Phones show the list OR the open thread. !important: the thread pane's inline
           display:flex otherwise beat this rule and an empty "pick a conversation" card
           sat under the list. */
        @media (max-width: 760px) { .msgGrid { grid-template-columns: minmax(0, 1fr); } .msgThreadPane { display: ${activeId ? 'flex' : 'none'} !important; } .msgListPane { display: ${activeId ? 'none' : 'block'}; } }
        .msgReplyBtn { opacity: 0; transition: opacity .12s; }
        .msgRow:hover .msgReplyBtn, .msgReplyBtn:focus { opacity: 1; }
        @media (hover: none) { .msgReplyBtn { opacity: 0.6; } }
        @media (pointer: coarse) { .msgReplyHint { display: none; } }
      `}</style>

      <div className="msgGrid">
        {/* Conversation list */}
        <div className={`${styles.card} msgListPane`} style={{ padding: 0, overflow: 'hidden' }}>
          {loadingList ? (
            <div style={{ padding: 24, textAlign: 'center' }}><div className="spinner" /></div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
              <MessageSquare size={28} color="#cbd5e1" /><div style={{ marginTop: 8 }}>{t('noMessages')}</div>
            </div>
          ) : conversations.map((c) => (
            <button key={c.id} onClick={() => setActiveId(c.id)} style={{
              width: '100%', textAlign: 'left', padding: '12px 14px', border: 'none', borderBottom: '1px solid #f1f5f9',
              background: c.id === activeId ? '#f0fdfa' : '#fff', cursor: 'pointer', display: 'flex', gap: 10,
            }}>
              {c.buyer?.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={absUrl(c.buyer.avatarUrl)} alt=""
                  style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid #e2e8f0' }} />
              ) : (
                <div style={{
                  width: 36, height: 36, borderRadius: 6, background: '#f1f5f9',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}><MessageSquare size={16} color="#94a3b8" /></div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.buyer?.name || 'Buyer'}</strong>
                  {c.sellerUnread > 0 && <span style={{ background: '#0d9488', color: '#fff', fontSize: 10, fontWeight: 700, borderRadius: 999, padding: '1px 6px' }}>{c.sellerUnread}</span>}
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: '#94a3b8' }}>{timeAgo(c.lastMessageAt, t)}</span>
                </div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.lastMessage ? `${c.lastSenderRole === 'SELLER' ? `${tchat('you')}: ` : ''}${c.lastMessage}` : '—'}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Thread */}
        <div className={`${styles.card} msgThreadPane`} style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 420 }}>
          {!activeId ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: 13, padding: 30 }}>
              {t('selectConv')}
            </div>
          ) : (
            <>
              <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button onClick={() => setActiveId(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'inline-flex' }}><ArrowLeft size={16} /></button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{thread?.conversation?.buyer?.name || 'Buyer'}</div>
                  </div>
                </div>

              </div>

              <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420 }}>
                {loadingThread ? (
                  <div style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>{tc('loading')}</div>
                ) : (thread?.messages || []).map((m) => {
                  const mine = m.senderRole === 'SELLER';
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  const isOptimistic = String(m.id || '').startsWith('tmp-');
                  const isReply = 'replyTo' in m;
                  const preview = (m.body || '').trim() || (atts.length ? (atts[0].type === 'image' ? `🖼 ${t('attImage')}` : atts[0].type === 'video' ? `🎬 ${t('attVideo')}` : atts[0].type === 'order' ? `🧾 ${atts[0].snapshot?.orderNumber || t('attOrder')}` : `📦 ${atts[0].snapshot?.name || t('product')}`) : '');
                  return (
                    <div key={m.id} className="msgRow" style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', display: 'flex', flexDirection: 'column', gap: 5, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                      {(m.body || isReply) && (
                        <div style={{
                          padding: '8px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                          background: mine ? '#0d9488' : '#f1f5f9', color: mine ? '#fff' : '#0f172a', maxWidth: '100%',
                        }}>
                          {isReply && (
                            <div style={{ marginBottom: m.body ? 6 : 0 }}>
                              <ChatQuotedMessage reply={m.replyTo} viewerRole="SELLER" insideMine={mine} />
                            </div>
                          )}
                          {m.body}
                        </div>
                      )}
                      {m.contextPackage && <ChatAttachmentBubble attachment={{ type: 'product', packageId: m.contextPackage.id, snapshot: m.contextPackage }} viewerRole="SELLER" mine={mine} />}
                      {atts.map((att, idx) => (
                        <ChatAttachmentBubble key={idx} attachment={att} viewerRole={orderCardRole} mine={mine} />
                      ))}
                      {!isOptimistic && (
                        <button type="button" className="msgReplyBtn" onClick={() => setReplyingTo({ id: m.id, senderRole: m.senderRole, text: preview })}
                          title={t('replyTo')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3, padding: 0 }}>
                          <CornerUpLeft size={12} /> {t('replyTo')}
                        </button>
                      )}
                      {mine && !isOptimistic && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: -2 }}>
                          {!m.isRead && (
                            <button type="button" onClick={() => unsend(m.id)} title={t('unsend')}
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3, padding: 0 }}>
                              <Trash2 size={12} /> {t('unsend')}
                            </button>
                          )}
                          <span title={m.isRead ? (m.readAt ? t('readAt', { time: new Date(m.readAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) }) : t('read')) : t('delivered')}
                            style={{ display: 'inline-flex', alignItems: 'center', color: m.isRead ? '#0d9488' : '#94a3b8' }}>
                            {m.isRead ? <CheckCheck size={14} strokeWidth={2.2} /> : <Check size={14} strokeWidth={2.2} />}
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {pendingAtt.length > 0 && (
                <div style={{ padding: '8px 12px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {pendingAtt.map((a, i) => (
                    <span key={i} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px 3px 10px', background: '#fff',
                      border: '1px solid #e2e8f0', borderRadius: 999, fontSize: 11,
                    }}>
                      {a.type === 'product' ? `📦 ${a.snapshot?.name?.slice(0, 22) || t('product')}`
                        : a.type === 'order'   ? `🧾 ${a.snapshot?.orderNumber || t('attOrder')}`
                        : a.type === 'image'   ? `🖼 ${a.filename?.slice(0, 18) || t('attImage')}`
                        : `🎬 ${a.filename?.slice(0, 18) || t('attVideo')}`}
                      <button type="button" onClick={() => setPendingAtt((p) => p.filter((_, j) => j !== i))}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626', display: 'inline-flex', padding: 0 }}
                        aria-label={t('removeAtt')}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {replyingTo && (
                <div style={{ padding: '8px 12px 0' }}>
                  <ChatQuotedMessage reply={replyingTo} viewerRole="SELLER" onCancel={() => setReplyingTo(null)} />
                </div>
              )}

              {admin && (
                <ChatAiDraftPanel state={aiDraft.state}
                  onUse={(text) => { setInput(text.slice(0, 2000)); aiDraft.dismiss(); }}
                  onRegenerate={() => aiDraft.request(true)} onDismiss={aiDraft.dismiss} />
              )}
              <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: '12px 12px 6px', borderTop: '1px solid #e2e8f0', alignItems: 'flex-end', position: 'relative' }}>
                <button type="button" onClick={() => setPickerOpen(true)} disabled={sending} aria-label={t('attach')}
                  style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: '#64748b', flexShrink: 0 }}>
                  <Paperclip size={15} />
                </button>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <button type="button" onClick={() => setEmojiOpen((o) => !o)} disabled={sending} aria-label="Emoji"
                    style={{ border: '1px solid #e2e8f0', background: emojiOpen ? '#f0fdfa' : '#fff', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: emojiOpen ? '#0d9488' : '#64748b' }}>
                    <Smile size={15} />
                  </button>
                  <ChatEmojiPicker open={emojiOpen} onClose={() => setEmojiOpen(false)} onPick={(em) => setInput((s) => (s + em).slice(0, 2000))} />
                </div>
                {admin && <ChatAiDraftButton state={aiDraft.state} onClick={() => aiDraft.request(false)} disabled={sending} />}
                <textarea ref={inputRef} className="form-textarea" rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onReplyKey}
                  placeholder={t('replyPlaceholder')} aria-label={t('replyPlaceholder')} maxLength={2000}
                  style={{ flex: 1, minWidth: 0, minHeight: 40, maxHeight: '60vh', resize: 'vertical', lineHeight: 1.45, padding: '0.55rem 0.85rem', overflowY: 'auto' }} />
                <button type="submit" className="btn btn-primary btn-sm"
                  disabled={sending || (!input.trim() && pendingAtt.length === 0)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <Send size={14} /> {t('send')}
                </button>
              </form>
              <p className="msgReplyHint" style={{ margin: 0, padding: '0 12px 8px', fontSize: 11, color: '#94a3b8', textAlign: 'right' }}>{t('replyHint')}</p>

              <ChatAttachmentPicker
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                conversationId={activeId}
                viewerRole="SELLER"
                onPick={(arr) => setPendingAtt((p) => [...p, ...arr].slice(0, 4))}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default function SellerInbox({ admin = false }) {
  return (
    <Suspense fallback={<div className={styles.loading}><div className="spinner" /></div>}>
      <MessagesInner admin={admin} />
    </Suspense>
  );
}
