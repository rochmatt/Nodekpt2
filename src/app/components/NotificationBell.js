'use client';

/**
 * Notification bell for the dashboard header.
 *   - Polls unread count every 60s (cheap endpoint).
 *   - On open, fetches the 10 latest. Clicking an item marks it read +
 *     navigates to its link.
 *   - "Tandai semua dibaca" + "Lihat semua" footer.
 *
 * Role-agnostic: the /api/notifications endpoints work for any authenticated
 * user, and the "Lihat semua" link routes to /{role}/notifications.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { api } from '../lib/api';
import { subscribeRealtime } from '../lib/realtime';
import { adminizeLink } from '../lib/notificationLink';
import { useAuth } from './AuthProvider';
import { useTranslations } from 'next-intl';

const TYPE_ICON = {
  ORDER: '📦', PAYMENT: '💰', DISPUTE: '⚖️', PAYOUT: '💸',
  SUBSCRIPTION: '🔁', REFERRAL: '🎁', REVIEW: '⭐',
  SECURITY: '🔐', SYSTEM: '📢',
};

function timeAgo(date, t) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('justNow');
  const m = Math.floor(s / 60);
  if (m < 60) return t('minsAgo', { m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('hoursAgo', { h });
  return t('daysAgo', { d: Math.floor(h / 24) });
}

export default function NotificationBell() {
  const t = useTranslations('notifications');
  const tc = useTranslations('common');
  const router = useRouter();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  // Hover-to-open works only with a real mouse — on touch screens the browser
  // synthesizes `mouseenter` from a tap, which would pop the panel open under
  // the finger. matchMedia must run client-side after mount (SSR has no window).
  const [hoverable, setHoverable] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHoverable(window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }, []);

  const rolePath = user?.role === 'ADMIN' ? '/admin' : user?.role === 'SELLER' ? '/seller' : '/buyer';

  // The platform owner receives seller/buyer notifications as ADMIN — see
  // lib/notificationLink.js for which deep links get an /admin twin.
  const itemsRef = useRef([]);
  useEffect(() => { itemsRef.current = items; }, [items]);

  const pollUnread = useCallback(async () => {
    try {
      const { count } = await api.get('/api/notifications/unread-count');
      setUnread(count);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user) return;
    pollUnread();
    const t = setInterval(pollUnread, 60_000);
    return () => clearInterval(t);
  }, [user, pollUnread]);

  // Realtime: a 'notification' nudge bumps the unread badge instantly (and
  // refreshes the open panel). Falls back to the 60s poll if the stream is down.
  const openRef = useRef(false);
  useEffect(() => { openRef.current = open; }, [open]);
  useEffect(() => {
    if (!user) return undefined;
    return subscribeRealtime('notification', async () => {
      pollUnread();
      if (openRef.current) {
        try {
          const d = await api.get('/api/notifications?limit=10');
          setItems(d.items || []);
          setUnread(d.unread || 0);
        } catch { /* ignore */ }
      }
    });
  }, [user, pollUnread]);

  // Close on outside click
  useEffect(() => {
    function onClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const doOpen = useCallback(async () => {
    setOpen(true);
    // Only the very first open shows the loader. Afterwards the current list
    // stays on screen while it refreshes — swapping it for the loader on every
    // open made the panel flicker ("kelap-kelip").
    if (itemsRef.current.length === 0) setLoading(true);
    try {
      const d = await api.get('/api/notifications?limit=10');
      setItems(d.items || []);
      setUnread(d.unread || 0);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  function toggleOpen() {
    if (open) setOpen(false);
    else doOpen();
  }

  function hoverOpen() {
    if (!hoverable) return;
    clearTimeout(closeTimer.current);
    // Already open (cursor re-entered, e.g. crossing the icon→panel gap):
    // just cancel the pending close — re-fetching here reloaded the list on
    // every re-entry, which made the panel flicker.
    if (open) return;
    // Small delay so the cursor merely passing OVER the icon doesn't open it.
    openTimer.current = setTimeout(doOpen, 120);
  }
  function hoverClose() {
    if (!hoverable) return;
    clearTimeout(openTimer.current);
    // Generous close delay so the cursor can travel from icon INTO the panel
    // without it vanishing mid-traverse.
    closeTimer.current = setTimeout(() => setOpen(false), 400);
  }

  async function clickItem(n) {
    if (!n.isRead) {
      api.post(`/api/notifications/${n.id}/read`, {}).catch(() => {});
      setItems((prev) => prev.map((x) => x.id === n.id ? { ...x, isRead: true } : x));
      setUnread((u) => Math.max(0, u - 1));
    }
    setOpen(false);
    if (n.link) router.push(adminizeLink(n.link, user?.role));
  }

  async function markAll() {
    try {
      await api.post('/api/notifications/read-all', {});
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      setUnread(0);
    } catch { /* ignore */ }
  }

  if (!user) return null;

  return (
    <div
      ref={ref}
      style={{ position: 'relative' }}
      onMouseEnter={hoverOpen}
      onMouseLeave={hoverClose}
    >
      <button onClick={toggleOpen} aria-label={t('title')} className="hdr-icon-btn">
        <Bell size={19} />
        {unread > 0 && (
          <span className="hdr-icon-badge">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>

      {open && (
        <>
        <style>{`
          .nbPanel {
            position: absolute; top: calc(100% + 8px); right: 0;
            width: 360px; max-width: 90vw;
            background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 14px;
            box-shadow: 0 12px 40px rgba(15,23,42,0.16); z-index: 200; overflow: hidden;
          }
          @media (max-width: 560px) {
            .nbPanel {
              position: fixed; top: 60px; left: 8px; right: 8px;
              width: auto; max-width: none;
            }
          }
          /* Lovable-style rows: teal unread dot + semibold title + 2-line
             muted body + uppercase timestamp. */
          .nbRow {
            width: 100%; text-align: left; border: none; cursor: pointer;
            padding: 12px 16px;
            background: var(--bg-card);
            display: flex; gap: 10px; align-items: flex-start;
            border-bottom: 1px solid var(--border-color);
            transition: background 0.15s ease;
          }
          .nbRow:hover { background: rgba(13,148,136,0.06); }
          .nbRow:last-child { border-bottom: 0; }
          .nbDot {
            margin-top: 6px;
            height: 8px; width: 8px; flex-shrink: 0;
            border-radius: 999px;
          }
          .nbDot.unread { background: var(--accent-primary, #0d9488); }
          .nbDot.read   { background: transparent; }
          .nbBody { flex: 1; min-width: 0; }
          .nbTitle {
            display: block;
            font-size: 14px;
            font-weight: 600;
            color: var(--text-primary);
            line-height: 1.35;
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          }
          .nbTitle.unread { font-weight: 700; }
          .nbText {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
            margin-top: 2px;
            font-size: 12px;
            line-height: 1.4;
            color: var(--text-secondary);
          }
          .nbTime {
            display: block;
            margin-top: 3px;
            font-size: 10px;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            color: var(--text-tertiary);
            font-weight: 500;
          }
          .nbHeadBtn {
            background: none; border: none; cursor: pointer;
            font-size: 12px; font-weight: 600;
            color: var(--tint-accent-fg, #0f766e);
            display: inline-flex; align-items: center; gap: 4px;
          }
          .nbHeadBtn:hover { text-decoration: underline; }
          .nbFoot {
            padding: 10px 16px;
            border-top: 1px solid var(--border-color);
            text-align: center;
          }
          .nbFootBtn {
            background: none; border: none; cursor: pointer;
            font-size: 13px; font-weight: 600;
            color: var(--tint-accent-fg, #0f766e);
          }
          .nbFootBtn:hover { text-decoration: underline; }
        `}</style>
        <div className="nbPanel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px 12px', borderBottom: '1px solid var(--border-color)' }}>
            <strong style={{ fontSize: 15, color: 'var(--text-primary)', letterSpacing: '-0.005em' }}>{t('title')}</strong>
            {unread > 0 && (
              <button onClick={markAll} className="nbHeadBtn">
                <CheckCheck size={13} /> {t('markAll')}
              </button>
            )}
          </div>

          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: 20, textAlign: 'center' }}><div className="spinner" /></div>
            ) : items.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
                <Bell size={28} color="#cbd5e1" style={{ marginBottom: 8 }} />
                <div>{t('noNotifs')}</div>
              </div>
            ) : (
              items.map((n) => (
                <button key={n.id} type="button" onClick={() => clickItem(n)} className="nbRow">
                  <span className={`nbDot ${n.isRead ? 'read' : 'unread'}`} aria-hidden="true" />
                  <span className="nbBody">
                    <span className={`nbTitle ${n.isRead ? 'read' : 'unread'}`}>{n.title}</span>
                    {n.body && <span className="nbText">{n.body}</span>}
                    <span className="nbTime">{timeAgo(n.createdAt, t)}</span>
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="nbFoot">
            <button onClick={() => { setOpen(false); router.push(`${rolePath}/notifications`); }} className="nbFootBtn">
              {tc('viewAll')}
            </button>
          </div>
        </div>
        </>
      )}
    </div>
  );
}
