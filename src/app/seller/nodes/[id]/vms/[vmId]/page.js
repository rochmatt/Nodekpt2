import SellerVpsDashboard from '../../../../../components/SellerVpsDashboard';
export default async function Page({ params }) { const { id, vmId } = await params; return <SellerVpsDashboard key={`${id}:${vmId}`} nodeId={id} vmId={vmId} />; }
