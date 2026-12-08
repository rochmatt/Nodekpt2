import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { portalClientMessages } from '../lib/clientNamespaces';

// A server boundary reloads portal messages even after navigation from a public page.
export default async function PortalMessages({ children }) {
  const messages = portalClientMessages(await getMessages());
  return <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>;
}
