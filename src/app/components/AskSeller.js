'use client';

/**
 * AskSeller — pre-sale product chat widget shown in the seller card on a
 * product page. A buyer opens a thread, asks a question, and polls for the
 * seller's reply. Guests are sent to login first (returning to the product).
 *
 * UI: a "Chat Now" button that opens a centred modal overlay. The modal
 * header shows the seller AND the product being asked about so the buyer
 * always sees the context of their question. Backdrop click or X closes.
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter, usePathname } from 'next/navigation';
import { MessageCircle, Send, X, Package as PackageIcon, ExternalLink, Paperclip, CornerUpLeft } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from './AuthProvider';
import ChatAttachmentPicker from './ChatAttachmentPicker';
import ChatAttachmentBubble from './ChatAttachmentBubble';
import ChatQuotedMessage from './ChatQuotedMessage';
import { useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url ? (url.startsWith('http') ? url : `${API_BASE}${url}`) : null);

export default function AskSeller({
  sellerId, packageId, sellerName,
  packageName, packageImage, packageSlug,
  onToggle, triggerLabel, triggerStyle,
}) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations('chat');
  const [open, setOpen] = useState(false);
  const [convoId, setConvoId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAtt, setPendingAtt] = useState([]); // attachments staged for next send
  const scrollRef = useRef(null);
  const pollRef = useRef(null);
  const inputRef = useRef(null);

  const scrollDown = () => {
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  };

  function closeChat() {
    setOpen(false);
    onToggle?.(false);
    // Stop the polling immediately so a closed modal doesn't keep hitting
    // the API.
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }

  async function openChat() {
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setOpen(true);
    onToggle?.(true);
    setLoading(true);
    setError('');
    try {
      const r = await api.post('/api/buyer/conversations/open', { sellerId, packageId });
      setConvoId(r.conversation.id);
      setMessages(r.messages || []);
      // Keep the selected product as message context inside the shared store chat.
      if (packageId && r.conversation.package) setPendingAtt(prev => prev.some(att => att.type === 'product' && att.packageId === packageId)
        ? prev : [{ type: 'product', packageId, snapshot: r.conversation.package }, ...prev].slice(0, 4));
      scrollDown();
      // Autofocus the input so the buyer can just start typing.
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch (e) {
      setError(e.message || t('openFailed'));
    } finally {
      setLoading(false);
    }
  }

  // Poll for new messages every 6s while the panel is open.
  const poll = useCallback(async () => {
    if (!convoId) return;
    try {
      const r = await api.get(`/api/buyer/conversations/${convoId}`);
      setMessages((prev) => {
        if ((r.messages || []).length !== prev.length) { scrollDown(); return r.messages; }
        return prev;
      });
    } catch { /* ignore transient poll errors */ }
  }, [convoId]);

  useEffect(() => {
    if (open && convoId) {
      pollRef.current = setInterval(poll, 6000);
      return () => clearInterval(pollRef.current);
    }
  }, [open, convoId, poll]);

  // Close on ESC; lock body scroll while modal open.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') closeChat(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const [replyingTo, setReplyingTo] = useState(null);

  async function send(e) {
    e.preventDefault();
    // React portals propagate events through the component tree, not the DOM
    // tree. The product page wraps everything in a <form onSubmit={handleOrder}>
    // that creates an order + navigates to /buyer/orders/:id. Without stopping
    // propagation here, pressing Enter in the chat input would send the chat
    // AND submit the parent order form.
    e.stopPropagation();
    const body = input.trim();
    if ((!body && pendingAtt.length === 0) || !convoId) return;
    setSending(true);
    setError('');
    const savedReply = replyingTo;
    const optimistic = {
      id: `tmp-${Date.now()}`, senderRole: 'BUYER', body,
      attachments: pendingAtt, createdAt: new Date().toISOString(),
      ...(savedReply ? { replyTo: { senderRole: savedReply.senderRole, text: savedReply.text } } : {}),
    };
    setMessages((m) => [...m, optimistic]);
    const savedBody = body;
    const savedAtt  = pendingAtt;
    setInput(''); setPendingAtt([]); setReplyingTo(null);
    scrollDown();
    try {
      const r = await api.post(`/api/buyer/conversations/${convoId}/messages`,
        { body: savedBody, attachments: savedAtt.length ? savedAtt : undefined, replyToId: savedReply?.id });
      setMessages((m) => m.map((x) => (x.id === optimistic.id ? r.message : x)));
    } catch (e) {
      setError(e.message || t('sendFailed'));
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setInput(savedBody); setPendingAtt(savedAtt); setReplyingTo(savedReply);
    } finally {
      setSending(false);
    }
  }

  const productCover = absUrl(packageImage);

  // The product page wraps the entire pricing grid in a `<form>` for the
  // checkout button. Without a portal, this modal renders inside that form,
  // so the inner chat form's submit (Enter key) bubbles up and triggers a
  // navigation. Portaling to document.body breaks that DOM nesting.
  const modal = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('chatWith', { name: sellerName || t('seller') })}
      onClick={closeChat}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(15,23,42,.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16,
        backdropFilter: 'blur(2px)',
      }}
    >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)', borderRadius: 14, width: '100%', maxWidth: 480,
              maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
              boxShadow: '0 20px 60px rgba(15,23,42,.45)',
            }}
          >
            {/* Header */}
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MessageCircle size={18} color="#0d9488" />
                <strong style={{ fontSize: 15, minWidth: 0, overflowWrap: 'anywhere' }}>{t('chatWith', { name: sellerName || t('seller') })}</strong>
                <button
                  type="button" onClick={closeChat} aria-label={t('closeChat')}
                  style={{ marginLeft: 'auto', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-tertiary)', display: 'inline-flex' }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Product context — always shown so the buyer + seller stay
                  anchored on what's being asked about. */}
              {(packageName || packageId) && (
                <div style={{
                  marginTop: 10, padding: '8px 10px', background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)', borderRadius: 8,
                  display: 'flex', alignItems: 'center', gap: 10,
                }}>
                  {productCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={productCover} alt={packageName || t('product')}
                      style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid var(--border-color)' }} />
                  ) : (
                    <div style={{
                      width: 40, height: 40, borderRadius: 6, background: 'var(--bg-secondary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      <PackageIcon size={18} color="#94a3b8" />
                    </div>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      {t('askingAbout')}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {packageName || t('thisProduct')}
                    </div>
                  </div>
                  {packageSlug && (
                    <a
                      href={`/marketplace/${packageSlug}`}
                      style={{ fontSize: 11, color: 'var(--accent-primary)', display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'none' }}
                      title={t('openProductPage')}
                    >
                      {t('view')} <ExternalLink size={11} />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Messages */}
            <div ref={scrollRef} style={{
              flex: 1, overflowY: 'auto', padding: 14,
              display: 'flex', flexDirection: 'column', gap: 8,
              background: 'var(--bg-primary)',
            }}>
              {loading ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: 20 }}>{t('loading')}</div>
              ) : messages.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: 30 }}>
                  {t('emptyBuyer')}
                </div>
              ) : (
                messages.map((m) => {
                  const mine = m.senderRole === 'BUYER';
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  const isReply = 'replyTo' in m;
                  const isOptimistic = String(m.id || '').startsWith('tmp-');
                  const preview = (m.body || '').trim() || (atts.length ? (atts[0].type === 'image' ? `🖼 ${t('photo')}` : atts[0].type === 'video' ? `🎬 ${t('video')}` : atts[0].type === 'order' ? `🧾 ${atts[0].snapshot?.orderNumber || t('order')}` : `📦 ${atts[0].snapshot?.name || t('product')}`) : '');
                  return (
                    <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 5, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                      {(m.body || isReply) && (
                        <div style={{
                          padding: '8px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                          background: mine ? 'var(--accent-primary)' : 'var(--bg-card)', color: mine ? 'var(--text-inverse)' : 'var(--text-primary)',
                          border: mine ? 'none' : '1px solid var(--border-color)', maxWidth: '100%',
                          borderBottomRightRadius: mine ? 3 : 12, borderBottomLeftRadius: mine ? 12 : 3,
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
                        <div key={idx} style={{ padding: att.type === 'image' || att.type === 'video' ? 0 : 0 }}>
                          <ChatAttachmentBubble attachment={att} viewerRole="BUYER" mine={mine} />
                        </div>
                      ))}
                      {!isOptimistic && (
                        <button type="button" onClick={() => setReplyingTo({ id: m.id, senderRole: m.senderRole, text: preview })}
                          title={t('replyAction')} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 3, padding: 0, opacity: 0.6 }}>
                          <CornerUpLeft size={12} /> {t('replyAction')}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {error && <div style={{ padding: '8px 14px', fontSize: 12, color: 'var(--tw-red-700)', background: 'var(--tw-red-100)' }}>{error}</div>}

            {pendingAtt.length > 0 && (
              <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-primary)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {pendingAtt.map((a, i) => (
                  <span key={i} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 8px 3px 10px', background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)', borderRadius: 999, fontSize: 11,
                  }}>
                    {a.type === 'product' ? `📦 ${a.snapshot?.name?.slice(0, 22) || t('product')}`
                      : a.type === 'order'   ? `🧾 ${a.snapshot?.orderNumber || t('order')}`
                      : a.type === 'image'   ? `🖼 ${a.filename?.slice(0, 18) || t('photo')}`
                      : `🎬 ${a.filename?.slice(0, 18) || t('video')}`}
                    <button type="button" onClick={() => setPendingAtt((p) => p.filter((_, j) => j !== i))}
                      style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--tw-red-600)', display: 'inline-flex', padding: 0 }}
                      aria-label={t('removeAttachment')}>
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {replyingTo && (
              <div style={{ padding: '8px 12px 0', background: 'var(--bg-card)' }}>
                <ChatQuotedMessage reply={replyingTo} viewerRole="BUYER" onCancel={() => setReplyingTo(null)} />
              </div>
            )}

            <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid var(--border-color)', background: 'var(--bg-card)', alignItems: 'center' }}>
              <button type="button" onClick={() => setPickerOpen(true)} disabled={sending} aria-label={t('attach')}
                style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: 'var(--text-tertiary)', flexShrink: 0 }}>
                <Paperclip size={15} />
              </button>
              <input
                ref={inputRef}
                className="form-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('writeQuestion')}
                maxLength={2000}
                style={{ flex: 1 }}
              />
              <button type="submit" className="btn btn-primary btn-sm"
                disabled={sending || (!input.trim() && pendingAtt.length === 0)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Send size={14} /> {t('send')}
              </button>
            </form>

            <ChatAttachmentPicker
              open={pickerOpen}
              onClose={() => setPickerOpen(false)}
              conversationId={convoId}
              viewerRole="BUYER"
              onPick={(arr) => setPendingAtt((p) => [...p, ...arr].slice(0, 4))}
            />
          </div>
        </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={openChat}
        style={{
          width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          padding: '9px 14px', borderRadius: 9, cursor: 'pointer', fontSize: 14, fontWeight: 600,
          border: '1.5px solid #f97316', background: 'var(--tw-orange-50)', color: '#ea580c',
          ...triggerStyle,
        }}
      >
        <MessageCircle size={15} /> {triggerLabel || t('chatNow')}
      </button>
      {modal && typeof document !== 'undefined' ? createPortal(modal, document.body) : null}
    </>
  );
}
