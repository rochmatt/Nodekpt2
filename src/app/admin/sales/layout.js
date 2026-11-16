import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';

/**
 * The root layout ships messages WITHOUT admin-only namespaces (they would land in every public
 * page's payload, and `sales` names the upstream supplier). Re-provide the full set for this page.
 * A nested provider replaces — not merges — the parent's messages, so pass all of them.
 */
export default async function AdminSalesLayout({ children }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return <NextIntlClientProvider locale={locale} messages={messages}>{children}</NextIntlClientProvider>;
}
