'use client';

/**
 * ContactBuyer — seller-side chat widget (the mirror of AskSeller). A seller
 * opens a thread with one of their buyers straight from the order row, sends a
 * message, and polls for the buyer's reply. Reuses the shared Chat* pieces.
 *
 * UI: a trigger button that opens a centred modal overlay. The header shows the
 * buyer AND the order/product context so both sides stay anchored on what the
 * conversation is about. Backdrop click or X closes.
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, Send, X, Package as PackageIcon, Paperclip, CornerUpLeft } from 'lucide-react';
import { api } from '../lib/api';
import ChatAttachmentPicker from './ChatAttachmentPicker';
import ChatAttachmentBubble from './ChatAttachmentBubble';
import ChatQuotedMessage from './ChatQuotedMessage';
import { useTranslations } from 'next-intl';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url ? (url.startsWith('http') ? url : `${API_BASE}${url}`) : null);

export default function ContactBuyer({
  buyerId, packageId, buyerName, contextLabel,
  onToggle, triggerLabel, triggerStyle,
}) {
  const t = useTranslations('chat');
  const [open, setOpen] = useState(false);
  const [convoId, setConvoId] = useState(null);
  const [convoMeta, setConvoMeta] = useState(null); // { buyer, package } from open
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingAtt, setPendingAtt] = useState([]); // attachments staged for next send
  const [replyingTo, setReplyingTo] = useState(null);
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
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }

  async function openChat() {
    setOpen(true);
    onToggle?.(true);
    setLoading(true);
    setError('');
    try {
      const r = await api.post('/api/seller/conversations/open', { buyerId, packageId });
      setConvoId(r.conversation.id);
      setConvoMeta(r.conversation);
      setMessages(r.messages || []);
      if (packageId && r.conversation.package) setPendingAtt(prev => prev.some(att => att.type === 'product' && att.packageId === packageId)
        ? prev : [{ type: 'product', packageId, snapshot: r.conversation.package }, ...prev].slice(0, 4));
      scrollDown();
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
      const r = await api.get(`/api/seller/conversations/${convoId}`);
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

  async function send(e) {
    e.preventDefault();
    e.stopPropagation();
    const body = input.trim();
    if ((!body && pendingAtt.length === 0) || !convoId) return;
    setSending(true);
    setError('');
    const savedReply = replyingTo;
    const optimistic = {
      id: `tmp-${Date.now()}`, senderRole: 'SELLER', body,
      attachments: pendingAtt, createdAt: new Date().toISOString(),
      ...(savedReply ? { replyTo: { senderRole: savedReply.senderRole, text: savedReply.text } } : {}),
    };
    setMessages((m) => [...m, optimistic]);
    const savedBody = body;
    const savedAtt = pendingAtt;
    setInput(''); setPendingAtt([]); setReplyingTo(null);
    scrollDown();
    try {
      const r = await api.post(`/api/seller/conversations/${convoId}/messages`,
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

  const productCover = absUrl(convoMeta?.package?.image);
  const contextTitle = contextLabel || convoMeta?.package?.name || null;

  const modal = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('chatWith', { name: buyerName || t('buyer') })}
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
          background: '#fff', borderRadius: 14, width: '100%', maxWidth: 480,
          maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(15,23,42,.45)',
        }}
      >
        {/* Header */}
        <div style={{ padding: '12px 14px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={18} color="#0d9488" />
            <strong style={{ fontSize: 15, minWidth: 0, overflowWrap: 'anywhere' }}>{t('chatWith', { name: buyerName || t('buyer') })}</strong>
            <button
              type="button" onClick={closeChat} aria-label={t('closeChat')}
              style={{ marginLeft: 'auto', border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', display: 'inline-flex' }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Order / product context */}
          {contextTitle && (
            <div style={{
              marginTop: 10, padding: '8px 10px', background: '#fff',
              border: '1px solid #e2e8f0', borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              {productCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={productCover} alt={contextTitle}
                  style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, flexShrink: 0, border: '1px solid #e2e8f0' }} />
              ) : (
                <div style={{
                  width: 40, height: 40, borderRadius: 6, background: '#f1f5f9',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <PackageIcon size={18} color="#94a3b8" />
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {t('aboutOrder')}
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {contextTitle}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Messages */}
        <div ref={scrollRef} style={{
          flex: 1, overflowY: 'auto', padding: 14,
          display: 'flex', flexDirection: 'column', gap: 8,
          background: '#fafafa',
        }}>
          {loading ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: 20 }}>{t('loading')}</div>
          ) : messages.length === 0 ? (
            <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: 13, padding: 30 }}>
              {t('emptySeller')}
            </div>
          ) : (
            messages.map((m) => {
              const mine = m.senderRole === 'SELLER';
              const atts = Array.isArray(m.attachments) ? m.attachments : [];
              const isReply = 'replyTo' in m;
              const isOptimistic = String(m.id || '').startsWith('tmp-');
              const preview = (m.body || '').trim() || (atts.length ? (atts[0].type === 'image' ? `🖼 ${t('photo')}` : atts[0].type === 'video' ? `🎬 ${t('video')}` : atts[0].type === 'order' ? `🧾 ${atts[0].snapshot?.orderNumber || t('order')}` : `📦 ${atts[0].snapshot?.name || t('product')}`) : '');
              return (
                <div key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 5, alignItems: mine ? 'flex-end' : 'flex-start' }}>
                  {(m.body || isReply) && (
                    <div style={{
                      padding: '8px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                      background: mine ? '#0d9488' : '#fff', color: mine ? '#fff' : '#0f172a',
                      border: mine ? 'none' : '1px solid #e2e8f0', maxWidth: '100%',
                      borderBottomRightRadius: mine ? 3 : 12, borderBottomLeftRadius: mine ? 12 : 3,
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
                    <div key={idx}>
                      <ChatAttachmentBubble attachment={att} viewerRole="SELLER" mine={mine} />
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

        {error && <div style={{ padding: '8px 14px', fontSize: 12, color: '#b91c1c', background: '#fee2e2' }}>{error}</div>}

        {pendingAtt.length > 0 && (
          <div style={{ padding: '8px 12px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {pendingAtt.map((a, i) => (
              <span key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                padding: '3px 8px 3px 10px', background: '#fff',
                border: '1px solid #e2e8f0', borderRadius: 999, fontSize: 11,
              }}>
                {a.type === 'product' ? `📦 ${a.snapshot?.name?.slice(0, 22) || t('product')}`
                  : a.type === 'order' ? `🧾 ${a.snapshot?.orderNumber || t('order')}`
                  : a.type === 'image' ? `🖼 ${a.filename?.slice(0, 18) || t('photo')}`
                  : `🎬 ${a.filename?.slice(0, 18) || t('video')}`}
                <button type="button" onClick={() => setPendingAtt((p) => p.filter((_, j) => j !== i))}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#dc2626', display: 'inline-flex', padding: 0 }}
                  aria-label={t('removeAttachment')}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        {replyingTo && (
          <div style={{ padding: '8px 12px 0', background: '#fff' }}>
            <ChatQuotedMessage reply={replyingTo} viewerRole="SELLER" onCancel={() => setReplyingTo(null)} />
          </div>
        )}

        <form onSubmit={send} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid #e2e8f0', background: '#fff', alignItems: 'center' }}>
          <button type="button" onClick={() => setPickerOpen(true)} disabled={sending || !convoId} aria-label={t('attach')}
            style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 8, padding: '7px 9px', cursor: 'pointer', display: 'inline-flex', color: '#64748b', flexShrink: 0 }}>
            <Paperclip size={15} />
          </button>
          <input
            ref={inputRef}
            className="form-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('writeMessage')}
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
          viewerRole="SELLER"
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
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          padding: '9px 14px', borderRadius: 9, cursor: 'pointer', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap',
          border: '1.5px solid #0d9488', background: '#f0fdfa', color: '#0f766e',
          ...triggerStyle,
        }}
      >
        <MessageCircle size={15} /> {triggerLabel || t('contactBuyer')}
      </button>
      {modal && typeof document !== 'undefined' ? createPortal(modal, document.body) : null}
    </>
  );
}
