'use client';

/**
 * Admin profile — same rich toolkit as the buyer/seller profile (ProfileHero
 * hero + completion bar + overview cards + tabbed edit surfaces), reusing the
 * shared account components. Admin-specific: no Tax identity (not a billing
 * entity) and no Referral card / data-export link (hidden by ProfileHero for
 * role="admin"). All surfaces here hit auth-level /api/auth/* endpoints, so
 * they work for a super admin exactly as for a buyer/seller.
 */
import { useTranslations } from 'next-intl';
import { useAuth } from '../../components/AuthProvider';
import ProfileHero from '../../components/ProfileHero';
import TwoFactorSection from '../../components/TwoFactorSection';
import AccountSettingsCard from '../../components/AccountSettingsCard';
import ImageUploader from '../../components/ImageUploader';
import SessionsPanel from '../../components/SessionsPanel';
import ActivityPanel from '../../components/ActivityPanel';
import PushNotificationCard from '../../components/PushNotificationCard';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

export default function AdminProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const t = useTranslations('profileHero');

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
      {/* Name / phone / address / email change / password change — all in one
          self-contained card hitting /api/auth/* (no admin-only wiring). */}
      <AccountSettingsCard />
    </>
  );

  return (
    <ProfileHero
      role="admin"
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
