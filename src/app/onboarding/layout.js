'use client';

/**
 * Walled-garden onboarding shell. Deliberately bare — NO DashboardLayout, so no
 * sidebar / topbar / wallet / marketplace chrome is reachable until the user has
 * verified their email AND completed their profile. Provides AuthProvider only
 * (so the pages can read the current user) and NOT AuthGuard's profile wall,
 * which would otherwise redirect-loop this very route. Toast + i18n come from the
 * root layout.
 */
import { AuthProvider } from '../components/AuthProvider';

export default function OnboardingLayout({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
}
