import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { sellerRouteMessages } from '../../../lib/clientNamespaces';

/**
 * The root layout leaves the guide's long `vfGuide` namespace out of every page's payload;
 * re-provide it here. A nested provider REPLACES the parent's messages, so pass the whole
 * set — minus the admin-only namespaces, which name the upstream supplier and must never
 * reach a seller page (white-label).
 */
export default async function VirtFusionGuideLayout({ children }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return <NextIntlClientProvider locale={locale} messages={sellerRouteMessages(messages, 'vfGuide')}>{children}</NextIntlClientProvider>;
}
