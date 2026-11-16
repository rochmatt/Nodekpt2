'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import HoldCasePanel from '../../components/HoldCasePanel';
import { api } from '../../lib/api';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../components/AuthProvider';
import ProfileHero from '../../components/ProfileHero';
import TwoFactorSection from '../../components/TwoFactorSection';
import TaxIdentitySection from '../../components/TaxIdentitySection';
import AccountSettingsCard from '../../components/AccountSettingsCard';
import ImageUploader from '../../components/ImageUploader';
import SessionsPanel from '../../components/SessionsPanel';
import ActivityPanel from '../../components/ActivityPanel';
import PushNotificationCard from '../../components/PushNotificationCard';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

/**
 * Hold banner + the seller's answer box.
 *
 * The hold email links here, so this page has to actually show the hold — otherwise the seller is told
 * their account is frozen and lands on a page that says nothing about it. It also has to give them a
 * way to reply: a hold with a checklist and no response channel is a one-way message, and the admin
 * has nothing to read before releasing.
 */
export default function SellerProfilePage() {
  const t = useTranslations('sellerProfile');
  const tc = useTranslations('common');
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ storeName: '', description: '' });
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/api/seller/profile')
      .then((data) => {
        setProfile(data.profile);
        setForm({ storeName: data.profile?.storeName || '', description: data.profile?.description || '' });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const data = await api.put('/api/seller/profile', form);
      setProfile({ ...profile, ...data.profile });
      addToast(t('saveSuccess'), 'success');
    } catch (err) {
      addToast(err.message || t('saveError'), 'error');
    } finally { setSaving(false); }
  }

  if (loading) return <PageSkeleton />;

  const reloadProfile = () => api.get('/api/seller/profile').then((d) => setProfile(d.profile)).catch(() => {});

  const personal = (
    <>
      <AccountSettingsCard />

      {/* Store branding — logo + cover banner (public-facing storefront). */}
      <div className={styles.card} style={{ marginBottom: '1.5rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('branding')}</h3>
        <div style={{ display: 'grid', gap: '1.5rem' }}>
          <ImageUploader
            currentUrl={profile?.logoUrl}
            uploadUrl="/api/seller/store/logo"
            deleteUrl="/api/seller/store/logo"
            shape="rounded"
            size={96}
            label={t('logoLabel')}
            badge={t('logoBadge')}
            helpText={t('logoHelp')}
            onUploaded={(url) => setProfile((p) => ({ ...p, logoUrl: url }))}
            onRemoved={() => setProfile((p) => ({ ...p, logoUrl: null }))}
          />
          <ImageUploader
            currentUrl={profile?.coverImageUrl}
            uploadUrl="/api/seller/store/cover"
            deleteUrl="/api/seller/store/cover"
            shape="banner"
            label={t('coverLabel')}
            badge={t('coverBadge')}
            accept="image/png,image/jpeg,image/webp,image/gif"
            helpText={t('coverHelp')}
            onUploaded={(url) => setProfile((p) => ({ ...p, coverImageUrl: url }))}
            onRemoved={() => setProfile((p) => ({ ...p, coverImageUrl: null }))}
          />
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: '1.5rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('editTitle')}</h3>
        <form onSubmit={handleSave}>
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" htmlFor="store-name">{t('storeName')}</label>
            <input id="store-name" className="form-input" value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} required minLength={3} maxLength={100} />
          </div>
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label className="form-label" htmlFor="store-desc">{t('description')}</label>
            <textarea id="store-desc" className="form-input" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} style={{ resize: 'vertical' }} />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? tc('saving') : tc('save')}
          </button>
        </form>
      </div>

      <TaxIdentitySection kind="seller" />
    </>
  );

  return (
    <ProfileHero
      role="seller"
      user={user}
      banner={<HoldCasePanel source={{ kind: 'mine' }} onChanged={reloadProfile} />}
      sections={{
        personal,
        security: <TwoFactorSection />,
        notifications: <PushNotificationCard />,
        devices: <SessionsPanel />,
        activity: <ActivityPanel />,
      }}
    />
  );
}
