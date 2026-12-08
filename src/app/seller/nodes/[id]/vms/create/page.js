'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { api } from '../../../../../lib/api';
import { sellerVmPlans } from '../../../../../lib/sellerVmForm.mjs';
import SellerVmForm from '../../../../../components/SellerVmForm';
import SellerVmOperation from '../../../../../components/SellerVmOperation';
import useSellerVmOperation from '../../../../../lib/useSellerVmOperation';
import styles from '../../../../../components/sellerVmCreate.module.css';
import { useBreadcrumbNames } from '../../../../../components/Breadcrumbs';

export default function SellerVmCreatePage({ params }) {
  const { id: nodeId } = use(params);
  return <CreateVm key={nodeId} nodeId={nodeId} />;
}

function CreateVm({ nodeId }) {
  const t = useTranslations('sellerVmCreate');
  const router = useRouter();
  const { job, track, restored } = useSellerVmOperation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const back = `/seller/nodes/${nodeId}/vms`;
  useBreadcrumbNames({ [`/seller/nodes/${nodeId}`]: data?.options.node?.name });
  useEffect(() => {
    let stopped = false;
    Promise.all([
      api.get(`/api/seller/nodes/${nodeId}/seller-vms/options`),
      api.get('/api/seller/packages'),
    ]).then(([options, catalog]) => {
      if (!stopped) setData({options,plans:sellerVmPlans(catalog.packages || [],nodeId)});
    }).catch(err => { if (!stopped) setError(err.message || t('requestFailed')); });
    return () => { stopped = true; };
  }, [nodeId, attempt, t]);

  return <div className={styles.createPage}>
    <header className={styles.pageHeader}>
      <h1>{t('pageTitle')}</h1>
      <p className={styles.intro}>{data?.options.node?.name && <strong>{data.options.node.name} · </strong>}{t('intro')}</p>
    </header>
    {!restored ? <p role="status">{t('loading')}</p> : job ? <SellerVmOperation key={job.id} nodeId={nodeId} initialJob={job} backHref={back} /> : error ? <div role="alert" className={styles.panel}>
      <p className={styles.error}>{error}</p>
      <button type="button" className="btn btn-secondary" onClick={()=>{setError('');setAttempt(n=>n+1);}}>{t('retry')}</button>
    </div> : !data ? <p role="status" className={styles.muted}><Loader2 size={18} className={styles.spinning} aria-hidden="true" /> {t('loading')}</p>
      : data.options.supported ? <SellerVmForm nodeId={nodeId} options={data.options} plans={data.plans} onClose={()=>router.push(back)} onCreated={track} />
        : <div className={styles.panel} role="status">
          <p>{data.options.reason || t('unsupported')}</p>
          <div className={styles.links}><Link href={`/seller/nodes/${nodeId}/os-images`}>{t('manageOs')}</Link><Link href={`/seller/nodes/${nodeId}/ipam`}>{t('manageIps')}</Link></div>
        </div>}
  </div>;
}
