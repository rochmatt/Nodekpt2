import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { sellerRouteMessages } from '../../../../lib/clientNamespaces';

/**
 * The root layout leaves the `vfIpv4` namespace out of every page's payload; re-provide it
 * for this page only. A nested provider REPLACES the parent's messages, so pass the whole
 * set — minus the admin-only namespaces (white-label).
 */
export default async function VirtFusionIpv4Layout({ children }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return <NextIntlClientProvider locale={locale} messages={sellerRouteMessages(messages, 'vfIpv4')}>{children}</NextIntlClientProvider>;
}
