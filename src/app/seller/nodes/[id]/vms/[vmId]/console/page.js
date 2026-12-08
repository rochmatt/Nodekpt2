'use client';
import { use } from 'react';
import SellerConsole from '../../../../../../components/SellerConsole';
export default function Page({ params }) {
  const { id, vmId } = use(params);
  return <SellerConsole endpoint={`/api/seller/nodes/${id}/vms/${vmId}/console`} />;
}
