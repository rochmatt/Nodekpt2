'use client';

/**
 * AI reply draft for the store inbox — admin only (the platform owner's own store). The button asks
 * the support agent (POST /api/admin/ai/conversations/:id/draft) to read the chat, the buyer's
 * orders / services and the knowledge base and write a reply; the panel shows it for review.
 * Nothing is sent: "Use draft" only fills the reply box. Shared by ChatBell (compact) and
 * SellerInbox. A draft that still answers the latest message is reused (no new AI cost).
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Sparkles, Loader2, RotateCw, X, Check, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';

const IDLE = { status: 'idle', draft: null, error: null };

/** Draft state for one conversation: { status: idle|running|ready|error, draft, error }. */
export function useChatAiDraft(conversationId) {
  // State is tagged with its conversation, so switching threads shows a clean slate without an
  // effect that resets it.
  const [s, setS] = useState({ convId: null, ...IDLE });
  const [tick, setTick] = useState(0);
  const cur = s.convId === conversationId ? s : { convId: conversationId, ...IDLE };

  const request = useCallback(async (regenerate = false) => {
    if (!conversationId) return;
    setS({ convId: conversationId, status: 'running', draft: null, error: null });
    try {
      const r = await api.post(`/api/admin/ai/conversations/${conversationId}/draft${regenerate ? '' : '?reuse=1'}`, {});
      if (r?.draft) setS({ convId: conversationId, status: 'ready', draft: r.draft, error: null });
      // otherwise a run is in progress: the poll below picks up its result
    } catch (e) {
      setS({ convId: conversationId, status: 'error', draft: null, error: e?.message || null });
    }
  }, [conversationId]);

  const dismiss = useCallback(() => setS({ convId: conversationId, ...IDLE }), [conversationId]);

  useEffect(() => {
    if (cur.status !== 'running' || !conversationId) return undefined;
    let alive = true;
    const timer = setTimeout(() => {
      api.get(`/api/admin/ai/conversations/${conversationId}/draft`).then((r) => {
        if (!alive) return;
        if (r?.pending) { setTick((n) => n + 1); return; }
        if (r?.lastError) setS({ convId: conversationId, status: 'error', draft: null, error: r.lastError.message });
        else if (r?.draft) setS({ convId: conversationId, status: 'ready', draft: r.draft, error: null });
        else setS({ convId: conversationId, status: 'error', draft: null, error: null });
      }).catch(() => { if (alive) setTick((n) => n + 1); });
    }, 2500);
    return () => { alive = false; clearTimeout(timer); };
  }, [cur.status, conversationId, tick]);

  return { state: cur, request, dismiss };
}

/** The composer button. `compact` = icon only (ChatBell popup). */
export function ChatAiDraftButton({ state, onClick, compact = false, disabled = false }) {
  const t = useTranslations('chat');
  const running = state.status === 'running';
  const Icon = running ? Loader2 : Sparkles;
  if (compact) {
    return (
      <button type="button" onClick={onClick} disabled={disabled || running} aria-label={t('aiDraft')} title={t('aiHint')}
        style={{
          flexShrink: 0, width: 36, height: 36, borderRadius: 7,
          border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--accent-primary)',
          cursor: disabled || running ? 'default' : 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>
        <Icon size={15} className={running ? 'cadSpin' : undefined} />
      </button>
    );
  }
  return (
    <>
      <style>{'@keyframes cadSpin{to{transform:rotate(360deg)}}.cadSpin{animation:cadSpin 1s linear infinite}@media (prefers-reduced-motion:reduce){.cadSpin{animation:none}}@media (max-width:640px){.cadLabel{display:none}}'}</style>
      <button type="button" className="btn btn-secondary btn-sm" onClick={onClick} disabled={disabled || running} title={t('aiHint')} aria-label={t('aiDraft')}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0, color: 'var(--accent-primary)' }}>
        <Icon size={14} className={running ? 'cadSpin' : undefined} /> <span className="cadLabel">{running ? t('aiDrafting') : t('aiDraft')}</span>
      </button>
    </>
  );
}

/** Review panel shown above the composer while a draft is running / ready / failed. */
export function ChatAiDraftPanel({ state, onUse, onRegenerate, onDismiss, compact = false }) {
  const t = useTranslations('chat');
  if (state.status === 'idle') return null;
  const d = state.draft;
  const notes = d?.notes && d.notes.trim() !== '-' ? d.notes.trim() : '';
  const sources = Array.isArray(d?.sources) ? d.sources.filter((x) => x && x.title) : [];
  return (
    <div role="region" aria-label={t('aiDraft')} aria-live="polite"
      style={{
        margin: compact ? '0 10px 8px' : '0 12px 10px', padding: compact ? '9px 10px' : '11px 12px',
        border: '1px solid rgba(13, 148, 136, 0.28)', background: 'rgba(13, 148, 136, 0.06)', borderRadius: 12,
        display: 'grid', gap: 7, fontSize: compact ? 12.5 : 13,
      }}>
      <style>{'@keyframes cadSpin{to{transform:rotate(360deg)}}.cadSpin{animation:cadSpin 1s linear infinite}@media (prefers-reduced-motion:reduce){.cadSpin{animation:none}}'}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--accent-primary)', fontWeight: 700, fontSize: 12 }}>
        <Sparkles size={13} aria-hidden="true" />
        <span style={{ flex: 1, minWidth: 0 }}>{t('aiDraftTitle')}</span>
        <button type="button" onClick={onDismiss} aria-label={t('aiDismiss')}
          style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'inline-flex', padding: 2, borderRadius: 7 }}>
          <X size={14} />
        </button>
      </div>

      {state.status === 'running' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-secondary)' }}>
          <Loader2 size={14} className="cadSpin" aria-hidden="true" /> {t('aiDrafting')}
        </div>
      )}

      {state.status === 'error' && (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, color: 'var(--tw-red-700)', lineHeight: 1.45 }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <span style={{ overflowWrap: 'anywhere' }}>{t('aiFailed')}{state.error ? ` — ${state.error}` : ''}</span>
          </div>
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRegenerate} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RotateCw size={13} /> {t('aiRegenerate')}
            </button>
          </div>
        </>
      )}

      {state.status === 'ready' && d && (
        <>
          {!d.needsReply && <div style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>{t('aiNoReply')}</div>}
          {d.stale && <div style={{ color: 'var(--tw-amber-700)' }}>{t('aiStale')}</div>}
          <div style={{
            background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '8px 10px',
            color: 'var(--text-primary)', lineHeight: 1.5, maxHeight: compact ? 110 : 160, overflowY: 'auto', overflowWrap: 'anywhere',
          }}>
            {d.reply}
          </div>
          {notes && (
            <div style={{ color: 'var(--text-secondary)', lineHeight: 1.45, overflowWrap: 'anywhere' }}>
              <b>{t('aiNotes')}</b> {notes}
            </div>
          )}
          {!compact && sources.length > 0 && (
            <details>
              <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 12 }}>{t('aiSources')} ({sources.length})</summary>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 3, fontSize: 12 }}>
                {sources.map((x, i) => (
                  <li key={`${x.source || x.title}-${i}`}>
                    {x.source && /^https?:\/\//.test(x.source)
                      ? <a href={x.source} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)' }}>{x.title}</a>
                      : x.title}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onUse(d.reply)} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Check size={13} /> {t('aiUse')}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRegenerate} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RotateCw size={13} /> {t('aiRegenerate')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
