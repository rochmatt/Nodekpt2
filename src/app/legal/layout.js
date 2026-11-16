import SessionChrome from '../components/SessionChrome';
import { hasSessionCookie } from '../lib/sessionCookie';

export default async function LegalLayout({ children }) {
  return <SessionChrome hasSession={await hasSessionCookie()}>{children}</SessionChrome>;
}
