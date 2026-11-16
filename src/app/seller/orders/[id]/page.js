'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, CheckCircle2, Clock, Cpu, HardDrive, MapPin, MemoryStick, RefreshCw, Server, User, XCircle, Receipt } from 'lucide-react';
import { api } from '../../../lib/api';
import { osLabel } from '../../../lib/osIcon';
import useStatusLabel from '../../../lib/useStatusLabel';
import ContactBuyer from '../../../components/ContactBuyer';
import OrderIdCell from '../../../components/OrderIdCell';
import ProvisioningTimeline, { isPrivateIp, resolveProgress } from '../../../components/ProvisioningTimeline';
import { PageSkeleton } from '../../../components/Skeleton';
import s from '../../../buyer/orders/[id]/orderDetail.module.css';

function Card({ title, Icon, children }) {
  return <section className={s.card}><div className={s.cardHead}><h2 className={s.cardTitle}><Icon size={19} aria-hidden="true" />{title}</h2></div><div className={s.cardBody}>{children}</div></section>;
}
function Row({ label, children }) {
  return <div className={s.row}><dt>{label}</dt><dd>{children || '—'}</dd></div>;
}
function Spec({ Icon, label, value }) {
  return <div className={s.spec}><span className={s.specIcon}><Icon size={20} aria-hidden="true" /></span><div className={s.specText}><div className={s.specValue} title={value}>{value || '—'}</div><div className={s.specLabel}>{label}</div></div></div>;
}

export default function SellerOrderDetailPage() {
  const { id } = useParams();
  return <SellerOrderDetail key={id} id={id} />;
}

function SellerOrderDetail({ id }) {
  const locale = useLocale();
  const t = useTranslations('sellerOrderDetail');
  const tb = useTranslations('buyerOrderDetail');
  const sl = useStatusLabel();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);

  const load = useCallback(async () => {
    const serial = ++request.current;
    try {
      const data = await api.get(`/api/seller/orders/${encodeURIComponent(id)}`);
      if (serial === request.current) { setOrder(data.order); setError(''); }
    } catch (e) {
      if (serial === request.current) setError(e.message);
    } finally {
      if (serial === request.current) { setLoading(false); setRefreshing(false); }
    }
  }, [id]);
  useEffect(() => {
    let active = true;
    api.get(`/api/seller/orders/${encodeURIComponent(id)}`)
      .then(data => { if (active) setOrder(data.order); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const fmtDate = value => value ? new Date(value).toLocaleString(locale === 'id' ? 'id-ID' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  const money = value => new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-GB', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value || 0));
  const refresh = () => { setRefreshing(true); load(); };
  if (loading) return <PageSkeleton />;
  const back = <Link href="/seller/orders" className={s.back}><ArrowLeft size={15} />{tb('backToOrders')}</Link>;
  if (!order) return <div className={s.page}>{back}<Card title={t('unavailable')} Icon={XCircle}><p role="alert">{error || t('notFound')}</p><button className="btn btn-secondary" onClick={refresh} disabled={refreshing}>{t('retry')}</button></Card></div>;

  const vps = order.vpsInstance;
  const progress = resolveProgress(order.status, vps);
  const failed = !!progress?.failed && !['CANCELLED', 'EXPIRED'].includes(order.status);
  const inFlight = ['PAID', 'SELLER_REVIEW', 'PROVISIONING'].includes(order.status);
  const showTimeline = order.package?.fulfillmentType === 'AUTO' && progress && !order.isRenewal
    && vps?.status !== 'DELETED' && (inFlight || failed || ['ACTIVE', 'COMPLETED'].includes(order.status));
  const tone = failed ? s.toneRed : ['ACTIVE', 'COMPLETED'].includes(order.status) ? s.toneGreen : inFlight ? s.toneBlue : s.toneSlate;
  const Icon = failed ? XCircle : ['ACTIVE', 'COMPLETED'].includes(order.status) ? CheckCircle2 : Clock;
  const spec = order.orderedSpec || order.package || {};
  const bm = order.bareMetalSpec;
  const bareMetal = order.package?.fulfillmentType === 'BAREMETAL';
  const showSpecs = bareMetal || Number(spec.vcpu) > 0;
  const pa = vps?.publicAccess;
  const endpoint = pa?.host && pa.loginPort ? `${pa.host}:${pa.loginPort}` : vps?.ipAddress && !isPrivateIp(vps.ipAddress) ? vps.ipAddress : null;
  const cycle = order.billingMode === 'HOURLY' ? tb('cycle_HOURLY') : tb.has(`cycle_${order.billingCycle}`) ? tb(`cycle_${order.billingCycle}`) : order.billingCycle;
  const orderNo = order.orderNumber || order.id;
  const validUntil = !order.isRenewal && order.subscription?.currentPeriodEnd ? order.subscription.currentPeriodEnd : order.expiresAt;

  return (
    <div className={s.page}>
      {back}
      <header className={s.head}>
        <div className={s.headMain}>
          <p className={s.eyebrow}>{tb('pageTitle')}</p>
          <div className={s.titleRow}><h1 className={s.title}>{orderNo}</h1><span className={`${s.pill} ${tone}`}>{failed ? t('failed') : sl(order.status)}</span></div>
          <p className={s.sub}>{order.package?.name}{spec.variantName ? ` — ${spec.variantName}` : ''}<span className={s.subMuted}> · {tb('createdOn', { date: fmtDate(order.createdAt) })}</span></p>
        </div>
        <div className={s.headActions}>
          {order.buyer?.id && <ContactBuyer buyerId={order.buyer.id} packageId={order.package?.id} buyerName={order.buyer.name || order.buyer.email} contextLabel={`${order.package?.name || ''} · ${orderNo}`} triggerLabel={t('contactBuyer')} />}
          <button className="btn btn-secondary btn-sm" onClick={refresh} disabled={refreshing}><RefreshCw size={14} aria-hidden="true" />{t(refreshing ? 'refreshing' : 'refresh')}</button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <section className={`${s.status} ${tone}`} aria-labelledby="seller-order-status">
        <div className={s.statusHead}>
          <span className={s.statusIcon}><Icon size={22} aria-hidden="true" /></span>
          <div className={s.statusText}><h2 id="seller-order-status" className={s.statusTitle}>{failed ? tb('heroFailedTitle') : sl(order.status)}</h2><p className={s.statusDesc}>{t(failed ? 'failedDescription' : inFlight ? 'provisioningDescription' : 'statusDescription')}</p></div>
        </div>
        <div className={s.statusBody}>
          {showTimeline && <ProvisioningTimeline key={`${order.id}:${order.status}:${vps?.provisioningStage}`} orderId={order.id} audience="seller" initial={{ ...order, terminal: !inFlight }} onComplete={load} />}
          <div className={s.statusActions}>
            <Link href={`/seller/orders?q=${encodeURIComponent(orderNo)}`} className="btn btn-secondary btn-sm">{t('manageOrder')}</Link>
            {vps && vps.status !== 'DELETED' && <Link href={`/seller/customer-vps?buyerId=${encodeURIComponent(order.buyer.id)}`} className="btn btn-secondary btn-sm"><Server size={14} />{t('manageVps')}</Link>}
          </div>
        </div>
      </section>
      <div className={s.layout}>
        <div className={s.main}>
          {showSpecs && <Card title={t('specifications')} Icon={Server}><div className={s.specs}>
            <Spec Icon={Cpu} label={t('cpu')} value={bareMetal ? bm?.cpu : `${spec.vcpu} vCPU`} />
            <Spec Icon={MemoryStick} label={t('memory')} value={bareMetal ? bm?.ramGb ? `${bm.ramGb} GB` : null : spec.ramMb ? spec.ramMb >= 1024 ? `${spec.ramMb / 1024} GB` : `${spec.ramMb} MB` : null} />
            <Spec Icon={HardDrive} label={t('storage')} value={bareMetal ? bm?.disks : spec.diskGb ? `${spec.diskGb} GB` : null} />
            <Spec Icon={MapPin} label={t('location')} value={bm?.location || order.package?.location} />
          </div></Card>}
          <Card title={t('service')} Icon={Server}><dl className={s.rows}>
            <Row label={t('hostname')}>{vps?.hostname || order.hostname}</Row>
            <Row label={t('os')}>{order.osTemplate ? osLabel(order.osTemplate) : null}</Row>
            {vps && <><Row label={t('node')}>{vps.node?.name}</Row><Row label={t('vpsStatus')}>{sl(vps.status)}</Row><Row label={t('access')}>{endpoint || t('awaitingIp')}{pa?.pending && ` · ${t('preparingPorts')}`}</Row></>}
            <Row label={t('expiresAt')}>{fmtDate(validUntil)}</Row>
          </dl></Card>
          {order.transactions?.length > 0 && <Card title={t('payments')} Icon={Receipt}><ul className={s.txList}>{order.transactions.map(tx => <li className={s.tx} key={tx.id}><span className={s.txType}>{sl(tx.type)}</span><span className={s.txAmount}>{money(tx.amount)}</span><span className={s.txMeta}>{sl(tx.status)} · {fmtDate(tx.createdAt)}</span></li>)}</ul></Card>}
        </div>
        <aside className={s.aside}>
          <Card title={t('buyer')} Icon={User}><dl className={s.rows}><Row label={t('name')}>{order.buyer?.name}</Row><Row label={t('email')}>{order.buyer?.email}</Row></dl></Card>
          <Card title={t('orderSummary')} Icon={Receipt}><dl className={s.rows}>
            <Row label={t('orderNumber')}><OrderIdCell id={order.id} orderNumber={orderNo} /></Row>
            {order.isRenewal && <Row label={t('originalOrder')}><Link className={s.link} href={`/seller/orders/${order.anchorOrderNumber}`}>{order.anchorOrderNumber}</Link></Row>}
            <Row label={t('cycle')}>{cycle}</Row>
            <Row label={t('total')}>{money(order.amount)}</Row>
            <Row label={t('paidAt')}>{fmtDate(order.paidAt)}</Row>
            <Row label={t('approvedAt')}>{fmtDate(order.approvedAt)}</Row>
          </dl></Card>
        </aside>
      </div>
    </div>
  );
}
