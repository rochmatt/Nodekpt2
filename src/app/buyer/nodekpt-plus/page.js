'use client';

/**
 * NodeKPT+ subscription landing for users. Three states:
 *   - Feature globally disabled → friendly "coming soon" stub.
 *   - Not a member → marketing hero + plan cards + CTA.
 *   - Active member → status card + auto-renew toggle + expiry info.
 *
 * Wallet-charged on purchase; server enforces verifiedEmail.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Sparkles, Check, ArrowRight, Crown, Zap, Tag, ShieldCheck, AlertCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';

function rupiah(n) {
  return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
}
function dateID(d) {
  return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function NodeKptPlusPage() {
  const t = useTranslations('buyerNodekptPlus');
  const [data, setData] = useState(null);
  const [pickedPlan, setPickedPlan] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();

  async function reload() {
    try {
      const d = await api.get('/api/user/nodekpt-plus');
      setData(d);
      if (d.plans?.length && !pickedPlan) setPickedPlan(d.plans[0].plan);
    } catch (e) {
      addToast(e.message || t('loadError'), 'error');
    }
  }

  useEffect(() => { reload(); }, []);

  async function submit() {
    if (!pickedPlan) return;
    setSubmitting(true);
    try {
      await api.post('/api/user/nodekpt-plus', { plan: pickedPlan });
      addToast(t('activated'), 'success');
      reload();
    } catch (e) {
      addToast(e.message || t('activateError'), 'error');
    } finally { setSubmitting(false); }
  }

  async function toggleAutoRenew() {
    try {
      const next = !data.autoRenew;
      await api.post('/api/user/nodekpt-plus/auto-renew', { on: next });
      setData((d) => ({ ...d, autoRenew: next }));
      addToast(next ? t('autoRenewOn') : t('autoRenewOff'), 'success');
    } catch (e) {
      addToast(e.message || t('updateError'), 'error');
    }
  }

  if (!data) {
    return <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner" /></div>;
  }

  if (!data.enabled) {
    return (
      <div className="flush-x-sm" style={{ maxWidth: 600, margin: '60px auto', padding: '0 20px', textAlign: 'center' }}>
        <Crown size={48} color="#cbd5e1" style={{ marginBottom: 12 }} />
        <h1 style={{ margin: 0, fontSize: 22 }}>{t('unavailableTitle')}</h1>
        <p style={{ color: 'var(--text-tertiary)', marginTop: 8 }}>
          {t('unavailableDesc')}
        </p>
        <Link href="/buyer" style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontWeight: 600 }}>
          {t('backDashboard')}
        </Link>
      </div>
    );
  }

  // Member view
  if (data.member) {
    return (
      <div className="flush-x-sm" style={{ maxWidth: 720, margin: '0 auto', padding: '24px 20px' }}>
        <MemberCard
          currentUntil={data.currentUntil}
          autoRenew={data.autoRenew}
          onToggleAutoRenew={toggleAutoRenew}
          tagline={data.tagline}
          feeDiscount={data.feeDiscountPercent}
        />
        <ExtendCard
          plans={data.plans}
          pickedPlan={pickedPlan}
          setPickedPlan={setPickedPlan}
          wallet={data.walletBalance}
          submitting={submitting}
          onSubmit={submit}
        />
        <BenefitsGrid feeDiscount={data.feeDiscountPercent} />
      </div>
    );
  }

  // Non-member view
  return (
    <div className="flush-x-sm" style={{ maxWidth: 820, margin: '0 auto', padding: '24px 20px' }}>
      <HeroHeader tagline={data.tagline} feeDiscount={data.feeDiscountPercent} />
      <PlanPicker
        plans={data.plans}
        pickedPlan={pickedPlan}
        setPickedPlan={setPickedPlan}
        wallet={data.walletBalance}
        submitting={submitting}
        onSubmit={submit}
      />
      <BenefitsGrid feeDiscount={data.feeDiscountPercent} />
    </div>
  );
}

/* ---------- Pieces ---------- */

function HeroHeader({ tagline, feeDiscount }) {
  const t = useTranslations('buyerNodekptPlus');
  return (
    <div style={{
      background: 'linear-gradient(135deg, #0f172a 0%, #134e4a 100%)',
      color: 'var(--text-inverse)', padding: 'clamp(24px, 6vw, 36px) clamp(20px, 5vw, 28px)', borderRadius: 18,
      position: 'relative', overflow: 'hidden', marginBottom: 24,
    }}>
      <div style={{
        position: 'absolute', top: -40, right: -40,
        width: 200, height: 200, borderRadius: '50%',
        background: 'rgba(13,148,136,0.25)', filter: 'blur(40px)',
      }} />
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(13,148,136,0.2)', color: '#5eead4', padding: '4px 12px', borderRadius: 999, fontSize: 11, fontWeight: 700, letterSpacing: 0.5 }}>
        <Crown size={12} /> NODEKPT+
      </div>
      {/* Explicit colour: the global h1 rule (var(--text-primary)) beat the inherited
          white and left a dark title on this always-dark hero. */}
      <h1 style={{ margin: '14px 0 6px', fontSize: 'clamp(24px, 6.5vw, 30px)', fontWeight: 800, letterSpacing: '-0.02em', color: '#f8fafc' }}>
        {t('heroTitle')}
      </h1>
      <p style={{ margin: 0, fontSize: 14, color: '#cbd5e1', maxWidth: 540, lineHeight: 1.55 }}>
        {tagline}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 18 }}>
        <Pill icon={<Tag size={13} />} label={t('pillDiscount', { pct: feeDiscount })} />
        <Pill icon={<Crown size={13} />} label={t('pillBadge')} />
        <Pill icon={<Zap size={13} />} label={t('pillSupport')} />
      </div>
    </div>
  );
}

function Pill({ icon, label }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)',
      color: 'var(--text-inverse)', padding: '6px 14px', borderRadius: 999,
      fontSize: 12, fontWeight: 600,
      border: '1px solid rgba(255,255,255,0.15)',
    }}>{icon} {label}</span>
  );
}

function MemberCard({ currentUntil, autoRenew, onToggleAutoRenew, tagline, feeDiscount }) {
  const t = useTranslations('buyerNodekptPlus');
  return (
    <div style={{
      background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)',
      color: '#451a03', padding: 24, borderRadius: 16, marginBottom: 20,
      boxShadow: '0 10px 30px rgba(245,158,11,0.25)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: '#451a03', color: '#fbbf24',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Crown size={22} />
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, opacity: 0.7 }}>STATUS</div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#451a03' }}>{t('memberStatus')}</h2>
        </div>
      </div>
      <div style={{ fontSize: 13, marginBottom: 16, opacity: 0.85 }}>
        {t.rich('memberActive', { until: dateID(currentUntil), pct: feeDiscount, b: (c) => <strong>{c}</strong> })}
      </div>
      <label style={{
        display: 'inline-flex', alignItems: 'center', gap: 10,
        background: 'rgba(69,26,3,0.15)', padding: '8px 14px',
        borderRadius: 10, cursor: 'pointer', userSelect: 'none',
      }}>
        <span style={{
          position: 'relative', width: 38, height: 22,
          background: autoRenew ? '#451a03' : 'rgba(69,26,3,0.3)',
          borderRadius: 999, transition: 'background 180ms ease',
        }}>
          <span style={{
            position: 'absolute', top: 2, left: autoRenew ? 18 : 2,
            width: 18, height: 18, background: '#fff', // knob on the amber card in both themes
            borderRadius: '50%', transition: 'left 180ms ease',
          }} />
        </span>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{t('autoRenewLabel')}</span>
        <input type="checkbox" checked={autoRenew} onChange={onToggleAutoRenew} style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }} />
      </label>
    </div>
  );
}

function PlanPicker({ plans, pickedPlan, setPickedPlan, wallet, submitting, onSubmit }) {
  const t = useTranslations('buyerNodekptPlus');
  const tc = useTranslations('common');
  if (plans.length === 0) {
    return (
      <div style={{ background: 'var(--tw-amber-100)', border: '1px solid var(--tw-yellow-300)', borderRadius: 10, padding: 16, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--tw-yellow-800)', fontSize: 13 }}>
          <AlertCircle size={16} /> {t('noPlans')}
        </div>
      </div>
    );
  }
  const pickedTier = plans.find((p) => p.plan === pickedPlan);
  const insufficient = pickedTier && wallet < pickedTier.price;

  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 'clamp(16px, 5vw, 24px)', marginBottom: 24 }}>
      <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 700 }}>{t('pickDuration')}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginBottom: 16 }}>
        {plans.map((p) => {
          const active = p.plan === pickedPlan;
          const monthly = p.days > 30 ? p.price / (p.days / 30) : null;
          return (
            <button
              key={p.plan}
              onClick={() => setPickedPlan(p.plan)}
              style={{
                background: active ? 'rgba(13,148,136,0.08)' : 'var(--bg-card)',
                border: `2px solid ${active ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                borderRadius: 12, padding: '14px 10px',
                cursor: 'pointer', transition: 'all 150ms ease', textAlign: 'center',
                position: 'relative',
              }}
            >
              {p.plan === 'YEARLY' && (
                <div style={{
                  position: 'absolute', top: -10, left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#dc2626', color: 'var(--text-inverse)',
                  fontSize: 10, fontWeight: 700, letterSpacing: 0.5,
                  padding: '2px 10px', borderRadius: 999,
                }}>{t('recommend')}</div>
              )}
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 4 }}>
                {p.plan === 'YEARLY' ? t('yearly') : t('monthly')}
              </div>
              <div style={{ fontSize: 'clamp(16px, 4.8vw, 20px)', fontWeight: 800, color: active ? 'var(--tint-accent-fg)' : 'var(--text-primary)' }}>
                {rupiah(p.price)}
              </div>
              {monthly && (
                <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>
                  {t('perMonth', { price: rupiah(Math.round(monthly)) })}
                </div>
              )}
            </button>
          );
        })}
      </div>
      <div style={{
        background: 'var(--bg-primary)', borderRadius: 10, padding: 12,
        fontSize: 13, color: 'var(--text-muted-strong)', marginBottom: 14,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{t('yourWallet')}</span>
          <strong>{rupiah(wallet)}</strong>
        </div>
        {pickedTier && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            <span>{t('payNow')}</span>
            <strong style={{ color: 'var(--accent-primary)' }}>{rupiah(pickedTier.price)}</strong>
          </div>
        )}
        {insufficient && (
          <div style={{ marginTop: 6, fontSize: 11, color: 'var(--tw-red-700)' }}>
            {t('insufficient')}
          </div>
        )}
      </div>
      <button
        onClick={onSubmit}
        disabled={submitting || insufficient || !pickedTier}
        style={{
          width: '100%',
          background: insufficient || !pickedTier ? 'var(--border-color-hover)' : 'var(--accent-primary)',
          color: 'var(--text-inverse)', border: 'none', borderRadius: 10,
          padding: '12px 18px', fontSize: 14, fontWeight: 700,
          cursor: submitting ? 'default' : 'pointer',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}
      >
        <Sparkles size={16} />
        {submitting ? tc('processing') : t('activateNow')}
      </button>
    </div>
  );
}

function ExtendCard(props) {
  const t = useTranslations('buyerNodekptPlus');
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 20, marginBottom: 20 }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>
        {t('extendMembership')}
      </div>
      <PlanPicker {...props} />
    </div>
  );
}

function BenefitsGrid({ feeDiscount }) {
  const t = useTranslations('buyerNodekptPlus');
  const items = [
    { Icon: Tag, color: 'var(--tint-accent-fg-soft)', bg: 'var(--tint-accent-bg)', title: t('benefit1Title'), body: t('benefit1Body', { pct: feeDiscount }) },
    { Icon: Crown, color: '#f59e0b', bg: 'var(--tw-amber-100)', title: t('benefit2Title'), body: t('benefit2Body') },
    { Icon: Zap, color: '#6366f1', bg: 'var(--tw-indigo-50)', title: t('benefit3Title'), body: t('benefit3Body') },
    { Icon: ShieldCheck, color: '#16a34a', bg: 'var(--tw-green-50)', title: t('benefit4Title'), body: t('benefit4Body') },
  ];
  return (
    <div>
      <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>
        {t('benefitsTitle')}
      </h3>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: 12,
      }}>
        {items.map((it, i) => (
          <div key={i} style={{
            background: 'var(--bg-card)', border: '1px solid var(--border-color)',
            borderRadius: 12, padding: 16,
          }}>
            <div style={{
              width: 36, height: 36, borderRadius: 9,
              background: it.bg, color: it.color,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 10,
            }}>
              <it.Icon size={18} strokeWidth={2.2} />
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{it.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4, lineHeight: 1.5 }}>{it.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
