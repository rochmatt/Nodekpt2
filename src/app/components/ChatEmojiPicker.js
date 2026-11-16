'use client';

/**
 * ChatEmojiPicker — a small popover with a curated set of common emojis for the
 * messenger composer. Self-contained (no external lib): just a categorized grid
 * of Unicode characters. Picks call `onPick(emoji)` so the parent can splice
 * them into its input value; the picker STAYS open so the user can chain a few.
 *
 * Layout: absolutely positioned just above the chat composer's emoji button.
 * Closes on outside-click + ESC. ARIA-labelled buttons for screen readers.
 */
import { useEffect, useRef, useState } from 'react';
import { Smile, X } from 'lucide-react';

// Curated set — kept small so the picker is fast + thumb-reachable. Common
// reactions buyers and sellers actually send: smiles, thanks, confirmations.
const GROUPS = [
  { name: 'Wajah',  emojis: ['😀','😄','😅','😂','🤣','😊','😇','🙂','😉','😍','🥰','😘','😋','😎','🤩','🥳','🤔','😐','😴','😪','🥱','🤤','😮','😳','😢','😭','😡','🥺','🤗','🤭','🤫','🤥','😬','😶','🙃'] },
  { name: 'Tangan', emojis: ['👍','👎','👌','🙏','👏','🙌','🤝','✌️','🤞','🤟','🤘','🫰','👈','👉','👆','👇','✋','🤚','💪','🫶','✍️','🫡'] },
  { name: 'Hati & simbol', emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','❣️','💯','🔥','✨','⭐','🎉','🎊','🎁','✅','❌','⚠️','💡','💬','📌','🚀','💰','🛒'] },
];

export default function ChatEmojiPicker({ open, onClose, onPick }) {
  const ref = useRef(null);
  const [tab, setTab] = useState(0);

  // Close on outside-click + ESC. Each handler is detached when the picker
  // closes so an idle parent doesn't pay for global listeners.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose?.(); };
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div ref={ref} role="dialog" aria-label="Emoji picker"
      style={{
        position: 'absolute', bottom: 'calc(100% + 6px)', left: 0,
        zIndex: 100, width: 320, maxWidth: 'calc(100vw - 24px)',
        background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 12,
        boxShadow: '0 10px 30px rgba(15,23,42,0.15)', overflow: 'hidden',
      }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', borderBottom: '1px solid var(--bg-secondary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: 'var(--text-muted-strong)' }}>
          <Smile size={14} color="#0d9488" /> Emoji
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup"
          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', padding: 2, display: 'inline-flex' }}>
          <X size={14} />
        </button>
      </div>
      {/* Group tabs */}
      <div style={{ display: 'flex', gap: 4, padding: '6px 8px', borderBottom: '1px solid var(--bg-secondary)', overflowX: 'auto' }}>
        {GROUPS.map((g, i) => (
          <button key={g.name} type="button" onClick={() => setTab(i)}
            style={{
              border: 'none', cursor: 'pointer', padding: '4px 10px', borderRadius: 999,
              fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap',
              background: tab === i ? 'var(--accent-primary)' : 'var(--bg-secondary)',
              color: tab === i ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
            }}>{g.name}</button>
        ))}
      </div>
      {/* Emoji grid */}
      <div style={{
        padding: 8, display: 'grid',
        gridTemplateColumns: 'repeat(8, 1fr)', gap: 2,
        maxHeight: 220, overflowY: 'auto',
      }}>
        {GROUPS[tab].emojis.map((em) => (
          <button key={em} type="button" onClick={() => onPick?.(em)} aria-label={em}
            style={{
              border: 'none', background: 'transparent', cursor: 'pointer',
              padding: 4, borderRadius: 6, fontSize: 20, lineHeight: 1,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-secondary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}>
            {em}
          </button>
        ))}
      </div>
    </div>
  );
}
