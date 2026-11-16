import ResellerVpsDashboard from '../../../../../components/ResellerVpsDashboard';
export default async function Page({ params }) { const { provider, serviceId } = await params; return <ResellerVpsDashboard key={`${provider}:${serviceId}`} provider={provider} serviceId={serviceId} />; }
