'use client';

import { useTranslations } from 'next-intl';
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

export default function BuyerProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const t = useTranslations('buyerProfile');

  if (loading) return <PageSkeleton />;
  if (!user) return null;

  const personal = (
    <>
      <div className={styles.card} style={{ marginBottom: '1.5rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('photoTitle')}</h3>
        <ImageUploader
          currentUrl={user.avatarUrl}
          uploadUrl="/api/auth/avatar"
          deleteUrl="/api/auth/avatar"
          shape="circle"
          size={88}
          label="Profile Photo"
          badge="Recommended: 400×400 px"
          helpText="Square image. JPG/PNG/WEBP, max 2 MB."
          onUploaded={() => refreshUser?.()}
          onRemoved={() => refreshUser?.()}
        />
      </div>
      <AccountSettingsCard />
      <TaxIdentitySection kind="buyer" />
    </>
  );

  return (
    <ProfileHero
      role="buyer"
      user={user}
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
