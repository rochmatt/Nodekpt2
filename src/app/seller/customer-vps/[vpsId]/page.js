import SellerVpsDashboard from '../../../components/SellerVpsDashboard';
export default async function Page({ params }) { const { vpsId } = await params; return <SellerVpsDashboard key={vpsId} vpsId={vpsId} />; }
