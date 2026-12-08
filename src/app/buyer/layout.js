import PortalMessages from '../components/PortalMessages';
import PortalClient from './PortalClient';

export default function Layout({ children }) {
  return <PortalMessages><PortalClient>{children}</PortalClient></PortalMessages>;
}
