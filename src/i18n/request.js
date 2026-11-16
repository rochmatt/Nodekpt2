import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

export const SUPPORTED_LOCALES = ['en', 'id'];
export const DEFAULT_LOCALE = 'en';
export const COOKIE_NAME = 'NEXT_LOCALE';

export default getRequestConfig(async () => {
  // Cookie-based: locale lives in NEXT_LOCALE; default is English.
  // No URL routing change, no middleware needed — switching writes a cookie
  // and triggers a full re-render via router.refresh().
  let locale = DEFAULT_LOCALE;
  try {
    const c = await cookies();
    const v = c.get(COOKIE_NAME)?.value;
    if (v && SUPPORTED_LOCALES.includes(v)) locale = v;
  } catch {
    // cookies() can throw outside a request context (e.g. during static
    // pre-render at build time). Fall back to default.
  }

  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages };
});
