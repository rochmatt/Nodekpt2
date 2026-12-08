'use client';
import { use } from 'react';
import SellerConsole from '../../../../components/SellerConsole';
export default function Page({ params }) {
  const { vpsId } = use(params);
  return <SellerConsole endpoint={`/api/seller/customer-vps/${vpsId}/console`} />;
}
