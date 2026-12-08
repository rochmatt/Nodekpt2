'use client';

/**
 * Soft nudge banner shown at the top of buyer/seller dashboards when the
 * user's profile is incomplete (currently: missing phone number).
 *
 * The check uses /api/auth/profile/completion so the gate logic stays on
 * the backend — frontend just displays whatever it says. Dismissable via
 * sessionStorage so the user can ignore for the current session.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { api } from '../lib/api';
import { useAuth } from './AuthProvider';
import { useBannerTurn } from './BannerQueue';

const DISMISS_KEY = 'nodekpt:profileCompletionDismissed';

const LABEL_KEY = {
  name:  'fieldName',
  email: 'fieldEmail',
  phone: 'fieldPhone',
};

export default function ProfileCompletionBanner() {
  const { user } = useAuth();
  const t = useTranslations('shellBanners');
  const tc = useTranslations('common');
  const [state, setState] = useState(null); // { complete, missing[] } | null
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(typeof window !== 'undefined' && sessionStorage.getItem(DISMISS_KEY) === '1');
  }, []);

  useEffect(() => {
    if (!user) return;
    api.get('/api/auth/profile/completion')
      .then(setState)
      .catch(() => setState(null));
  }, [user]);

  const myTurn = useBannerTurn('profile', !!user && !!state && !state.complete && !dismissed);
  if (!myTurn) return null;

  const profileLink = user.role === 'SELLER' ? '/seller/profile' : '/buyer/profile';
  const missingLabels = state.missing.map((m) => (LABEL_KEY[m] ? t(LABEL_KEY[m]) : m)).join(', ');

  function close() {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  }

  return (
    <div data-shell-banner="profile" style={{
      background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-200)', borderRadius: 9,
      padding: '12px 16px', margin: '0 0 16px',
      display: 'flex', alignItems: 'center', gap: 12,
    }}>
      <AlertCircle size={18} color="#b45309" style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, fontSize: 13, color: 'var(--tw-amber-900)' }}>
        <strong>{t('profileTitle')}</strong>{' '}
        {t.rich('profileMissing', { fields: missingLabels, b: (c) => <strong>{c}</strong> })}{' '}
        <Link href={profileLink} style={{ color: 'var(--tw-amber-700)', textDecoration: 'underline', fontWeight: 600 }}>
          {t('profileCta')}
        </Link>
      </div>
      <button
        type="button"
        onClick={close}
        data-banner-close
        aria-label={tc('close')}
        style={{ border: 'none', background: 'transparent', color: 'var(--tw-amber-800)', cursor: 'pointer', display: 'inline-flex' }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
