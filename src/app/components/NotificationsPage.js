'use client';

/**
 * Full notifications page — shared by buyer/seller/admin via thin route
 * wrappers. List with unread/all filter + pagination + per-type email
 * preference toggles.
 */

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Bell, CheckCheck, Settings2, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { adminizeLink } from '../lib/notificationLink';
import { useAuth } from './AuthProvider';
import { useToast } from './Toast';
import styles from './dashboard.module.css';
import PushNotificationCard from './PushNotificationCard';
import { ListSkeleton } from './Skeleton';

const TYPE_ICON = {
  ORDER: '📦', PAYMENT: '💰', DISPUTE: '⚖️', PAYOUT: '💸',
  SUBSCRIPTION: '🔁', REFERRAL: '🎁', REVIEW: '⭐', MESSAGE: '💬',
  SECURITY: '🔐', SYSTEM: '📢', TICKET: '🎫',
};
const TYPE_LABEL = {
  ORDER: 'typeOrder', PAYMENT: 'typePayment', DISPUTE: 'typeDispute', PAYOUT: 'typePayout',
  SUBSCRIPTION: 'typeSubscription', REFERRAL: 'typeReferral', REVIEW: 'typeReview', MESSAGE: 'typeMessage',
  SECURITY: 'typeSecurity', SYSTEM: 'typeSystem', TICKET: 'typeTicket',
};

const PAGE = 20;

function timeAgo(date, t) {
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return t('justNow');
  const m = Math.floor(s / 60);
  if (m < 60) return t('minsAgo', { m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('hoursAgo', { h });
  return t('daysAgo', { d: Math.floor(h / 24) });
}

export default function NotificationsPage() {
  const t = useTranslations('notifications');
  const router = useRouter();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ limit: String(PAGE), offset: String(page * PAGE) });
      if (unreadOnly) qs.set('unreadOnly', 'true');
      const d = await api.get(`/api/notifications?${qs}`);
      setItems(d.items || []);
      setTotal(d.total || 0);
      setUnread(d.unread || 0);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    } finally { setLoading(false); }
  }, [page, unreadOnly, addToast, t]);

  useEffect(() => { load(); }, [load]);

  async function clickItem(n) {
    if (!n.isRead) {
      api.post(`/api/notifications/${n.id}/read`, {}).catch(() => {});
      setItems((prev) => prev.map((x) => x.id === n.id ? { ...x, isRead: true } : x));
      setUnread((u) => Math.max(0, u - 1));
    }
    if (n.link) router.push(adminizeLink(n.link, user?.role));
  }

  async function markAll() {
    try {
      await api.post('/api/notifications/read-all', {});
      addToast(t('allMarkedRead'), 'success');
      load();
    } catch (e) { addToast(e.message || t('genericError'), 'error'); }
  }

  async function openPrefs() {
    setShowPrefs(true);
    if (!prefs) {
      try {
        const d = await api.get('/api/notifications/prefs');
        setPrefs(d.prefs);
      } catch (e) { addToast(e.message || t('loadPrefsError'), 'error'); }
    }
  }

  async function togglePref(type, channel) {
    const next = { ...prefs, [type]: { ...prefs[type], [channel]: !prefs[type][channel] } };
    setPrefs(next);
    try {
      await api.put('/api/notifications/prefs', { prefs: next });
    } catch (e) {
      addToast(e.message || t('savePrefError'), 'error');
      setPrefs(prefs); // revert
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>
          <Bell size={20} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('title')} {unread > 0 && <span style={{ fontSize: 14, color: 'var(--tw-red-600)' }}>{t('unreadCount', { n: unread })}</span>}
        </h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn btn-sm" onClick={() => { setUnreadOnly(false); setPage(0); }}
          style={{ background: !unreadOnly ? '#3b82f6' : 'var(--bg-secondary)', color: !unreadOnly ? 'var(--text-inverse)' : 'var(--text-secondary)' }}>
          {t('filterAll')}
        </button>
        <button className="btn btn-sm" onClick={() => { setUnreadOnly(true); setPage(0); }}
          style={{ background: unreadOnly ? '#3b82f6' : 'var(--bg-secondary)', color: unreadOnly ? 'var(--text-inverse)' : 'var(--text-secondary)' }}>
          {t('filterUnread')}
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {unread > 0 && (
            <button className="btn btn-sm" onClick={markAll}>
              <CheckCheck size={13} /> {t('markAll')}
            </button>
          )}
          <button className="btn btn-sm" onClick={openPrefs}>
            <Settings2 size={13} /> {t('prefs')}
          </button>
        </div>
      </div>

      {/* Preferences panel */}
      {showPrefs && (
        <div className={styles.card} style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('prefsTitle')}</h3>
            <button className="btn btn-sm" onClick={() => setShowPrefs(false)}>{t('close')}</button>
          </div>

          {/* Web Push subscription card — separate concern (browser-level
              permission), so it lives above the per-type toggles. */}
          <PushNotificationCard />

          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
            {t('prefsDesc')}
          </p>
          {!prefs ? <div className="spinner" /> : (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '24px 1fr 70px 70px', gap: 10, alignItems: 'center', padding: '4px 10px', fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                <span></span>
                <span>{t('colType')}</span>
                <span style={{ textAlign: 'center' }}>Email</span>
                <span style={{ textAlign: 'center' }}>Push</span>
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                {Object.keys(prefs).map((type) => (
                  <div key={type} style={{ display: 'grid', gridTemplateColumns: '24px 1fr 70px 70px', gap: 10, alignItems: 'center', padding: '8px 10px', background: 'var(--bg-primary)', borderRadius: 8 }}>
                    <span style={{ fontSize: 16 }}>{TYPE_ICON[type] || '🔔'}</span>
                    <span style={{ fontSize: 13 }}>{TYPE_LABEL[type] ? t(TYPE_LABEL[type]) : type}</span>
                    <label style={{ display: 'flex', justifyContent: 'center', cursor: 'pointer' }}>
                      <input type="checkbox" checked={prefs[type].email} onChange={() => togglePref(type, 'email')} />
                    </label>
                    <label style={{ display: 'flex', justifyContent: 'center', cursor: 'pointer' }}>
                      <input type="checkbox" checked={prefs[type].push} onChange={() => togglePref(type, 'push')} />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* List */}
      <div className={styles.card}>
        {loading ? <ListSkeleton rows={6} cols={2} /> : items.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
            <Bell size={40} color="#cbd5e1" style={{ marginBottom: 10 }} />
            <p>{unreadOnly ? t('noUnread') : t('noNotifs')}</p>
          </div>
        ) : (
          <div>
            {items.map((n) => (
              <button key={n.id} onClick={() => clickItem(n)}
                style={{
                  width: '100%', textAlign: 'left', border: 'none', cursor: n.link ? 'pointer' : 'default',
                  padding: '14px 12px', borderBottom: '1px solid var(--bg-secondary)',
                  background: n.isRead ? 'transparent' : 'var(--tw-blue-50)',
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                }}>
                <span style={{ fontSize: 20, flexShrink: 0 }}>{TYPE_ICON[n.type] || '🔔'}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 14, fontWeight: n.isRead ? 500 : 700 }}>{n.title}</strong>
                    <span style={{ fontSize: 10, padding: '1px 6px', background: 'var(--bg-secondary)', borderRadius: 4, color: 'var(--text-muted)' }}>
                      {TYPE_LABEL[n.type] ? t(TYPE_LABEL[n.type]) : n.type}
                    </span>
                  </span>
                  {n.body && <span style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>{n.body}</span>}
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{timeAgo(n.createdAt, t)}</span>
                </span>
                {!n.isRead && <span style={{ width: 8, height: 8, borderRadius: 999, background: '#3b82f6', flexShrink: 0, marginTop: 6 }} />}
              </button>
            ))}
          </div>
        )}

        {pages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, padding: 14 }}>
            <button className="btn btn-sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={13} /> {t('prev')}
            </button>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{t('pageOf', { page: page + 1, total: pages })}</span>
            <button className="btn btn-sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
              {t('next')} <ChevronRight size={13} />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
