import Homepage from '../page';
import DesignPreview from './preview';
import Marketplace from '../marketplace/page';
import ProxyMarketplace from '../marketplace/proxy/page';
import PublicShell from '../components/PublicShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Design preview', robots: { index: false, follow: false }, alternates: { canonical: '/design-preview' } };

export default async function PreviewPage({ searchParams }) {
  const params = await searchParams;
  return <DesignPreview>{params?.surface === 'proxy' ? <PublicShell><ProxyMarketplace /></PublicShell> : params?.surface === 'marketplace'
    ? <PublicShell><Marketplace /></PublicShell>
    : <Homepage mobileCatalogPreview />}</DesignPreview>;
}
