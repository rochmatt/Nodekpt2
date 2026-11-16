'use client';

/**
 * ChatQuotedMessage — the "reply to" quote block, shared by every chat surface
 * (AskSeller modal, buyer/seller messages pages).
 *
 * Two contexts, same look (left accent bar + sender label + one-line preview):
 *   - Inside a bubble: the quote shown above a reply's body. `insideMine`
 *     tints it for the sender's teal bubble.
 *   - Above the composer: the "replying to X" preview with an X to cancel
 *     (pass `onCancel`).
 *
 * `reply` shape: { senderRole: 'BUYER'|'SELLER', text } — or null when the
 * quoted message was since deleted (renders "Pesan dihapus").
 */
import { X, CornerUpLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';

export default function ChatQuotedMessage({ reply, viewerRole, insideMine = false, onCancel, onClick }) {
  const t = useTranslations('chat');
  const deleted = !reply;
  const fromMe = reply && reply.senderRole === viewerRole;
  const who = deleted ? '' : (fromMe ? t('you') : (reply.senderRole === 'SELLER' ? t('seller') : t('buyer')));
  const text = deleted ? t('deletedMsg') : (reply.text || '');

  // Colours: inside the sender's teal bubble use translucent white; elsewhere
  // (grey bubble / composer preview) use a soft teal-on-light.
  const bar = insideMine ? 'rgba(255,255,255,0.7)' : 'var(--accent-primary)';
  const bg = insideMine ? 'rgba(255,255,255,0.14)' : 'var(--tint-accent-bg)';
  const whoColor = insideMine ? 'rgba(255,255,255,0.95)' : 'var(--tint-accent-fg)';
  const textColor = insideMine ? 'rgba(255,255,255,0.8)' : 'var(--tw-slate-600)';

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'stretch', gap: 8,
        background: bg, borderRadius: 8, padding: '5px 9px',
        borderLeft: `3px solid ${bar}`, maxWidth: '100%',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: whoColor, display: 'flex', alignItems: 'center', gap: 4 }}>
          <CornerUpLeft size={11} /> {deleted ? t('reply') : who}
        </div>
        <div style={{
          fontSize: 12, color: textColor, marginTop: 1, fontStyle: deleted ? 'italic' : 'normal',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>{text}</div>
      </div>
      {onCancel && (
        <button type="button" onClick={onCancel} aria-label={t('cancelReply')}
          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', display: 'inline-flex', alignItems: 'center', padding: 0, flexShrink: 0 }}>
          <X size={15} />
        </button>
      )}
    </div>
  );
}
