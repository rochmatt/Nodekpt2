'use client';

/**
 * Reference-styled profile header — shared by the buyer & seller profile pages.
 * Renders a cover + avatar hero, verification/role badges, a computed profile-
 * completion bar, and Account Summary / Verification / Referral / Quick Actions
 * cards. All data is real (from the auth `user` object + the referral API); the
 * actual EDIT surfaces stay in the existing sections rendered below this.
 */
import { Suspense, useState, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  ShieldCheck, ShieldAlert, MapPin, Mail, Phone, Globe, Clock, BadgeCheck,
  Gift, Copy, Check, UserCog, Lock, FileText, DatabaseZap, Store, User,
  Bell, Monitor, History,
} from 'lucide-react';
import Link from 'next/link';
import { api } from '../lib/api';
import styles from './dashboard.module.css';
import { PageSkeleton } from './Skeleton';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
const initials = (name, email) => {
  const s = (name || email || '?').trim();
  const parts = s.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || s[0]?.toUpperCase() || '?';
};

export default function ProfileHero(props) {
  return <Suspense fallback={<PageSkeleton />}><ProfileHeroContent {...props} /></Suspense>;
}

function ProfileHeroContent({ role, user, sections = {}, banner = null }) {
  const t = useTranslations('profileHero');
  const [refCode, setRefCode] = useState(null);
  const [copied, setCopied] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = ['personal', 'security', 'notifications', 'devices', 'activity'].includes(requestedTab) ? requestedTab : 'overview';
  function setTab(nextTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextTab === 'overview') params.delete('tab');
    else params.set('tab', nextTab);
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ''}`, { scroll: false });
  }

  useEffect(() => {
    // Referrals are a buyer/seller perk — admins have none, so skip the call
    // (it would 403 on the buyer-scoped endpoint) and hide the card below.
    if (role === 'admin') return;
    api.get('/api/buyer/referrals').then((d) => setRefCode(d.code || null)).catch(() => {});
  }, [role]);

  if (!user) return null;

  const displayName = user.name || [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;
  const location = [user.city, user.province, user.country].filter(Boolean).join(', ');
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return null; } })();
  const hasTax = !!(user.npwpName || user.taxAddress);
  const roleLabel = role === 'seller' ? t('roleSeller') : role === 'admin' ? t('roleAdmin') : t('roleBuyer');
  const RoleIcon = role === 'seller' ? Store : User;

  // Profile completion — real fields.
  const checks = [
    { ok: !!(user.name || user.firstName), key: 'name' },
    { ok: !!user.isVerified, key: 'email' },
    { ok: !!user.phone, key: 'phone' },
    { ok: !!(user.city || user.country), key: 'address' },
    // Tax identity is a billing requirement for buyers/sellers — admins have
    // none, so it shouldn't count against their completion score.
    ...(role === 'admin' ? [] : [{ ok: hasTax, key: 'tax' }]),
    { ok: !!user.is2faEnabled, key: '2fa' },
    { ok: !!user.avatarUrl, key: 'avatar' },
  ];
  const done = checks.filter((c) => c.ok).length;
  const pct = Math.round((done / checks.length) * 100);

  const copyRef = () => {
    if (!refCode) return;
    try { navigator.clipboard?.writeText(refCode); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
  };

  const chip = (Icon, text, tone) => {
    const C = { good: { bg: 'rgba(255,255,255,0.16)', fg: '#eafff7', bd: 'rgba(255,255,255,0.28)' },
      warn: { bg: 'rgba(251,191,36,0.2)', fg: '#fde68a', bd: 'rgba(253,230,138,0.4)' } }[tone] || {};
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '4px 11px', borderRadius: 999, background: C.bg, color: C.fg, border: `1px solid ${C.bd}` }}>
        <Icon size={13} /> {text}
      </span>
    );
  };

  const VRow = ({ Icon, label, ok, okText, offText }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 0', borderTop: '1px solid var(--bg-secondary)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, fontSize: 13, color: 'var(--text-secondary)' }}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--bg-primary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: ok ? 'var(--accent-primary)' : '#94a3b8' }}><Icon size={15} /></span>
        {label}
      </span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: ok ? 'var(--tw-emerald-50)' : 'var(--tw-red-50)', color: ok ? 'var(--tw-emerald-800)' : 'var(--tw-red-800)' }}>
        {ok ? <Check size={12} /> : <ShieldAlert size={12} />} {ok ? okText : offText}
      </span>
    </div>
  );

  const SRow = ({ Icon, label, value, badge }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 0', borderTop: '1px solid var(--bg-secondary)' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: '#94a3b8', minWidth: 120, flexShrink: 0 }}><Icon size={14} /> {label}</span>
      {/* minWidth 0 + anywhere-wrap: a long email wraps inside the row instead of running off the card on phones. */}
      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', textAlign: 'right', display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 6, minWidth: 0, overflowWrap: 'anywhere' }}>
        {value || <span style={{ color: 'var(--text-placeholder)', fontWeight: 500 }}>{t('notSet')}</span>}
        {badge}
      </span>
    </div>
  );

  const verifiedPill = (
    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'var(--tw-emerald-50)', color: '#059669' }}>{t('verified')}</span>
  );

  return (
    <>
      {/* Always-visible slot ABOVE the tabs. An account-state warning put inside a tab is invisible:
          the page opens on `overview`, so a hold banner living in `personal` was never once seen by the
          seller it was written for. Anything the user must not miss belongs here, not in a section. */}
      {banner}

      {/* Header — stack vertically (pageHeader defaults to a spread flex row) */}
      <div className={styles.pageHeader} style={{ display: 'block' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 800, letterSpacing: '0.07em', textTransform: 'uppercase', padding: '4px 11px', borderRadius: 999, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)', marginBottom: 10 }}>
          <BadgeCheck size={12} /> {t('badge')}
        </span>
        <h1 className={styles.pageTitle} style={{ margin: '0 0 4px' }}>{t('title')}</h1>
        <p className={styles.pageSubtitle} style={{ maxWidth: 620, margin: 0 }}>{t('subtitle')}</p>
      </div>

      {/* Hero card — taller bright cover with a visible dot texture */}
      <div style={{ borderRadius: 16, overflow: 'hidden', marginBottom: 20, border: '1px solid var(--border-color)', background: 'var(--bg-card)', boxShadow: '0 8px 24px rgba(15,23,42,0.06)' }}>
        <div style={{
          height: 150,
          backgroundColor: 'var(--cover-mint-bg)',
          backgroundImage: 'radial-gradient(circle at 1px 1px, var(--cover-mint-dot) 1.4px, transparent 0), var(--cover-mint-grad)',
          backgroundSize: '16px 16px, 100% 100%',
        }} />
        <div style={{ padding: '0 clamp(16px, 2.4vw, 26px) clamp(16px, 2vw, 22px)' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginTop: -46 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16, minWidth: 0 }}>
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt={displayName} width={92} height={92} style={{ borderRadius: 22, border: '4px solid var(--bg-card)', objectFit: 'cover', boxShadow: '0 6px 16px rgba(13,148,136,0.22)', background: 'var(--bg-card)' }} />
              ) : (
                <span style={{ width: 92, height: 92, borderRadius: 22, border: '4px solid var(--bg-card)', background: 'linear-gradient(135deg, #14b8a6, #0f766e)', color: 'var(--text-inverse)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 800, boxShadow: '0 6px 16px rgba(13,148,136,0.22)' }}>
                  {initials(displayName, user.email)}
                </span>
              )}
              <div style={{ minWidth: 0, paddingBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 'clamp(19px, 2.4vw, 24px)', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  {displayName}
                  {user.isVerified && <BadgeCheck size={19} color="#0d9488" />}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Mail size={13} /> {user.email}</span>
                  {location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MapPin size={13} /> {location}</span>}
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'right', paddingBottom: 6 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#94a3b8' }}>{t('memberSince')}</div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)', marginTop: 2 }}>{fmtDate(user.createdAt)}</div>
            </div>
          </div>

          {/* Badge chips row (on the teal-adjacent area) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '4px 11px', borderRadius: 999, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)' }}>
              <RoleIcon size={13} /> {roleLabel}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '4px 11px', borderRadius: 999, background: user.isVerified ? 'var(--tw-emerald-50)' : 'var(--tw-red-50)', color: user.isVerified ? '#059669' : 'var(--tw-red-800)' }}>
              {user.isVerified ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />} {user.isVerified ? t('verified') : t('unverified')}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 700, padding: '4px 11px', borderRadius: 999, background: user.is2faEnabled ? 'var(--tw-indigo-50)' : 'var(--tw-slate-100)', color: user.is2faEnabled ? 'var(--tw-indigo-700)' : '#64748b' }}>
              <Lock size={13} /> {user.is2faEnabled ? t('twoFaOn') : t('twoFaOff')}
            </span>
          </div>

          {/* Completion bar */}
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted-strong)' }}>{t('completion')}</span>
              <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent-primary)' }}>{pct}%</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: 'linear-gradient(90deg, #14b8a6, #0f766e)', transition: 'width .3s' }} />
            </div>
            <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '6px 0 0' }}>{pct >= 100 ? t('completionHintFull') : t('completionHint')}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div id="profile-settings" style={{ scrollMarginTop: 80, display: 'flex', gap: 4, overflowX: 'auto', padding: 5, borderRadius: 12, background: 'var(--bg-secondary)', marginBottom: 18 }}>
        {[
          { id: 'overview', label: t('tabOverview'), Icon: User },
          { id: 'personal', label: t('tabPersonal'), Icon: UserCog },
          { id: 'security', label: t('tabSecurity'), Icon: Lock },
          { id: 'notifications', label: t('tabNotifications'), Icon: Bell },
          { id: 'devices', label: t('tabDevices'), Icon: Monitor },
          { id: 'activity', label: t('tabActivity'), Icon: History },
        ].map(({ id, label, Icon }) => {
          const sel = tab === id;
          return (
            <button key={id} type="button" onClick={() => setTab(id)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap', cursor: 'pointer',
                padding: '9px 15px', borderRadius: 9, border: 'none', fontSize: 13, fontWeight: sel ? 700 : 600,
                background: sel ? 'var(--bg-card)' : 'transparent', color: sel ? 'var(--tint-accent-fg)' : 'var(--text-tertiary)',
                boxShadow: sel ? '0 1px 4px rgba(15,23,42,0.08)' : 'none', transition: 'all .12s',
              }}>
              <Icon size={15} /> {label}
            </button>
          );
        })}
      </div>

      {/* Non-overview tabs render the page-supplied section */}
      {tab !== 'overview' && (
        <div style={{ marginBottom: 20 }}>
          {sections[tab] || <div className={styles.card}><p style={{ color: '#94a3b8', margin: 0 }}>—</p></div>}
        </div>
      )}

      {/* Overview info grid */}
      {tab === 'overview' && (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 20 }}>
        {/* Account Summary */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 4 }}>{t('summaryTitle')}</h3>
          <SRow Icon={User} label={t('fullName')} value={displayName} />
          <SRow Icon={Mail} label={t('emailLabel')} value={user.email} badge={user.isVerified ? verifiedPill : null} />
          <SRow Icon={Phone} label={t('phoneLabel')} value={user.phone} />
          <SRow Icon={Globe} label={t('countryLabel')} value={user.country} />
          <SRow Icon={Clock} label={t('tzLabel')} value={tz} />
        </div>

        {/* Verification Status */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 4 }}>{t('verifyTitle')}</h3>
          <VRow Icon={Mail} label={t('vEmail')} ok={!!user.isVerified} okText={t('stVerified')} offText={t('stMissing')} />
          <VRow Icon={Phone} label={t('vPhone')} ok={!!user.phone} okText={t('stProvided')} offText={t('stMissing')} />
          <VRow Icon={Lock} label={t('v2fa')} ok={!!user.is2faEnabled} okText={t('stEnabled')} offText={t('stOff')} />
          {role !== 'admin' && (
            <VRow Icon={FileText} label={t('vTax')} ok={hasTax} okText={t('stProvided')} offText={t('stMissing')} />
          )}
        </div>

        {/* Referral — buyer/seller only (admins have no referral program) */}
        {role !== 'admin' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}><Gift size={16} color="#0d9488" /> {t('referralTitle')}</h3>
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>{t('yourCode')}</div>
          <button type="button" onClick={copyRef} disabled={!refCode} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '11px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', cursor: refCode ? 'pointer' : 'default', marginBottom: 10 }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 800, letterSpacing: 1, color: 'var(--text-primary)' }}>{refCode || '—'}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: 'var(--accent-primary)', flexShrink: 0 }}>
              {copied ? <><Check size={14} /> {t('copied')}</> : <><Copy size={14} /> {t('copy')}</>}
            </span>
          </button>
          <p style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.5, margin: 0 }}>{t('referralEarn')}</p>
        </div>
        )}

        {/* Quick Actions */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 10 }}>{t('quickTitle')}</h3>
          <div style={{ display: 'grid', gap: 8 }}>
            {[
              { Icon: UserCog, label: t('qaEditInfo'), onClick: () => setTab('personal') },
              { Icon: Lock, label: t('qaSecurity'), onClick: () => setTab('security') },
              { Icon: Bell, label: t('tabNotifications'), onClick: () => setTab('notifications') },
            ].map(({ Icon, label, onClick }) => (
              <button key={label} type="button" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, border: '1px solid var(--bg-secondary)', background: 'var(--bg-card)', cursor: 'pointer', textAlign: 'left', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                <span style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={15} /></span>
                {label}
              </button>
            ))}
            {role !== 'admin' && (
              <Link href="/buyer/account" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 9, border: '1px solid var(--bg-secondary)', background: 'var(--bg-card)', textDecoration: 'none', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                <span style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><DatabaseZap size={15} /></span>
                {t('qaData')}
              </Link>
            )}
          </div>
        </div>
      </div>
      )}
    </>
  );
}
