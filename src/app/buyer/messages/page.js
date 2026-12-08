'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { MessageSquare, Send, ArrowLeft, Paperclip, Smile, X, Check, CheckCheck, Trash2, CornerUpLeft } from 'lucide-react';
import { api } from '../../lib/api';
import ChatAttachmentPicker from '../../components/ChatAttachmentPicker';
import ChatAttachmentBubble from '../../components/ChatAttachmentBubble';
import ChatEmojiPicker from '../../components/ChatEmojiPicker';
import ChatQuotedMessage from '../../components/ChatQuotedMessage';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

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

function MessagesInner() {
  const t = useTranslations('buyerMessages');
  const tc = useTranslations('common');
  const tchat = useTranslations('chat');
  const searchParams = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null);
  const [input, setInput] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pendingAtt, setPendingAtt] = useState([]);
  const scrollRef = useRef(null);
  const pollRef = useRef(null);

  const scrollDown = () => requestAnimationFrame(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; });

  const loadList = useCallback(async () => {
    try {
      const r = await api.get('/api/buyer/conversations');
      setConversations(r.conversations || []);
    } catch { /* ignore */ } finally { setLoadingList(false); }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  // Preselect from ?c=<id> (deep-link from storefront / notification).
  useEffect(() => {
    const c = searchParams.get('c');
    if (c) setActiveId(c);
  }, [searchParams]);

  const loadThread = useCallback(async (id, { silent } = {}) => {
    if (!silent) setLoadingThread(true);
    try {
      const r = await api.get(`/api/buyer/conversations/${id}`);
      if (r.conversation?.id && r.conversation.id !== id) setActiveId(r.conversation.id);
      setConversations(prev => prev.some(c => c.id === (r.conversation?.id || id) && c.buyerUnread > 0)
        ? prev.map(c => c.id === (r.conversation?.id || id) ? { ...c, buyerUnread: 0 } : c) : prev);
      setThread((prev) => {
        // Poll responses include the shared conversation header, including old links.
        const conversation = r.conversation || (prev?.conversation?.id === id ? prev.conversation : null);
        if (silent && prev?.conversation?.id === r.conversation?.id && JSON.stringify(prev.messages) === JSON.stringify(r.messages)) return prev;
        scrollDown();
        return { conversation, messages: r.messages };
      });
    } catch { /* ignore */ } finally { if (!silent) setLoadingThread(false); }
  }, []);

  useEffect(() => {
    if (!activeId) { setThread(null); return; }
    // Find the conversation in the list so the header has seller info before
    // the thread GET returns (avoids a flash of empty header).
    const fromList = conversations.find((c) => c.id === activeId);
    if (fromList) {
      setThread((prev) => prev || {
        conversation: { id: fromList.id, storeName: fromList.seller?.storeName, package: fromList.package },
        messages: [],
      });
    }
    loadThread(activeId);
    pollRef.current = setInterval(() => loadThread(activeId, { silent: true }), 6000);
    return () => clearInterval(pollRef.current);
  }, [activeId, loadThread, conversations]);

  const [replyingTo, setReplyingTo] = useState(null); // { id, senderRole, text }

  async function send(e) {
    e.preventDefault();
    const body = input.trim();
    if ((!body && pendingAtt.length === 0) || !activeId) return;
    setSending(true);
    const savedBody = body, savedAtt = pendingAtt;
    const savedReply = replyingTo;
    const optimistic = {
      id: `tmp-${Date.now()}`, senderRole: 'BUYER', body,
      attachments: savedAtt, createdAt: new Date().toISOString(),
      ...(savedReply ? { replyTo: { senderRole: savedReply.senderRole, text: savedReply.text } } : {}),
    };
    setThread((t) => ({ ...t, messages: [...(t?.messages || []), optimistic] }));
    setInput(''); setPendingAtt([]); setReplyingTo(null);
    scrollDown();
    try {
      const r = await api.post(`/api/buyer/conversations/${activeId}/messages`,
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
      await api.delete(`/api/buyer/conversations/${activeId}/messages/${messageId}`);
      loadList();
    } catch (err) {
      setThread((tt) => ({ ...tt, messages: prevMsgs })); // restore on failure
      alert(err?.message || t('unsendFailed'));
    }
  }

  const header = thread?.conversation;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <style>{`
        /* minmax(0, …) lets the 1fr track shrink below its content's intrinsic
           size — without it a wide chat bubble / image could push the column
           (and the page) past the viewport on mobile. */
        .msgGrid { display: grid; grid-template-columns: 320px minmax(0, 1fr); gap: 16px; align-items: start; }
        .msgGrid > * { min-width: 0; }
        /* Phones show the list OR the open thread. !important: the thread pane's inline
           display:flex otherwise beat this rule and an empty "pick a conversation" card
           sat under the list. */
        @media (max-width: 760px) { .msgGrid { grid-template-columns: minmax(0, 1fr); } .msgThreadPane { display: ${activeId ? 'flex' : 'none'} !important; } .msgListPane { display: ${activeId ? 'none' : 'block'}; } }
        /* Reply button: hidden until the message row is hovered (or focused). */
        .msgReplyBtn { opacity: 0; transition: opacity .12s; }
        .msgRow:hover .msgReplyBtn, .msgReplyBtn:focus { opacity: 1; }
        @media (hover: none) { .msgReplyBtn { opacity: 0.6; } }
      `}</style>

      <div className="msgGrid">
        {/* Conversation list */}
        <div className={`${styles.card} msgListPane`} style={{ padding: 0, overflow: 'hidden' }}>
          {loadingList ? (
            <div style={{ padding: 24, textAlign: 'center' }}><div className="spinner" /></div>
          ) : conversations.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
              <MessageSquare size={28} color="#cbd5e1" />
              <div style={{ marginTop: 8 }}>{t('noConversations')}</div>
              <div style={{ fontSize: 11, marginTop: 4 }}>{t('startChat')}</div>
            </div>
          ) : conversations.map((c) => (
            <button key={c.id} onClick={() => setActiveId(c.id)} style={{
              width: '100%', textAlign: 'left', padding: '12px 14px', border: 'none', borderBottom: '1px solid var(--bg-secondary)',
              background: c.id === activeId ? 'var(--tint-accent-bg)' : 'var(--bg-card)', cursor: 'pointer', display: 'flex', gap: 10,
            }}>
              {/* One conversation per store. */}
              {c.seller?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={absUrl(c.seller.logoUrl)} alt=""
                  style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid var(--border-color)' }} />
              ) : (
                <div style={{
                  width: 36, height: 36, borderRadius: 6, background: 'var(--bg-secondary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}><MessageSquare size={16} color="#94a3b8" /></div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.seller?.storeName || t('store')}</strong>
                  {c.buyerUnread > 0 && <span style={{ background: 'var(--accent-primary)', color: 'var(--text-inverse)', fontSize: 10, fontWeight: 700, borderRadius: 999, padding: '1px 6px' }}>{c.buyerUnread}</span>}
                  <span style={{ marginLeft: 'auto', fontSize: 11, color: '#94a3b8' }}>{timeAgo(c.lastMessageAt, t)}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {c.lastMessage ? `${c.lastSenderRole === 'BUYER' ? `${tchat('you')}: ` : ''}${c.lastMessage}` : '—'}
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
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button onClick={() => setActiveId(null)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'inline-flex' }}><ArrowLeft size={16} /></button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{header?.storeName || t('store')}</div>
                  </div>
                </div>

              </div>

              <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420 }}>
                {loadingThread && !thread?.messages?.length ? (
                  <div style={{ textAlign: 'center', color: '#94a3b8', padding: 20 }}>{tc('loading')}</div>
                ) : (thread?.messages || []).map((m) => {
                  const mine = m.senderRole === 'BUYER';
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  // Tick mark hides on optimistic temp messages (no backend
                  // confirmation yet) so single-tick only appears once truly sent.
                  const isOptimistic = String(m.id || '').startsWith('tmp-');
                  const isReply = 'replyTo' in m;
                  const preview = (m.body || '').trim() || (atts.length ? (atts[0].type === 'image' ? `🖼 ${t('attImage')}` : atts[0].type === 'video' ? `🎬 ${t('attVideo')}` : atts[0].type === 'order' ? `🧾 ${atts[0].snapshot?.orderNumber || t('attOrder')}` : `📦 ${atts[0].snapshot?.name || t('product')}`) : '');
                  return (
                    <div key={m.id} className="msgRow" style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', display: 'flex', flexDirection: 'column', gap: 5, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                      {(m.body || isReply) && (
                        <div style={{
                          padding: '8px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                          background: mine ? 'var(--accent-primary)' : 'var(--bg-secondary)', color: mine ? 'var(--text-inverse)' : 'var(--text-primary)', maxWidth: '100%',
                        }}>
                          {isReply && (
                            <div style={{ marginBottom: m.body ? 6 : 0 }}>
                              <ChatQuotedMessage reply={m.replyTo} viewerRole="BUYER" insideMine={mine} />
                            </div>
                          )}
                          {m.body}
                        </div>
                      )}
                      {m.contextPackage && <ChatAttachmentBubble attachment={{ type: 'product', packageId: m.contextPackage.id, snapshot: m.contextPackage }} viewerRole="BUYER" mine={mine} />}
                      {atts.map((att, idx) => (
                        <ChatAttachmentBubble key={idx} attachment={att} viewerRole="BUYER" mine={mine} />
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
                            style={{ display: 'inline-flex', alignItems: 'center', color: m.isRead ? 'var(--accent-primary)' : '#94a3b8' }}>
                            {m.isRead ? <CheckCheck size={14} strokeWidth={2.2} /> : <Check size={14} strokeWidth={2.2} />}
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {pendingAtt.length > 0 && (
                <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-primary)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {pendingAtt.map((a, i) => (
                    <span key={i} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: '3px 8px 3px 10px', background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)', borderRadius: 999, fontSize: 11,
                    }}>
                      {a.type === 'product' ? `📦 ${a.snapshot?.name?.slice(0, 22) || t('product')}`
                        : a.type === 'order'   ? `🧾 ${a.snapshot?.orderNumber || t('attOrder')}`
                        : a.type === 'image'   ? `🖼 ${a.filename?.slice(0, 18) || t('attImage')}`
                        : `🎬 ${a.filename?.slice(0, 18) || t('attVideo')}`}
                      <button type="button" onClick={() => setPendingAtt((p) => p.filter((_, j) => j !== i))}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--tw-red-600)', display: 'inline-flex', padding: 0 }}
                        aria-label={t('removeAtt')}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {replyingTo && (
                <div style={{ padding: '8px 12px 0' }}>
                  <ChatQuotedMessage reply={replyingTo} viewerRole="BUYER" onCancel={() => setReplyingTo(null)} />
                </div>
              )}

              <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--border-color)', alignItems: 'center', position: 'relative' }}>
                <button type="button" onClick={() => setPickerOpen(true)} disabled={sending} aria-label={t('attach')}
                  style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                  <Paperclip size={15} />
                </button>
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <button type="button" onClick={() => setEmojiOpen((o) => !o)} disabled={sending} aria-label="Emoji"
                    style={{ border: '1px solid var(--border-color)', background: emojiOpen ? 'var(--tint-accent-bg)' : 'var(--bg-card)', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: emojiOpen ? 'var(--accent-primary)' : 'var(--text-tertiary)' }}>
                    <Smile size={15} />
                  </button>
                  <ChatEmojiPicker open={emojiOpen} onClose={() => setEmojiOpen(false)} onPick={(em) => setInput((s) => (s + em).slice(0, 2000))} />
                </div>
                <input className="form-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('replyPlaceholder')} maxLength={2000} style={{ flex: 1, minWidth: 0 }} />
                <button type="submit" className="btn btn-primary btn-sm"
                  disabled={sending || (!input.trim() && pendingAtt.length === 0)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <Send size={14} /> {t('send')}
                </button>
              </form>

              <ChatAttachmentPicker
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                conversationId={activeId}
                viewerRole="BUYER"
                onPick={(arr) => setPendingAtt((p) => [...p, ...arr].slice(0, 4))}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default function BuyerMessagesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MessagesInner />
    </Suspense>
  );
}
