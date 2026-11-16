'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { applyTheme } from '../lib/theme';

/**
 * Keeps data-theme in sync across client-side navigations. The inline pre-paint
 * script in layout.js handles the very first render (no flash); this re-applies
 * on every route change — critically, it clears dark when navigating from a
 * dark-ready route to a light-only one (e.g. into /seller). Renders nothing.
 */
export default function ThemeManager() {
  const pathname = usePathname();
  useEffect(() => { applyTheme(pathname); }, [pathname]);
  return null;
}
