'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Cpu, MemoryStick, HardDrive, MapPin, Copy, Check, FileText, Wallet,
  Scale, KeyRound, Globe, Clock, X, AlertTriangle, Package,
  CheckCircle2, XCircle, Hourglass, Loader, ShieldCheck, Sparkles,
  Download, Smartphone, Monitor, Apple, Terminal, Video, Tag,
  Server, ArrowUpRight, Receipt, History, Info, Gift, RotateCw,
} from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { StatusBadge as DisputeStatusBadge, ReasonChip } from '../../../components/disputeUtil';
import styles from '../../../components/dashboard.module.css';
import od from './orderDetail.module.css';
import ProvisioningTimeline, { resolveProgress, isPrivateIp } from '../../../components/ProvisioningTimeline';
import ExpiryReminder from '../../../components/ExpiryReminder';
import ReviewForm from '../../../components/ReviewForm';
import QrPayModal from '../../../components/QrPayModal';
import ChannelPicker from '../../../components/ChannelPicker';
import { OsIcon, osLabel } from '../../../lib/osIcon';
import AskSeller from '../../../components/AskSeller';
import HoldCasePanel from '../../../components/HoldCasePanel';
import { isProxyProduct } from '../../../lib/proxyLines';
import { fmtDiskGb } from '../../../lib/diskTb';
import { paymentMethodLabel } from '../../../lib/paymentMethod';
import useStatusLabel from '../../../lib/useStatusLabel';
import EscapeToClose from '../../../components/EscapeToClose';
import { PageSkeleton } from '../../../components/Skeleton';
import { useBreadcrumbTitle } from '../../../components/Breadcrumbs';
import { bonusText, usePromoErrorText } from '../../../components/promo/PromoBits';
import { StopRentalCard } from '../../../components/StopRentalModal';

// Tutorial video player — admin-set URL. YouTube/Vimeo → responsive iframe;
// an uploaded/direct file → native <video>. Renders nothing without a URL.
function VideoEmbed({ url }) {
  if (!url) return null;
  const API = process.env.NEXT_PUBLIC_API_URL || '';
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (yt || vm) {
    const src = yt ? `https://www.youtube.com/embed/${yt[1]}` : `https://player.vimeo.com/video/${vm[1]}`;
    return (
      <div style={{ position: 'relative', paddingTop: '56.25%' }}>
        <iframe src={src} title="Tutorial" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
      </div>
    );
  }
  const src = url.startsWith('http') ? url : `${API}${url}`;
  // eslint-disable-next-line jsx-a11y/media-has-caption
  return <video src={src} controls playsInline preload="metadata" style={{ width: '100%', display: 'block', background: '#000' }} />;
}

// Label / value row of a facts list (<dl>). Muted label left, value right.
function Row({ label, children, mono }) {
  return (
    <div className={od.row}>
      <dt>{label}</dt>
      <dd className={mono ? od.mono : undefined}>{children}</dd>
    </div>
  );
}

// One spec tile: neutral Lucide icon + value + label.
function SpecCell({ Icon, value, label }) {
  return (
    <div className={od.spec}>
      <span className={od.specIcon} aria-hidden="true"><Icon size={18} strokeWidth={1.8} /></span>
      <div className={od.specText}>
        <div className={od.specValue} title={typeof value === 'string' ? value : undefined}>{value}</div>
        <div className={od.specLabel}>{label}</div>
      </div>
    </div>
  );
}

// Small copy-to-clipboard button (order number, access address).
function CopyBtn({ value, label }) {
  const t = useTranslations('buyerOrderDetail');
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={od.iconBtn} aria-label={label || t('copy')}
      onClick={() => { try { navigator.clipboard?.writeText(value); } catch { /* ignore */ } setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
      {copied ? <><Check size={13} /> {t('copied')}</> : <><Copy size={13} /> {t('copy')}</>}
    </button>
  );
}

// Status enums we have translated short labels for (st_*). Anything outside
// this set falls back to formatStatus() so an unexpected enum never throws.
const STATUS_LABEL_KEYS = new Set([
  'PENDING_PAYMENT', 'PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED',
  'DISPUTE', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'RUNNING', 'STOPPED', 'CREATING',
  'SUCCESS', 'PENDING', 'FAILED',
]);
function tStatus(status, t) {
  return STATUS_LABEL_KEYS.has(status) ? t(`st_${status}`) : formatStatus(status);
}

// Product kind from the order's fulfillmentType: drives the copy ("VPS active" vs
// "Server active" vs "Proxy active"). Dedicated boxes — seller-owned or resold — are 'bare'.
function orderKind(order) {
  const ft = order?.package?.fulfillmentType;
  if (isProxyProduct(ft)) return 'proxy';
  if (ft === 'HETZNER_ROBOT' || ft === 'KIMSUFI_OVH' || ft === 'BAREMETAL') return 'bare';
  if (ft === 'VULTR_MONTHLY' && order?.specSnapshot?.kind === 'metal') return 'bare';
  return 'vps';
}

// Where the buyer runs the service after delivery. Null while there is nothing to manage
// yet (or any more: a deleted VPS).
const VPS_LIST_TYPES = new Set(['MANUAL', 'HOSTHATCH_MONTHLY', 'WEBHORIZON_MONTHLY', 'VPSTTT_MONTHLY', 'DATALIX_MONTHLY', 'VULTR_MONTHLY', 'CLOUDEKA', 'QDE_MONTHLY']);
function serviceLink(order) {
  if (!['ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED'].includes(order.status)) return null;
  const ft = order.package?.fulfillmentType;
  if (ft === 'AUTO') {
    const v = order.vpsInstance;
    return v && v.status !== 'DELETED' ? { href: `/buyer/vps/${order.orderNumber || v.id}`, key: 'manageVps' } : null;
  }
  if (ft === 'BAREMETAL') return { href: '/buyer/baremetal', key: 'manageServer' };
  if (ft === 'HETZNER_ROBOT' || ft === 'KIMSUFI_OVH' || (ft === 'VULTR_MONTHLY' && order.specSnapshot?.kind === 'metal')) return { href: '/buyer/bare-metal', key: 'manageServer' };
  if (ft === 'HETZNER_CLOUD') return { href: '/buyer/cloud', key: 'manageVps' };
  if (VPS_LIST_TYPES.has(ft)) return { href: '/buyer/vps', key: 'openMyVps' };
  return null;
}

const TONE_CLASS = {
  amber: od.toneAmber, blue: od.toneBlue, green: od.toneGreen, red: od.toneRed,
  orange: od.toneOrange, emerald: od.toneEmerald, slate: od.toneSlate,
};

// Tone per order status (pill + status card).
const STATUS_TONE = {
  PENDING_PAYMENT: 'amber', PAID: 'blue', SELLER_REVIEW: 'blue', PROVISIONING: 'blue', ACTIVE: 'green',
  SUSPENDED: 'red', DISPUTE: 'orange', COMPLETED: 'emerald', CANCELLED: 'slate', EXPIRED: 'slate',
};

const SUSPEND_REASONS = new Set(['BANDWIDTH_QUOTA_EXCEEDED', 'ADMIN_MANUAL', 'PAYMENT_OVERDUE', 'ABUSE', 'SECURITY_DRIFT']);

/**
 * What the status card says. Every line has to hold for the order in front of the buyer:
 * a provisioning failure is not a "suspension", an expired order that WAS paid did not
 * expire for lack of payment, and a refund is only mentioned when one went through.
 */
function statusView({ order, kind, failed, refundTotal, t, fmtDate }) {
  const product = t(`kind_${kind}_product`);
  const your = t(`kind_${kind}_your`);
  const st = order.status;
  const tone = STATUS_TONE[st] || 'slate';
  if (failed && (st === 'PROVISIONING' || st === 'SUSPENDED')) {
    return { tone: 'red', Icon: XCircle, title: t('heroFailedTitle'), desc: t('heroFailedDesc'), pill: t('st_FAILED') };
  }
  switch (st) {
    case 'PENDING_PAYMENT': return { tone, Icon: Clock, title: t('heroPendingTitle'), desc: t('heroPendingDesc') };
    case 'PAID': return { tone, Icon: CheckCircle2, title: t('heroPaidTitle'), desc: t('heroPaidDesc') };
    case 'SELLER_REVIEW': return { tone, Icon: Hourglass, title: t('heroReviewTitle'), desc: t('heroReviewDesc') };
    case 'PROVISIONING': return { tone, Icon: Loader, title: t('heroProvisioningTitle'), desc: t('heroProvisioningDesc', { your }) };
    case 'ACTIVE': {
      // Windows node VPS handed over without a confirmed RDP login (backend windowsLoginGate):
      // don't claim "ready to use"; say so for the first 3 days after the handover.
      const lc = order.vpsInstance?.loginCheck;
      const unconfirmed = lc?.state === 'unconfirmed' && (!lc.at || Date.now() - new Date(lc.at).getTime() < 3 * 86400000);
      return {
        tone, Icon: CheckCircle2, title: t('heroActiveTitle', { product }),
        desc: unconfirmed ? t('heroActiveDescUnconfirmed', { your }) : t('heroActiveDesc', { your }),
        note: unconfirmed ? t('loginUnconfirmedNote') : null,
      };
    }
    case 'SUSPENDED': {
      const reason = order.vpsInstance?.suspendReason;
      return {
        tone, Icon: AlertTriangle, title: t('heroSuspendedTitle'), desc: t('heroSuspendedDesc', { product }),
        note: SUSPEND_REASONS.has(reason) ? t(`suspendReason_${reason}`) : null,
      };
    }
    case 'DISPUTE': return { tone, Icon: Scale, title: t('heroDisputeTitle'), desc: t('heroDisputeDesc') };
    case 'COMPLETED': return {
      tone, Icon: ShieldCheck, title: t('heroCompletedTitle'),
      desc: order.completedAt ? t('completedOnDate', { date: fmtDate(order.completedAt) }) : t('heroCompletedDesc'),
      note: order.completedAt ? t('heroCompletedDesc') : null,
    };
    case 'CANCELLED': return {
      tone, Icon: XCircle, title: t('heroCancelledTitle'), desc: t('heroCancelledDesc'),
      note: refundTotal > 0 ? t.rich('refundNote', { amount: formatPrice(refundTotal), b: (c) => <strong>{c}</strong> }) : null,
    };
    case 'EXPIRED':
      // An hourly rental the buyer stopped ("Stop renting"): say who ended it and when (expiresAt = the end).
      if (order.rentalEndRequestedAt) return { tone, Icon: Clock, title: t('heroEndedTitle'), desc: t('heroEndedByYouDesc', { date: fmtDate(order.expiresAt || order.updatedAt) }) };
      return { tone, Icon: Clock, title: t('heroExpiredTitle'), desc: order.paidAt ? t('heroExpiredPaidDesc') : t('heroExpiredDesc') };
    default: return { tone: 'slate', Icon: Package, title: tStatus(st, t), desc: '' };
  }
}

// Short, friendly payment-method subtitles keyed by gateway id/name. Falls back
// to a generic label for unknown gateways.
const GATEWAY_KEYS = {
  ipaymu: 'gw_ipaymu', midtrans: 'gw_midtrans', xendit: 'gw_xendit',
  wallet: 'gw_wallet', manual: 'gw_manual',
};
function gatewaySub(g, t) {
  const key = (g.id || g.name || '').toLowerCase();
  return t(GATEWAY_KEYS[key] || 'gw_default');
}

// How the order was paid, for the payment summary. Orders created by staff tools
// (manual-assign, adopt, grant…) carry internal markers — those show no method row.
const SELF_METHODS = new Set(['wallet', 'wallet-recurring', 'wallet-hourly', 'ipaymu', 'cryptomus', 'paypal', 'voucher']);
function payMethodText(order, tInv) {
  // A free order (voucher covered the whole price) wins over a gateway invoice opened before it.
  if (String(order.paymentMethod || '').toLowerCase() === 'voucher') return paymentMethodLabel({ gateway: 'voucher' }, tInv);
  if (order.paymentGateway) return paymentMethodLabel({ gateway: order.paymentGateway, channel: order.paymentMethod, walletApplied: order.walletApplied }, tInv);
  const m = String(order.paymentMethod || '').toLowerCase();
  return SELF_METHODS.has(m) ? paymentMethodLabel({ gateway: m }, tInv) : null;
}

// Virtual Account channels reject transactions below ~Rp 10.000 at the gateway
// (iPaymu/Midtrans/dll). When the amount due is under this, we warn the buyer to
// pick QRIS/e-wallet instead of VA on the gateway page. This is the channel
// floor, distinct from the admin-configurable gateway minimum.
const VA_MIN_AMOUNT = 10000;

// Single source of truth for the payment countdown — used by both the status
// card and the payment panel so they never disagree.
function computeCountdown(order, orderExpiryHours, now, t) {
  const expiresAt = new Date(order.createdAt).getTime() + orderExpiryHours * 3600_000;
  const msLeft = Math.max(0, expiresAt - now);
  const minLeft = Math.floor(msLeft / 60_000);
  const hLeft = Math.floor(minLeft / 60);
  const mRest = minLeft % 60;
  const expired = msLeft <= 0;
  const urgent = msLeft < 15 * 60_000;
  const text = expired
    ? t('countdownExpired')
    : hLeft > 0 ? t('countdownHM', { h: hLeft, m: mRest }) : t('countdownM', { m: mRest });
  return { msLeft, minLeft, expired, urgent, text };
}

// QR/VA modal: the order is paid only once a payment is recorded on it (paidAt, or a state
// only a paid order reaches). Leaving PENDING_PAYMENT is not enough: the expiry sweep
// (EXPIRED), the buyer's own cancel and a failed/expired gateway callback (CANCELLED) close
// an order nobody paid, and the modal used to call that "Payment received".
const PAID_ORDER_STATES = ['PAID', 'SELLER_REVIEW', 'PROVISIONING', 'ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED'];
const qrOrderPaid = (d) => !!d?.order && (!!d.order.paidAt || PAID_ORDER_STATES.includes(d.order.status));
// Closed unpaid: the QR/VA must not be paid any more. A late payment is not applied to a
// closed order (orderSettlement settles PENDING_PAYMENT only), hence "contact support".
const qrOrderOutcome = (d) => (['CANCELLED', 'EXPIRED'].includes(d?.order?.status) ? { kind: 'voided', refundable: false } : null);

function formatPrice(price) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(price);
}

function formatStatus(s) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getStatusClass(status) {
  const map = {
    PENDING_PAYMENT: styles.statusPendingPayment,
    PAID: styles.statusPaid,
    SELLER_REVIEW: styles.statusSellerReview,
    PROVISIONING: styles.statusProvisioning,
    ACTIVE: styles.statusActive,
    SUSPENDED: styles.statusSuspended,
    COMPLETED: styles.statusCompleted,
    CANCELLED: styles.statusCancelled,
    EXPIRED: styles.statusExpired,
    RUNNING: styles.statusRunning,
    STOPPED: styles.statusStopped,
    CREATING: styles.statusCreating,
    SUCCESS: styles.statusSuccess,
    PENDING: styles.statusPending,
    FAILED: styles.statusFailed,
    ERROR: styles.statusFailed,
    DELETED: styles.statusCancelled,
  };
  return map[status] || '';
}

// The address a buyer actually dials: the public NAT endpoint (host:port) when there is one,
// a public IP otherwise. A private IP is shown only labelled as such — it is not reachable.
function AccessSummary({ vps, t }) {
  const pa = vps?.publicAccess;
  const endpoint = pa?.host && pa?.loginPort ? `${pa.host}:${pa.loginPort}` : null;
  const ip = vps?.ipAddress || null;
  const value = endpoint || ip;
  const label = endpoint ? t('accessPublic', { protocol: pa.loginProtocol || 'SSH' }) : t('accessIp');
  return (
    <div className={od.access}>
      <div className={od.accessItem}>
        <div className={od.accessLabel}>{label}</div>
        <div className={od.accessValue}>
          {value ? (
            <>
              <span>{value}</span>
              {!endpoint && isPrivateIp(ip) && <span className={od.tag}>{t('privateIp')}</span>}
              <CopyBtn value={value} label={t('copyAddress')} />
            </>
          ) : <span className={od.muted}>{t('accessPending')}</span>}
        </div>
        {endpoint && pa.pending && <div className={od.accessNote}>{t('accessPreparing')}</div>}
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [manualDelivery, setManualDelivery] = useState(null);
  const [proxyDelivery, setProxyDelivery] = useState(null);
  const [proxy711, setProxy711] = useState(null);
  const [bareMetalSpec, setBareMetalSpec] = useState(null);
  const [proxyApps, setProxyApps] = useState([]); // downloadable proxy client apps (.exe/.apk)
  const [tutorialVideoUrl, setTutorialVideoUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gateways, setGateways] = useState([]);
  const [gateway, setGateway] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [qr, setQr] = useState(null); // in-app QRIS/VA modal for gateway payment
  const [channel, setChannel] = useState('qris'); // iPaymu sub-channel (qris | va-*)
  const [walletBalance, setWalletBalance] = useState(0);
  const [payingWallet, setPayingWallet] = useState(false);
  const [confirmingFree, setConfirmingFree] = useState(false);
  const [showWalletConfirm, setShowWalletConfirm] = useState(false);
  // Dispute state
  const [activeDisputes, setActiveDisputes] = useState([]);
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  // Order expiry — for countdown badge + cancel button gating
  const [orderExpiryHours, setOrderExpiryHours] = useState(1);
  const [cancelling, setCancelling] = useState(false);
  // Cancel confirm dialog: null | { loading } | { error } | { siblings } (cart orders closing with this one).
  const [cancelDlg, setCancelDlg] = useState(null);
  const [showCancelReq, setShowCancelReq] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReq, setCancelReq] = useState(null); // current cancellation request (or null)
  const [cancelEligible, setCancelEligible] = useState(false); // server-side eligibility for a NEW request
  const [completing, setCompleting] = useState(false);
  const [now, setNow] = useState(Date.now());
  const { addToast } = useToast();
  const t = useTranslations('buyerOrderDetail');
  const tp = useTranslations('promo');
  const tc = useTranslations('common');
  const tInv = useTranslations('invoiceDoc');
  const statusLabel = useStatusLabel();
  const locale = useLocale();

  // Tick clock once per minute for countdown display refresh
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  async function loadDisputes() {
    try {
      const d = await api.get('/api/buyer/disputes');
      // `id` is the URL segment: the order number (KPT-NNNN, the canonical URL) or an old UUID link.
      const mine = (d.disputes || []).filter((x) => x.order?.id === id || x.order?.orderNumber === id);
      setActiveDisputes(mine);
    } catch { /* empty */ }
  }

  useEffect(() => {
    api.get(`/api/buyer/orders/${id}`)
      .then((data) => {
        // NOTE: renewal-cycle orders are collapsed out of the LIST only — never
        // redirected here. Each renewal order must keep its own detail page so its
        // per-cycle invoice + Faktur Pajak stay reachable (linked from the
        // subscription's "Order Terkait" table).
        setOrder(data.order);
        setManualDelivery(data.manualDelivery || null);
        setProxyDelivery(data.proxyDelivery || null);
        setProxy711(data.proxy711 || null);
        setBareMetalSpec(data.bareMetalSpec || null);
        setTutorialVideoUrl(data.tutorialVideoUrl || null);
        // Proxy client apps to download (.exe/.apk). DELIBERATELY 9proxy-only,
        // not isProxyProduct(): these are 9proxy's own client builds, and showing
        // them to a 711Proxy buyer (who uses 711's dashboard/tooling) would
        // mislead. Keep this literal unless a 711-specific app is uploaded.
        if (data.order?.package?.fulfillmentType === 'PROXY_9PROXY') {
          api.get('/api/drivers?category=proxy-app').then((d) => setProxyApps(d.drivers || [])).catch(() => {});
        }
        // Canonicalize the address bar to the SEO order number (KPT-NNNN) when
        // opened via a raw UUID (old bookmark / payment-gateway return URL).
        const num = data.order?.orderNumber;
        if (num && num !== id && typeof window !== 'undefined') {
          window.history.replaceState(null, '', `/buyer/orders/${num}`);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    api.get('/api/buyer/payment/gateways')
      .then((data) => {
        setGateways(data.gateways || []);
        if (data.gateways?.[0]) setGateway(data.gateways[0].id);
      })
      .catch(() => {});
    api.get('/api/buyer/wallet')
      .then((d) => {
        setOrderExpiryHours(Number(d.orderExpiryHours ?? 1));
        // Spendable = balance minus any part locked for an hourly rental's first block.
        setWalletBalance(Number(d.spendableBalance ?? d.balance ?? 0));
      })
      .catch(() => {});
    loadDisputes();
    loadCancelReq();
  }, [id]);

  // Provisioning finished (or gave up): re-read the whole order so the page switches
  // from the stepper to the live view. Stable, so the timeline's poll loop isn't restarted
  // by every re-render of this page.
  const onProvisioned = useCallback(() => {
    // applyDeliveryState only calls state setters (stable), so [id] is the whole dependency.
    api.get(`/api/buyer/orders/${id}`).then(applyDeliveryState).catch(() => {});
  }, [id]);

  async function loadCancelReq() {
    const d = await api.get(`/api/buyer/orders/${id}/cancel-request`).catch(() => null);
    setCancelReq(d?.request || null);
    setCancelEligible(!!d?.eligible);
  }

  async function handleWithdrawCancel() {
    setCancelling(true);
    try {
      await api.post(`/api/buyer/orders/${id}/cancel-request/withdraw`);
      addToast(t('cancelReqWithdrawn'), 'success');
      await loadCancelReq();
    } catch (e) {
      addToast(e.message || t('cancelError'), 'error');
    } finally {
      setCancelling(false);
    }
  }

  async function handlePay() {
    if (!gateway) return;
    setPaying(true);
    setPayError('');
    try {
      const data = await api.post(`/api/buyer/orders/${id}/pay`, { gateway, channel });
      const remaining = Number(order?.amount || 0) - Number(order?.walletApplied || 0);
      if (data.qrImage) {
        setQr({ image: data.qrImage, amount: data.chargeAmount ?? remaining, paymentUrl: data.invoiceUrl });
      } else if (data.vaNumber) {
        setQr({ vaNumber: data.vaNumber, vaBank: data.vaBank, amount: data.chargeAmount ?? remaining });
      } else if (data.invoiceUrl) {
        window.location.href = data.invoiceUrl; // gateway without in-app QR → redirect
      }
    } catch (e) {
      setPayError(e.message || t('payStartError'));
    } finally {
      setPaying(false);
    }
  }

  // Sync order + BOTH proxy-delivery blocks from a re-fetch. Updating proxy711
  // here is load-bearing: a wallet payment flips `order` to ACTIVE but, without
  // this, leaves the 711 card stuck at its initial "Menunggu pembayaran".
  function applyDeliveryState(data) {
    if (!data?.order) return;
    setOrder(data.order);
    setProxyDelivery(data.proxyDelivery || null);
    setProxy711(data.proxy711 || null);
    setBareMetalSpec(data.bareMetalSpec || null);
  }

  // Re-pull the order after a mutation that changes its totals (e.g. promo
  // apply/remove) so the amount + discount lines refresh in place.
  async function refreshOrder() {
    const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
    applyDeliveryState(fresh);
  }

  async function confirmPayWallet() {
    const due = Number(order?.amount || 0) - Number(order?.walletApplied || 0);
    setPayingWallet(true);
    setPayError('');
    try {
      await api.post(`/api/buyer/orders/${id}/pay-wallet`);
      addToast(t('wpOk'), 'success');
      const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
      applyDeliveryState(fresh);
      setWalletBalance((b) => Math.max(0, b - due));
      setShowWalletConfirm(false);
    } catch (e) {
      setPayError(e.message || t('wpFail'));
      setShowWalletConfirm(false);
    } finally {
      setPayingWallet(false);
    }
  }

  // Rp 0 order (a voucher covers the whole price): confirm it — no payment is taken.
  async function confirmFreeOrder() {
    setConfirmingFree(true);
    setPayError('');
    try {
      await api.post(`/api/buyer/orders/${id}/confirm-free`);
      addToast(t('freeDone'), 'success');
      const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
      applyDeliveryState(fresh);
    } catch (e) {
      if (e.code === 'NOT_FREE') await refreshOrder();
      setPayError(e.code === 'NOT_FREE' ? t('freeNotFree') : (e.message || t('payStartError')));
    } finally {
      setConfirmingFree(false);
    }
  }

  // Cancel confirm. A cart order (checkoutGroupId: one gateway invoice for several orders) closes
  // together with every still-unpaid order of its cart, but only on a backend that credits a late
  // cart payment to the wallet (orderSettlement.CREDITS_CLOSED_ORDER_PAYMENTS). The cart status route
  // returns `lateCredit` exactly when that switch is on, so the dialog lists the other orders only
  // when orderExpiry.cancelOrder will really close them. The response's `closed` has the last word.
  async function loadCancelDialog() {
    const gid = order?.checkoutGroupId;
    if (!gid) { setCancelDlg({ siblings: [] }); return; }
    setCancelDlg({ loading: true });
    try {
      const [st, list] = await Promise.all([
        api.get(`/api/buyer/orders/group/${gid}/status`),
        api.get('/api/buyer/orders'),
      ]);
      const siblings = st?.lateCredit != null
        ? (list.orders || []).filter((o) => o.checkoutGroupId === gid && o.id !== order.id && o.status === 'PENDING_PAYMENT')
        : [];
      // Only fill a dialog that is still waiting: one the buyer closed meanwhile stays closed.
      setCancelDlg((cur) => (cur?.loading ? { siblings } : cur));
    } catch {
      setCancelDlg((cur) => (cur?.loading ? { error: true } : cur));
    }
  }

  async function confirmCancel() {
    setCancelling(true);
    try {
      const r = await api.post(`/api/buyer/orders/${id}/cancel`);
      const closed = Array.isArray(r?.closed) ? r.closed : [];
      const others = closed.filter((c) => c.id !== order.id);
      const refunded = closed.length
        ? closed.reduce((sum, c) => sum + Number(c.walletRefunded || 0), 0)
        : Number(r?.walletRefunded || 0);
      const amount = refunded.toLocaleString('id-ID');
      if (others.length) {
        const vars = { count: others.length, orders: others.map((c) => c.orderNumber || c.id.slice(0, 8)).join(', '), amount };
        addToast(refunded > 0 ? t('cancelledCartRefund', vars) : t('cancelledCart', vars), 'success');
      } else {
        addToast(refunded > 0 ? t('cancelledRefund', { amount }) : t('cancelledToast'), 'success');
      }
      setCancelDlg(null);
      await refreshOrder();
    } catch (e) {
      setCancelDlg(null);
      if (e.code === 'GROUP_PAYMENT_RECEIVED') {
        // Not a failure: the cart's payment arrived, so this order is going ahead.
        addToast(t('cancelGroupPaid'), 'info');
        await refreshOrder();
      } else {
        addToast(e.message || t('cancelError'), 'error');
      }
    } finally {
      setCancelling(false);
    }
  }

  async function handleCancelRequest() {
    setCancelling(true);
    try {
      await api.post(`/api/buyer/orders/${id}/cancel-request`, { reason: cancelReason.trim() || undefined });
      addToast(t('cancelReqSent'), 'success');
      setShowCancelReq(false); setCancelReason('');
      await loadCancelReq();
      const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
      if (fresh?.order) setOrder(fresh.order);
    } catch (e) {
      addToast(e.message || t('cancelError'), 'error');
    } finally {
      setCancelling(false);
    }
  }

  async function handleComplete() {
    const msg = t('completeConfirm');
    if (!confirm(msg)) return;
    setCompleting(true);
    try {
      await api.post(`/api/buyer/orders/${id}/complete`);
      addToast(t('completedToast'), 'success');
      const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
      if (fresh?.order) setOrder(fresh.order);
    } catch (e) {
      addToast(e.message || t('completeError'), 'error');
    } finally {
      setCompleting(false);
    }
  }

  useBreadcrumbTitle(order?.orderNumber);
  if (loading) return <PageSkeleton />;
  if (!order) return (
    <div className={styles.card}>
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}><Package size={40} color="#d1d5db" /></div>
        <div className={styles.emptyTitle}>{t('notFound')}</div>
        <Link href="/buyer/orders" className="btn btn-primary btn-sm">{tc('back')}</Link>
      </div>
    </div>
  );

  const fmtDate = (d) => (d ? new Date(d).toLocaleString(locale === 'en' ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

  // Proxy orders are not VPS — no spec grid, hostname/OS, or provisioning stepper.
  const ft = order.package?.fulfillmentType;
  const isProxy = isProxyProduct(ft);
  const isBareMetal = ft === 'BAREMETAL';
  const kind = orderKind(order);

  // VARIANT orders freeze the chosen plan's spec onto specSnapshot at checkout.
  // The base package columns only mirror the cheapest variant ("starting from"),
  // so always prefer the snapshot for the spec actually purchased.
  // orderedSpec (API-resolved) also covers renewal orders, which carry no snapshot.
  const snap = order.orderedSpec
    || ((order.specSnapshot && typeof order.specSnapshot === 'object' && order.specSnapshot.vcpu) ? order.specSnapshot : null);
  const spec = {
    vcpu: snap?.vcpu ?? order.package?.vcpu,
    ramMb: snap?.ramMb ?? order.package?.ramMb,
    diskGb: snap?.diskGb ?? order.package?.diskGb,
    location: order.package?.location, // location isn't part of the snapshot
    variantName: snap?.variantName || null,
  };
  const ramText = spec.ramMb
    ? (spec.ramMb >= 1024 ? `${(spec.ramMb / 1024).toFixed(0)} GB` : `${spec.ramMb} MB`)
    : '-';

  const vps = order.vpsInstance || null;
  const progress = resolveProgress(order.status, vps);
  const failed = !!progress?.failed;
  // The stepper is for an order on its way (paid → live) and for a failed build. A live,
  // suspended or closed order gets its own status view instead.
  const showTimeline = !isProxy && (['PAID', 'SELLER_REVIEW', 'PROVISIONING'].includes(order.status) || (order.status === 'SUSPENDED' && failed));
  const showAccess = !isProxy && !!vps && vps.status !== 'DELETED' && !failed && ['ACTIVE', 'SUSPENDED', 'DISPUTE', 'COMPLETED'].includes(order.status);
  const refundTotal = (order.transactions || [])
    .filter((x) => x.type === 'REFUND' && x.status === 'SUCCESS')
    .reduce((sum, x) => sum + Number(x.amount || 0), 0);
  const countdown = order.status === 'PENDING_PAYMENT' ? computeCountdown(order, orderExpiryHours, now, t) : null;
  const orderNo = order.orderNumber || order.id;
  const view = statusView({ order, kind, failed, refundTotal, t, fmtDate });
  // A build that failed never produced a server to manage.
  const manage = failed ? null : serviceLink(order);
  const showCancelControls = order.status === 'SELLER_REVIEW' && (cancelReq?.status === 'PENDING' || cancelEligible);
  const overdue = order.status === 'SUSPENDED' && vps?.suspendReason === 'PAYMENT_OVERDUE';
  // A subscription's ANCHOR order has its expiresAt frozen at cycle 1; show the
  // subscription's CURRENT period end instead. Renewal/one-off orders keep their own
  // expiresAt (the cycle they actually paid for).
  const validUntil = (order.subscriptionId && !order.isRenewal && order.subscription?.currentPeriodEnd)
    ? order.subscription.currentPeriodEnd
    : order.expiresAt;
  // Expiry warning chip in the status card — only for a service that truly lapses
  // (ACTIVE + won't auto-renew) within 7 days, matching /buyer/vps and the orders list.
  const lapses = order.status === 'ACTIVE' && !order.autoRenew;
  const expiryWarn = lapses && !!validUntil && new Date(validUntil).getTime() - now <= 7 * 86400000;
  const statusBody = showTimeline || showAccess || showCancelControls || manage || overdue || expiryWarn;
  const isPending = order.status === 'PENDING_PAYMENT';
  const liveDisputeOpen = activeDisputes.some((d) =>
    !['RESOLVED_BUYER', 'RESOLVED_SELLER', 'RESOLVED_PARTIAL', 'RESOLVED_TIMEOUT', 'CANCELLED'].includes(d.status));

  const cycleText = order.billingMode === 'HOURLY'
    ? t('cycle_HOURLY')
    : (order.billingCycle && t.has(`cycle_${order.billingCycle}`) ? t(`cycle_${order.billingCycle}`) : order.billingCycle);

  // Payment summary figures (same sources as the invoice: amount is after any coupon).
  const amount = Number(order.amount || 0);
  const discount = Number(order.discountAmount || 0);
  // Seller promotion on the base price + bonus time, both frozen on the order at checkout.
  const promoDiscount = Number(order.promoDiscount || 0);
  const orderBonus = order.specSnapshot?.bonus || null;
  const walletApplied = Number(order.walletApplied || 0);
  const tax = order.taxBreakdown?.ppnEnabled ? order.taxBreakdown : null;
  const methodText = payMethodText(order, tInv);
  const reviewable = ['ACTIVE', 'SUSPENDED', 'EXPIRED', 'COMPLETED'].includes(order.status) && !failed && !!order.paidAt;

  return (
    <div className={od.page}>
      {/* by-order looks the order up by its UUID — never pass the URL's order number. */}
      <HoldCasePanel source={{ kind: 'order', orderId: order.id }} />

      <QrPayModal
        qr={qr}
        statusUrl={qr ? `/api/buyer/orders/${id}` : ''}
        paidWhen={qrOrderPaid}
        outcomeOf={qrOrderOutcome}
        paidText={t('heroPaidTitle')}
        onPaid={() => { api.get(`/api/buyer/orders/${id}`).then(applyDeliveryState).catch(() => {}); }}
        // Re-read on close too: an order that closed unpaid must not keep showing its Pay panel.
        onClose={() => { setQr(null); refreshOrder(); }}
      />
      {showCancelReq && (
        <CancelRequestModal t={t} order={order} busy={cancelling}
          reason={cancelReason} onReasonChange={setCancelReason}
          onConfirm={handleCancelRequest} onClose={() => { if (!cancelling) { setShowCancelReq(false); setCancelReason(''); } }} />
      )}
      {cancelDlg && (
        <CancelOrderModal t={t} order={order} state={cancelDlg} busy={cancelling}
          onConfirm={confirmCancel} onRetry={loadCancelDialog}
          onClose={() => { if (!cancelling) setCancelDlg(null); }} />
      )}

      {/* Header: order number + status, what was bought from whom, and the two actions a
          buyer reaches for on any order (talk to the seller, get the invoice). */}
      <header className={od.head}>
        <div className={od.headMain}>
          <p className={od.eyebrow}>{t('pageTitle')}</p>
          <div className={od.titleRow}>
            <h1 className={od.title}>{orderNo}</h1>
            <CopyBtn value={orderNo} label={t('copyOrderNo')} />
            <span className={`${od.pill} ${TONE_CLASS[view.tone]}`}>{view.pill || tStatus(order.status, t)}</span>
          </div>
          <p className={od.sub}>
            {order.package?.name || '-'}{spec.variantName ? ` — ${spec.variantName}` : ''}
            <span className={od.subMuted}> · {order.seller?.storeName || 'Seller'} · {t('createdOn', { date: fmtDate(order.createdAt) })}</span>
          </p>
        </div>
        <div className={od.headActions}>
          {order.sellerId && (
            <AskSeller
              sellerId={order.sellerId}
              sellerName={order.seller?.storeName || 'Seller'}
              packageId={order.package?.id}
              packageName={order.package?.name ? `${order.package.name} · ${order.orderNumber}` : order.orderNumber}
              packageSlug={order.package?.slug}
              triggerLabel={t('contactSeller')}
              triggerStyle={{ width: 'auto', padding: '0.5rem 1rem', fontSize: '0.8rem', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-xs)' }}
            />
          )}
          {order.paidAt && (
            <a href={`/api/buyer/orders/${order.id}/invoice`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
              <FileText size={14} /> {t('invoicePdf')}
            </a>
          )}
        </div>
      </header>

      {/* Status card: where the order stands and the next thing to do. */}
      <section className={`${od.status} ${TONE_CLASS[view.tone]}`} aria-labelledby="od-status-title">
        <div className={od.statusHead}>
          <span className={od.statusIcon} aria-hidden="true"><view.Icon size={22} strokeWidth={2} /></span>
          <div className={od.statusText}>
            <div className={od.statusTitleRow}>
              <h2 id="od-status-title" className={od.statusTitle}>{view.title}</h2>
              {countdown && <span className={od.countdown}><Clock size={13} strokeWidth={2.2} /> {countdown.text}</span>}
            </div>
            {view.desc && <p className={od.statusDesc}>{view.desc}</p>}
            {view.note && <p className={od.statusNote}>{view.note}</p>}
          </div>
        </div>
        {statusBody && (
          <div className={od.statusBody}>
            {showTimeline && (
              <ProvisioningTimeline
                orderId={order.id}
                initial={{
                  status: order.status,
                  vpsInstance: order.vpsInstance,
                  terminal: order.status === 'ACTIVE' || vps?.provisioningStage === 'COMPLETED' || vps?.provisioningStage === 'FAILED',
                }}
                onComplete={onProvisioned}
              />
            )}
            {expiryWarn && <div><ExpiryReminder expiresAt={validUntil} warnOnly /></div>}
            {showAccess && <AccessSummary vps={vps} t={t} />}
            {(manage || overdue || showCancelControls) && (
              <div className={od.statusActions}>
                {manage && (
                  <Link href={manage.href} className="btn btn-primary btn-sm">
                    <Server size={14} /> {t(manage.key)} <ArrowUpRight size={14} />
                  </Link>
                )}
                {overdue && <Link href="/buyer/invoices" className="btn btn-secondary btn-sm"><Receipt size={14} /> {t('viewInvoices')}</Link>}
                {/* Request cancellation of an undelivered order — only when the backend says a
                    new request would be accepted (not for auto-approve/resold products); a
                    PENDING request keeps its Withdraw control regardless. */}
                {showCancelControls && (cancelReq?.status === 'PENDING' ? (
                  <>
                    <span className={od.pendingNote}><Hourglass size={13} /> {t('cancelReqPendingLabel')}</span>
                    <button type="button" onClick={handleWithdrawCancel} disabled={cancelling} className="btn btn-secondary btn-sm">
                      {t('cancelReqWithdrawBtn')}
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => setShowCancelReq(true)} className="btn btn-secondary btn-sm">
                      <XCircle size={14} /> {t('cancelReqBtn')}
                    </button>
                    <span className={od.hint}>{t('cancelReqHint')}</span>
                  </>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {reviewable && <ReviewForm orderId={order.id} order={order} />}

      <div className={od.layout}>
        {/* ── Main column: what was delivered ─────────────────────────── */}
        <div className={od.main}>
          {ft === 'PROXY_9PROXY' && <ProxyCodeCard delivery={proxyDelivery} status={order.status} apps={proxyApps} />}
          {ft === 'PROXY_711' && <Proxy711Card info={proxy711} orderId={order.id} />}
          {isProxy && tutorialVideoUrl && (
            <section className={od.card} style={{ overflow: 'hidden' }}>
              <div className={od.cardHead} style={{ paddingBottom: 12 }}>
                <h3 className={od.cardTitle}><Video size={17} /> {t('tutorialTitle')}</h3>
                <span className={od.hint}>{t('tutorialSub')}</span>
              </div>
              <VideoEmbed url={tutorialVideoUrl} />
            </section>
          )}

          {!isProxy && ft === 'MANUAL' && <ManualAccessCard delivery={manualDelivery} status={order.status} />}

          {!isProxy && (
            <section className={od.card}>
              <div className={od.cardHead}>
                <h3 className={od.cardTitle}><Server size={17} /> {kind === 'bare' ? t('serverSpecTitle') : t('vpsSpecTitle')}</h3>
              </div>
              <div className={od.cardBody}>
                <div className={od.specs}>
                  {isBareMetal && bareMetalSpec ? (
                    // Dedicated server: real hardware from the BareMetalServer, not the
                    // package's inert vcpu/diskGb placeholders (which read as "1 vCPU / 1 GB").
                    <>
                      <SpecCell Icon={Cpu} value={bareMetalSpec.cpu || '-'} label="CPU" />
                      <SpecCell Icon={MemoryStick} value={bareMetalSpec.ramGb ? `${bareMetalSpec.ramGb} GB` : ramText} label="RAM" />
                      <SpecCell Icon={HardDrive} value={bareMetalSpec.disks || '-'} label={t('specStorage')} />
                      <SpecCell Icon={MapPin} value={bareMetalSpec.location || spec.location || '-'} label={t('specLocation')} />
                    </>
                  ) : (
                    <>
                      <SpecCell Icon={Cpu} value={spec.vcpu || '-'} label="vCPU" />
                      <SpecCell Icon={MemoryStick} value={ramText} label="RAM" />
                      <SpecCell Icon={HardDrive} value={spec.diskGb ? fmtDiskGb(spec.diskGb) : '-'} label={t('specStorage')} />
                      <SpecCell Icon={MapPin} value={spec.location || '-'} label={t('specLocation')} />
                    </>
                  )}
                </div>
                <dl className={`${od.rows} ${od.rowsTwo}`}>
                  <Row label="OS">
                    {order.osTemplate
                      ? <span className={od.valueLine}><OsIcon os={order.osTemplate} size={16} />{osLabel(order.osTemplate)}</span>
                      : <span className={od.muted}>{t('notSelected')}</span>}
                  </Row>
                  <Row label="Hostname" mono>{vps?.hostname || order.hostname || '-'}</Row>
                  <Row label={t('labelBilling')}>{cycleText || '-'}</Row>
                  {validUntil && <Row label={t('labelValidUntil')}>{fmtDate(validUntil)}</Row>}
                  {isBareMetal && Number(order.specSnapshot?.additionalIpv4) > 0 && (
                    <Row label={t('labelExtraIpv4')}>{t('extraIpv4Requested', { n: Number(order.specSnapshot.additionalIpv4) })}</Row>
                  )}
                  {vps?.vmId && <Row label="VM ID" mono>{vps.vmId}</Row>}
                  {vps && (
                    <Row label={t('labelVpsStatus')}>
                      <span className={`${styles.statusBadge} ${getStatusClass(vps.status)}`}>{statusLabel(vps.status)}</span>
                    </Row>
                  )}
                </dl>
              </div>
            </section>
          )}

          {order.transactions && order.transactions.length > 0 && (
            <section className={od.card}>
              <div className={od.cardHead}>
                <h3 className={od.cardTitle}><History size={17} /> {t('txHistoryTitle')}</h3>
              </div>
              <div className={od.cardBody}>
                <ul className={od.txList}>
                  {order.transactions.map((tx) => (
                    <li key={tx.id} className={od.tx}>
                      <span className={od.txType}>{t.has(`txType_${tx.type}`) ? t(`txType_${tx.type}`) : formatStatus(tx.type)}</span>
                      <span className={`${od.txAmount} ${tx.type === 'REFUND' ? od.txRefund : ''}`}>
                        {tx.type === 'REFUND' ? '+' : ''}{formatPrice(Number(tx.amount))}
                      </span>
                      <span className={od.txMeta}>
                        <span className={`${styles.statusBadge} ${getStatusClass(tx.status)}`}>{tStatus(tx.status, t)}</span>
                        {fmtDate(tx.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* Dispute (rekber) — ACTIVE/DISPUTE orders, or when any dispute (even resolved)
              exists. Hidden on COMPLETED: the buyer waived it when closing the order. */}
          {(order.status === 'ACTIVE' || order.status === 'DISPUTE' || activeDisputes.length > 0) && (
            <DisputeSection
              order={order}
              disputes={activeDisputes}
              showForm={showDisputeForm}
              onToggleForm={() => setShowDisputeForm(!showDisputeForm)}
              onOpened={async (d) => {
                setShowDisputeForm(false);
                addToast(t('disputeOpenedToast', { num: d.disputeNumber || t('disputeNew') }), 'success');
                await loadDisputes();
                // Refresh order to reflect DISPUTE status
                const fresh = await api.get(`/api/buyer/orders/${id}`).catch(() => null);
                if (fresh?.order) setOrder(fresh.order);
              }}
              addToast={addToast}
            />
          )}
        </div>

        {/* ── Aside: money + order facts ──────────────────────────────── */}
        <aside className={`${od.aside} ${isPending ? od.asideFirst : ''}`}>
          {isPending ? (
            <PendingPaymentCard
              order={order} orderExpiryHours={orderExpiryHours} now={now}
              gateways={gateways} gateway={gateway} setGateway={setGateway} channel={channel} setChannel={setChannel}
              payError={payError} paying={paying} onPay={handlePay}
              walletBalance={walletBalance} payingWallet={payingWallet} onPayWallet={() => setShowWalletConfirm(true)}
              cancelling={cancelling} onCancel={loadCancelDialog} onCouponChanged={refreshOrder}
              confirmingFree={confirmingFree} onConfirmFree={confirmFreeOrder}
            />
          ) : (
            <section className={od.card}>
              <div className={od.cardHead}>
                <h3 className={od.cardTitle}><Wallet size={17} /> {t('paymentSummaryTitle')}</h3>
              </div>
              <div className={od.cardBody}>
                <div className={od.sum}>
                  {(discount > 0 || promoDiscount > 0) && (
                    <div className={od.sumRow}><span>{t('labelListPrice')}</span><span className={od.amt}>{formatPrice(amount + discount + promoDiscount)}</span></div>
                  )}
                  {promoDiscount > 0 && (
                    <div className={od.sumRow}><span>{tp('promoRow', { name: order.specSnapshot?.promo?.name || tp('discount') })}</span><span className={od.amt}>−{formatPrice(promoDiscount)}</span></div>
                  )}
                  {discount > 0 && (
                    <div className={od.sumRow}><span>{t('labelDiscount', { code: order.couponCode || '-' })}</span><span className={od.amt}>−{formatPrice(discount)}</span></div>
                  )}
                  {orderBonus && (
                    <div className={od.sumRow}>
                      <span style={{ whiteSpace: 'nowrap' }}>{tp('bonusRow')}</span>
                      {/* A phrase, not an amount: wraps and keeps the body font (the .amt column is mono + no-shrink). */}
                      <span style={{ minWidth: 0, textAlign: 'right', fontWeight: 600, color: 'var(--status-paid-fg, var(--text-primary))' }}>{tp('bonusRowValue', { bonus: bonusText(tp, orderBonus) })}</span>
                    </div>
                  )}
                  {tax && (
                    <>
                      <div className={od.sumRow}><span>Subtotal</span><span className={od.amt}>{formatPrice(Number(tax.subtotal))}</span></div>
                      <div className={od.sumRow}>
                        <span>PPN {tax.ppnPercent}%{tax.ppnIncludedInPrice && <span className={od.sumSub}> {t('ppnIncluded')}</span>}</span>
                        <span className={od.amt}>{formatPrice(Number(tax.ppnAmount))}</span>
                      </div>
                    </>
                  )}
                  <div className={`${od.sumRow} ${od.sumTotal}`}>
                    <span>{t('labelTotalOrder')}</span>
                    <span className={od.amt}>{formatPrice(tax ? Number(tax.buyerPays) : amount)}</span>
                  </div>
                  {walletApplied > 0 && (
                    <div className={od.sumRow}><span>{t('walletDeducted')}</span><span className={od.amt}>−{formatPrice(walletApplied)}</span></div>
                  )}
                  {walletApplied > 0 && amount - walletApplied > 0 && (
                    <div className={od.sumRow}><span>{order.paidAt ? t('remainViaGatewayPaid') : t('remainViaGateway')}</span><span className={od.amt}>{formatPrice(amount - walletApplied)}</span></div>
                  )}
                  {order.hourlyRateIdr && Number(order.hourlyRateIdr) > 0 && (
                    <div className={od.sumRow}><span>{t('labelHourlyRate')}</span><span className={od.amt}>{formatPrice(Number(order.hourlyRateIdr))}</span></div>
                  )}
                </div>
                {(methodText || order.paidAt) && (
                  <dl className={od.rows}>
                    {methodText && <Row label={t('labelMethod')}>{methodText}</Row>}
                    {order.paidAt && <Row label={t('labelPaid')}>{fmtDate(order.paidAt)}</Row>}
                  </dl>
                )}
                {order.paidAt && (
                  <div className={od.invoiceBox}>
                    <div className={od.invoiceHead}>
                      <div className={od.invoiceNo}>
                        <span>{t('invoiceLabel')}</span>
                        {order.invoice?.invoiceNumber ? <code>{order.invoice.invoiceNumber}</code> : <span className={od.muted}>—</span>}
                      </div>
                      <a href={`/api/buyer/orders/${order.id}/invoice`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                        <Download size={14} /> {t('downloadPdf')}
                      </a>
                    </div>
                    {order.invoice?.issuedAt && <span className={od.sumSub}>{t('issued')} {fmtDate(order.invoice.issuedAt)}</span>}
                    {order.fakturPajakNumber && (
                      <div className={od.faktur}>
                        <strong>{t('taxInvoiceLabel')}</strong>
                        <code>{order.fakturPajakNumber}</code>
                        {order.fakturPajakIssuedAt && <span>· {t('issued')} {fmtDate(order.fakturPajakIssuedAt)}</span>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          <section className={od.card}>
            <div className={od.cardHead}>
              <h3 className={od.cardTitle}><Info size={17} /> {t('orderInfoTitle')}</h3>
            </div>
            <div className={od.cardBody}>
              <dl className={od.rows}>
                <Row label={t('orderNumber')} mono>{orderNo}</Row>
                <Row label={t('labelPackage')}>{order.package?.name || '-'}{spec.variantName ? ` — ${spec.variantName}` : ''}</Row>
                <Row label="Seller">{order.seller?.storeName || '-'}</Row>
                {isProxy && <Row label={t('labelActivePeriod')}>{t('unlimited')}</Row>}
                <Row label={t('labelCreated')}>{fmtDate(order.createdAt)}</Row>
                {order.isRenewal && order.anchorOrderNumber && (
                  <Row label={t('labelRenewalOf')}>
                    <Link href={`/buyer/orders/${order.anchorOrderNumber}`} className={`${od.link} ${od.mono}`}>{order.anchorOrderNumber}</Link>
                  </Row>
                )}
              </dl>
            </div>
          </section>

          {/* Close the order — buyer-driven, only while ACTIVE and no live dispute is in the
              way. Releases the seller's payout immediately and locks new disputes. Never for an
              hourly rental: nothing is held, and the API refuses it (HOURLY_NOT_COMPLETABLE). */}
          {order.status === 'ACTIVE' && !liveDisputeOpen && order.billingMode !== 'HOURLY' && (
            <CompleteOrderCard onComplete={handleComplete} completing={completing} />
          )}
          {['ACTIVE', 'SUSPENDED'].includes(order.status) && !liveDisputeOpen && order.billingMode === 'HOURLY' && vps && (
            <section className={od.card}><div className={od.cardBody}>
              <p>{t('hourlyStopHint')}</p>
              <Link className="btn btn-danger" href={`/buyer/vps/${order.orderNumber || vps.id}#billing`}>{t('endHourlyRental')}</Link>
            </div></section>
          )}
          {/* An hourly bare-metal rental ends here instead: final settle, access removed, box released. */}
          {order.status === 'ACTIVE' && !liveDisputeOpen && order.billingMode === 'HOURLY' && isBareMetal && (
            <StopRentalCard order={order} className={od.card} headClassName={od.cardHead} titleClassName={od.cardTitle}
              bodyClassName={od.cardBody} addToast={addToast} onChanged={refreshOrder} />
          )}
        </aside>
      </div>

      {showWalletConfirm && (
        <WalletPayModal
          order={order}
          walletBalance={walletBalance}
          paying={payingWallet}
          onConfirm={confirmPayWallet}
          onClose={() => { if (!payingWallet) setShowWalletConfirm(false); }}
        />
      )}
    </div>
  );
}

/**
 * Confirm for cancelling an unpaid order. On a cart order it lists the other unpaid orders of the
 * same cart payment that close with it, plus the wallet balance they all return. `state.siblings`
 * comes from loadCancelDialog, so that list shows only when the backend will really close them.
 */
function CancelOrderModal({ t, order, state, busy, onConfirm, onRetry, onClose }) {
  const ready = Array.isArray(state.siblings);
  const siblings = state.siblings || [];
  const cart = siblings.length > 0;
  const wallet = [order, ...siblings].reduce((sum, o) => sum + Number(o.walletApplied || 0), 0);
  // nowrap + flex-wrap: on a narrow phone the two buttons stack instead of breaking their labels.
  const btn = { flex: '1 1 auto', padding: '10px 14px', borderRadius: 7, fontSize: '0.9rem', fontWeight: 600, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 };
  const note = { display: 'flex', alignItems: 'flex-start', gap: 8, margin: 0, fontSize: '0.9rem', color: 'var(--text-muted-strong)', lineHeight: 1.55 };

  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="od-cancel-title" aria-busy={!!state.loading}
        style={{ width: '100%', maxWidth: 440, background: 'var(--bg-card)', borderRadius: 16, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 40, height: 40, borderRadius: 7, flexShrink: 0, background: 'var(--tw-red-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <XCircle size={20} color="#dc2626" strokeWidth={2} />
          </div>
          <h2 id="od-cancel-title" style={{ flex: 1, minWidth: 0, margin: 0, fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>{cart ? t('cancelDlgTitleCart', { count: siblings.length + 1 }) : t('cancelConfirm')}</h2>
          <button type="button" onClick={onClose} aria-label={t('cancelDlgBack')} disabled={busy}
            style={{ border: 'none', background: 'var(--bg-secondary)', color: 'var(--text-muted-strong)', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 7, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 18px 0', display: 'grid', gap: 12 }}>
          {state.loading && (
            <p style={note}><Loader size={16} className="spin" style={{ flexShrink: 0, marginTop: 2 }} /> {t('cancelDlgCartLoading')}</p>
          )}
          {state.error && (
            <p style={note} role="alert"><AlertTriangle size={16} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} /> {t('cancelDlgCartError')}</p>
          )}
          {ready && (
            <>
              <p style={note}>{cart ? t('cancelDlgCartDesc', { count: siblings.length }) : t('cancelDlgDesc')}</p>
              {cart && (
                <ul style={{ listStyle: 'none', margin: 0, padding: '4px 12px', maxHeight: 176, overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: 7, background: 'var(--bg-secondary)' }}>
                  {siblings.map((o) => (
                    <li key={o.id} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 0', fontSize: '0.85rem', borderTop: o === siblings[0] ? 'none' : '1px solid var(--border-color)' }}>
                      <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)', flexShrink: 0 }}>{o.orderNumber || o.id.slice(0, 8)}</code>
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text-muted-strong)' }}>{o.package?.name || ''}</span>
                    </li>
                  ))}
                </ul>
              )}
              {wallet > 0 && (
                <p style={note}><Wallet size={16} color="var(--text-tertiary)" style={{ flexShrink: 0, marginTop: 2 }} /> {t('cancelConfirmWallet', { amount: wallet.toLocaleString('id-ID') })}</p>
              )}
            </>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 2, fontSize: '0.85rem', color: 'var(--text-tertiary)' }}>
            <span>{t('orderNumber')}</span>
            <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>{order.orderNumber || order.id?.slice(0, 8)}</code>
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ ...btn, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-muted-strong)', cursor: busy ? 'not-allowed' : 'pointer' }}>
            {cart ? t('cancelDlgBackCart') : t('cancelDlgBack')}
          </button>
          {state.error ? (
            <button type="button" onClick={onRetry}
              style={{ ...btn, border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: 'pointer' }}>
              <RotateCw size={15} style={{ flexShrink: 0 }} /> {t('cancelDlgRetry')}
            </button>
          ) : (
            <button type="button" onClick={onConfirm} disabled={busy || !ready}
              style={{ ...btn, border: 'none', background: '#dc2626', color: 'var(--text-inverse)', fontWeight: 700, cursor: busy || !ready ? 'not-allowed' : 'pointer', opacity: busy || !ready ? 0.7 : 1 }}>
              {busy ? <Loader size={15} className="spin" style={{ flexShrink: 0 }} /> : <XCircle size={15} style={{ flexShrink: 0 }} />}
              {busy ? t('cancelling2') : cart ? t('cancelDlgConfirmCart', { count: siblings.length + 1 }) : t('cancelDlgConfirm')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CancelRequestModal({ t, order, busy, reason, onReasonChange, onConfirm, onClose }) {
  const tc = useTranslations('common');
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 600, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={onClose} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: 'var(--bg-card)', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: 'var(--tw-red-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 16px -4px rgba(220,38,38,0.3)' }}>
            <XCircle size={22} color="#dc2626" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>{t('cancelReqEyebrow')}</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>{t('cancelReqModalTitle')}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={tc('close')} disabled={busy}
            style={{ border: 'none', background: 'var(--bg-secondary)', color: 'var(--text-muted-strong)', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted-strong)', lineHeight: 1.55, margin: 0 }}>{t('cancelReqConfirm')}</p>
          <div style={{ marginTop: 14, padding: '12px 14px', background: 'rgba(220,38,38,0.05)', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-muted-strong)' }}><CheckCircle2 size={15} color="#dc2626" /> {t('cancelReqPointSeller')}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5, color: 'var(--text-muted-strong)' }}><Wallet size={15} color="#dc2626" /> {t('cancelReqPointRefund')}</div>
          </div>
          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted-strong)', marginBottom: 6 }}>{t('cancelReqReasonLabel')}</label>
            <textarea value={reason} onChange={(e) => onReasonChange(e.target.value)} disabled={busy}
              rows={2} maxLength={500} placeholder={t('cancelReqReasonPh')}
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 58, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid var(--border-color-hover)', borderRadius: 10, fontFamily: 'inherit', color: 'var(--text-primary)', outline: 'none' }}
              onFocus={(e) => { e.target.style.borderColor = '#94a3b8'; }}
              onBlur={(e) => { e.target.style.borderColor = 'var(--border-color-hover)'; }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 14, padding: '8px 0 2px', fontSize: 12.5, color: '#94a3b8' }}>
            <span>{t('orderNumber')}</span>
            <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)' }}>{order.orderNumber || order.id?.slice(0, 8)}</code>
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--tw-slate-600)', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>
            {t('cancelReqBack')}
          </button>
          <button type="button" onClick={onConfirm} disabled={busy}
            style={{ flex: 1.4, padding: '10px 14px', borderRadius: 10, border: 'none', background: '#dc2626', color: 'var(--text-inverse)', fontSize: 14, fontWeight: 700, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {busy ? <Loader size={15} className="spin" /> : <XCircle size={15} />} {t('cancelReqSubmit')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Confirmation modal for paying an order from wallet balance. Replaces the
 * native confirm() with a branded dialog showing the amount + balance math.
 */
function WalletPayModal({ order, walletBalance, paying, onConfirm, onClose }) {
  const t = useTranslations('buyerOrderDetail');
  const tc = useTranslations('common');
  const due = Number(order.amount) - Number(order.walletApplied || 0);
  const after = Math.max(0, Number(walletBalance) - due);
  const isProxy = isProxyProduct(order.package?.fulfillmentType);

  // Close on Escape for keyboard users.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !paying) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paying, onClose]);

  const row = (label, value, opts = {}) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '7px 0', fontSize: 13.5 }}>
      <span style={{ color: 'var(--text-tertiary)' }}>{label}</span>
      <span style={{ fontWeight: opts.strong ? 800 : 600, color: opts.color || 'var(--text-primary)', fontFamily: opts.mono ? 'var(--font-mono)' : 'inherit' }}>{value}</span>
    </div>
  );

  return (
    <div onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 500,
        background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{
          width: '100%', maxWidth: 430, background: 'var(--bg-card)', borderRadius: 18, overflow: 'hidden',
          boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)',
        }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: 'var(--tw-emerald-50)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 6px 16px -4px rgba(16,185,129,0.35)',
          }}>
            <Wallet size={22} color="#10b981" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>{t('wpEyebrow')}</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-primary)', marginTop: 1 }}>{t('wpTitle')}</div>
          </div>
          <button type="button" onClick={onClose} aria-label={tc('close')} disabled={paying}
            style={{ border: 'none', background: 'var(--bg-secondary)', color: 'var(--text-muted-strong)', cursor: paying ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>
            <X size={16} />
          </button>
        </div>

        {/* Breakdown */}
        <div style={{ margin: '16px 18px 0', padding: '6px 16px', background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.18)', borderRadius: 12 }}>
          {row(t('wpPackage'), order.package?.name || '-')}
          {row(t('wpOrderNo'), order.orderNumber || order.id?.slice(0, 8), { mono: true })}
          <div style={{ height: 1, background: 'rgba(16,185,129,0.18)', margin: '4px 0' }} />
          {row(t('wpDue'), formatPrice(due), { strong: true })}
          {row(t('wpBalanceNow'), formatPrice(walletBalance), { mono: true })}
          {row(t('wpBalanceAfter'), formatPrice(after), { mono: true, color: 'var(--tw-emerald-700)' })}
        </div>

        {/* Note */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '14px 18px 0', fontSize: 12.5, color: 'var(--text-muted-strong)', lineHeight: 1.5 }}>
          <CheckCircle2 size={15} color="#10b981" strokeWidth={2.2} style={{ flexShrink: 0, marginTop: 1 }} />
          <span>{isProxy ? t('wpNoteProxy') : t('wpNoteVps')}</span>
        </div>

        {/* Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 8, padding: 18 }}>
          <button type="button" onClick={onClose} disabled={paying}
            style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-muted-strong)', fontSize: 14, fontWeight: 600, cursor: paying ? 'not-allowed' : 'pointer' }}>
            {tc('cancel')}
          </button>
          <button type="button" onClick={onConfirm} disabled={paying}
            style={{
              padding: '12px 16px', borderRadius: 10, border: 'none',
              background: '#10b981', color: 'var(--text-inverse)', fontSize: 14.5, fontWeight: 700,
              cursor: paying ? 'not-allowed' : 'pointer', opacity: paying ? 0.7 : 1,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              boxShadow: '0 8px 20px -6px rgba(16,185,129,0.45)',
            }}>
            <Wallet size={16} strokeWidth={2.2} />
            {paying ? tc('processing') : t('wpPay', { amount: formatPrice(due) })}
          </button>
        </div>
      </div>
    </div>
  );
}

function CompleteOrderCard({ onComplete, completing }) {
  const t = useTranslations('buyerOrderDetail');
  const tc = useTranslations('common');
  return (
    <section className={od.card}>
      <div className={od.cardHead}>
        <h3 className={od.cardTitle}><ShieldCheck size={17} /> {t('completeCardTitle')}</h3>
      </div>
      <div className={od.cardBody}>
        <p style={{ fontSize: 13, color: 'var(--text-muted-strong)', margin: 0, lineHeight: 1.55 }}>
          {t.rich('completeCardDesc', { b: (c) => <strong>{c}</strong> })}
        </p>
        <button
          type="button"
          onClick={onComplete}
          disabled={completing}
          className="btn btn-secondary btn-sm"
          style={{ width: '100%', opacity: completing ? 0.7 : 1, cursor: completing ? 'not-allowed' : 'pointer' }}
        >
          <CheckCircle2 size={15} strokeWidth={2.2} />
          {completing ? tc('processing') : t('completeBtn')}
        </button>
      </div>
    </section>
  );
}

function DisputeSection({ order, disputes, showForm, onToggleForm, onOpened, addToast }) {
  const t = useTranslations('buyerOrderDetail');
  const activeOpen = disputes.find((d) =>
    !['RESOLVED_BUYER','RESOLVED_SELLER','RESOLVED_PARTIAL','RESOLVED_TIMEOUT','CANCELLED'].includes(d.status)
  );
  const canOpen = order.status === 'ACTIVE' && !activeOpen;

  return (
    <section className={od.card}>
      <div className={od.cardHead}>
        <h3 className={od.cardTitle}><Scale size={17} /> {t('disputeSectionTitle')}</h3>
      </div>
      <div className={od.cardBody} style={{ gap: 0 }}>

      {activeOpen && (
        <div style={{
          padding: 12, background: 'var(--tw-orange-50)', borderRadius: 8,
          marginBottom: 12, border: '1px solid var(--tw-orange-200)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>
                {activeOpen.disputeNumber || activeOpen.id.slice(0,8)} — <ReasonChip reason={activeOpen.reason} />
              </div>
              <DisputeStatusBadge status={activeOpen.status} />
            </div>
            <Link href={`/buyer/disputes/${activeOpen.disputeNumber || activeOpen.id}`} className="btn btn-primary btn-sm">
              {t('viewDetailArrow')}
            </Link>
          </div>
        </div>
      )}

      {disputes.filter((d) => d !== activeOpen).map((d) => (
        <div key={d.id} style={{
          padding: 10, background: 'var(--bg-primary)', borderRadius: 8,
          marginBottom: 8, border: '1px solid var(--border-color)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap',
        }}>
          <div>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
              {d.disputeNumber || d.id.slice(0,8)}
            </span>
            <span style={{ marginLeft: 10 }}><DisputeStatusBadge status={d.status} /></span>
            <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
              <ReasonChip reason={d.reason} />
            </span>
          </div>
          <Link href={`/buyer/disputes/${d.id}`} className="btn btn-secondary btn-sm">
            Detail
          </Link>
        </div>
      ))}

      {canOpen && !showForm && (
        <button onClick={onToggleForm} className="btn btn-sm"
          style={{ background: '#f97316', color: 'var(--text-inverse)', justifySelf: 'start' }}>
          {t('openNewDispute')}
        </button>
      )}

      {showForm && (
        <OpenDisputeForm
          orderId={order.id}
          onCancel={onToggleForm}
          onOpened={onOpened}
          addToast={addToast}
        />
      )}

      {!canOpen && !activeOpen && order.status === 'ACTIVE' && (
        <p style={{ color: '#94a3b8', fontSize: 13, margin: 0 }}>
          {t('disputeWindowHint')}
        </p>
      )}
      </div>
    </section>
  );
}

const REASONS = [
  { key: 'DOWNTIME', labelKey: 'reasonDowntimeLabel', hintKey: 'reasonDowntimeHint' },
  { key: 'PERFORMANCE', labelKey: 'reasonPerformanceLabel', hintKey: 'reasonPerformanceHint' },
  { key: 'SPEC_MISMATCH', labelKey: 'reasonSpecLabel', hintKey: 'reasonSpecHint' },
  { key: 'FRAUD', labelKey: 'reasonFraudLabel', hintKey: 'reasonFraudHint' },
  { key: 'OTHER', labelKey: 'reasonOtherLabel', hintKey: 'reasonOtherHint' },
];

function OpenDisputeForm({ orderId, onCancel, onOpened, addToast }) {
  const t = useTranslations('buyerOrderDetail');
  const tc = useTranslations('common');
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!reason) { addToast(t('selectCategory'), 'error'); return; }
    if (description.trim().length < 10) {
      addToast(t('descMin10'), 'error'); return;
    }
    setSubmitting(true);
    try {
      const r = await api.post(`/api/buyer/orders/${orderId}/dispute`, { reason, description });
      onOpened(r.dispute);
    } catch (e) {
      addToast(e.message || t('disputeOpenError'), 'error');
    } finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={submit} style={{
      padding: 14, background: 'var(--tw-amber-50)', borderRadius: 8,
      border: '1px solid var(--tw-amber-200)', marginTop: 8,
    }}>
      <div style={{ marginBottom: 10, fontSize: 13, color: 'var(--tw-yellow-800)' }}>
        <AlertTriangle size={14} strokeWidth={2} style={{ verticalAlign: -2, marginRight: 4 }} /> {t.rich('disputeThrottleWarn', { b: (c) => <strong>{c}</strong> })}
      </div>
      <div style={{ marginBottom: 12 }}>
        <label className="form-label" style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
          {t('disputeCategoryLabel')}
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 6 }}>
          {REASONS.map((r) => (
            <label key={r.key} style={{
              display: 'flex', alignItems: 'flex-start', gap: 8,
              padding: '8px 10px', borderRadius: 6, cursor: 'pointer',
              background: reason === r.key ? 'var(--tw-amber-100)' : 'var(--bg-card)',
              border: `1px solid ${reason === r.key ? '#f59e0b' : 'var(--border-color)'}`,
            }}>
              <input type="radio" name="reason" checked={reason === r.key}
                onChange={() => setReason(r.key)} style={{ marginTop: 3 }} />
              <div style={{ fontSize: 12 }}>
                <div style={{ fontWeight: 600 }}>{t(r.labelKey)}</div>
                <div style={{ color: 'var(--text-tertiary)' }}>{t(r.hintKey)}</div>
              </div>
            </label>
          ))}
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <label className="form-label" style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
          {t('disputeDescLabel')}
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          placeholder={t('disputeDescPlaceholder')}
          className="form-input"
          style={{ width: '100%', resize: 'vertical', fontFamily: 'inherit', fontSize: 13 }}
        />
        <div style={{ fontSize: 11, color: '#94a3b8', textAlign: 'right' }}>{t('charsCount', { n: description.length })}</div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" className="btn btn-sm" disabled={submitting}
          style={{ background: '#f97316', color: 'var(--text-inverse)' }}>
          {submitting ? t('opening') : t('openDisputeBtn')}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-secondary btn-sm">
          {tc('cancel')}
        </button>
      </div>
    </form>
  );
}

// One credential row of the manual access card; `secret` values stay masked until `show`.
function AccessRow({ label, value, mono, secret, show }) {
  return (
    <tr>
      <td style={{ fontWeight: 600 }}>{label}</td>
      <td style={{ fontFamily: mono ? 'var(--font-mono)' : undefined }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {secret && !show ? '••••••••' : (value || '—')}
          {value && (
            <button onClick={() => { try { navigator.clipboard.writeText(value); } catch { /* ignore */ } }} aria-label="Copy" style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)', borderRadius: 4, padding: '3px 6px', cursor: 'pointer', display: 'inline-flex', color: 'var(--text-muted-strong)' }}><Copy size={12} /></button>
          )}
        </span>
      </td>
    </tr>
  );
}

// Manual VPS access card — shown for MANUAL packages once the seller delivers
// the credentials. Before delivery it shows a "waiting" state.
function ManualAccessCard({ delivery, status }) {
  const t = useTranslations('buyerOrderDetail');
  const [show, setShow] = useState(false);

  if (!delivery) {
    return (
      <div style={{ padding: '16px 20px', background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 16 }}>
        <h3 className={od.cardTitle} style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}><KeyRound size={17} /> {t('manualAccessTitle')}</h3>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--tw-amber-800)' }}>
          {status === 'PENDING_PAYMENT' ? t('manualWaitPending') : t('manualWaitDelivery')}
        </p>
      </div>
    );
  }

  return (
    <div className={`${od.card} ${od.cardPad}`}>
      <h3 className={od.cardTitle} style={{ marginBottom: '0.75rem' }}>
        <KeyRound size={17} /> {t('vpsAccessTitle')}
        {delivery.password && (
          <button onClick={() => setShow((s) => !s)} style={{ marginLeft: 'auto', border: '1px solid var(--border-color)', background: 'var(--bg-card)', borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer' }}>
            {show ? t('hidePassword') : t('showPassword')}
          </button>
        )}
      </h3>
      <table className={styles.table}>
        <tbody>
          <AccessRow label="IP / Host" value={delivery.ipAddress} mono />
          {delivery.port != null && <AccessRow label="Port" value={String(delivery.port)} mono />}
          <AccessRow label="Username" value={delivery.username} mono />
          <AccessRow label="Password" value={delivery.password} mono secret show={show} />
        </tbody>
      </table>
      {delivery.accessNotes && (
        <div style={{ marginTop: 10, padding: 12, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 13, whiteSpace: 'pre-wrap' }}>
          <strong>{t('sellerNotes')}</strong>{'\n'}{delivery.accessNotes}
        </div>
      )}
    </div>
  );
}

/**
 * 711Proxy delivery card (PROXY_711 orders only).
 *
 * Unlike the 9proxy card below there is NO credential to show: the quota is
 * assigned into the buyer's OWN 711Proxy account. So this card's real job is to
 * tell them what state their order is in and — when the order is parked in
 * AWAITING_MEMBER — let them unblock it themselves by claiming their 711Proxy
 * email, because in that state THEY are the blocker, not us.
 *
 * Self-contained on purpose: it keeps its own copy of the member-link state and
 * re-reads only `/api/buyer/proxy711/member-link` after a claim, so it never has
 * to reach back into the page's order fetch (which lives in an inline effect).
 */
function Proxy711Card({ info, orderId }) {
  const t = useTranslations('buyerOrderDetail');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  const [link, setLink] = useState(info?.memberLink || null);
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  if (!info) return null;

  const invite = info.invite || {};
  const st = info.status;
  const cd = info.cdkey || null;
  const needsMember = st === 'AWAITING_MEMBER' || (link && link.status === 'REJECTED');
  const verified = link && link.status === 'VERIFIED';

  const TONE = {
    RESERVED: ['#f1f5f9', '#475569'],
    AWAITING_MEMBER: ['var(--tw-amber-100)', 'var(--tw-amber-800)'],
    ASSIGNING: ['var(--tw-sky-100)', 'var(--tw-sky-800)'],
    ASSIGNED: ['var(--tw-sky-100)', 'var(--tw-sky-800)'],
    COMPLETED: ['var(--tw-green-100)', 'var(--tw-green-800)'],
    FAILED: ['var(--tw-red-100)', 'var(--tw-red-800)'],
    REFUNDED: ['#f1f5f9', '#475569'],
  };
  const [bg, fg] = TONE[st] || ['#f1f5f9', '#475569'];
  const label = TONE[st] ? t(`p711St_${st}`) : (st || '-');

  async function claim(e) {
    e.preventDefault();
    if (!email.trim()) return addToast(t('p711EmailRequired'), 'error');
    setSaving(true);
    try {
      const r = await api.post('/api/buyer/proxy711/member-link', { memberEmail: email.trim() });
      setLink(r.link);
      setEmail('');
      addToast(t('p711EmailSent'), 'success');
    } catch (err) {
      addToast(err.message || t('p711EmailFailed'), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 16, overflow: 'hidden', boxShadow: 'var(--shadow-xs)' }}>
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 13.5 }}>{t('p711Title')}</strong>
        <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 9px', borderRadius: 999, background: bg, color: fg }}>{label}</span>
      </div>

      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: 'var(--text-tertiary)' }}>{t('p711Qty')}</span>
          <strong>{info.qty != null ? `${info.qty} ${info.unit || ''}` : '-'}</strong>
        </div>
        {verified && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-tertiary)' }}>{t('p711Account')}</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{link.memberEmail}</span>
          </div>
        )}
        {info.expiresAt && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--text-tertiary)' }}>{t('p711ValidUntil')}</span>
            <strong>{new Date(info.expiresAt).toLocaleDateString('id-ID')}</strong>
          </div>
        )}

        {/* CDKey path: the code IS the product. Show it prominently once delivered. */}
        {cd && cd.code && (
          <div style={{ background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-300)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--tw-green-800)', fontWeight: 700 }}>{t('p711YourCdkey')}</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <code style={{ flex: '1 1 200px', fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, background: 'var(--bg-card)', border: '1px solid var(--tw-green-200)', borderRadius: 8, padding: '8px 10px', wordBreak: 'break-all' }}>{cd.code}</code>
              <button className="btn btn-secondary btn-sm" onClick={() => { navigator.clipboard?.writeText(cd.code); addToast(t('p711Copied'), 'success'); }}>{t('p711Copy')}</button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--tw-green-800)', lineHeight: 1.55 }}>
              {t.rich('p711RedeemNote', { qty: cd.qty, unit: cd.unit, a: (c) => <a href="https://www.711proxy.com" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{c}</a> })}
            </div>
          </div>
        )}

        {/* Redeem + usage tutorial — shown once the CDKey is in hand. */}
        {cd && cd.code && (
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>{t('p711HowTo')}</div>
            <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, fontSize: 12.5, color: 'var(--text-muted-strong)', lineHeight: 1.55 }}>
              <li>{t.rich('p711Step1', { a: (c) => <a href="https://711proxy.com" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{c}</a> })}</li>
              <li>{t.rich('p711Step2', { a: (c) => <a href="https://dashboard.711proxy.com/residential-proxies-ip" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{c}</a> })}</li>
              <li>{t.rich('p711Step3', { a: (c) => <a href="https://www.youtube.com/watch?v=FSQGa6UxVVo" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{c}</a> })}</li>
            </ol>
          </div>
        )}

        {st === 'COMPLETED' && !cd?.code && (
          <p style={{ margin: 0, color: 'var(--tw-green-800)', lineHeight: 1.55 }}>
            {t.rich('p711Completed', { a: (c) => <a href="https://www.711proxy.com" target="_blank" rel="noreferrer noopener" style={{ color: 'var(--accent-primary)', fontWeight: 700 }}>{c}</a> })}
          </p>
        )}

        {(st === 'ASSIGNING' || st === 'ASSIGNED') && (
          <p style={{ margin: 0, color: 'var(--text-muted-strong)', lineHeight: 1.55 }}>
            {t.rich('p711Assigning', { hours: info.slaHours, b: (c) => <strong>{c}</strong> })}
          </p>
        )}

        {/* The buyer is the blocker here — give them the fix inline. */}
        {needsMember && (
          <div style={{ background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ color: 'var(--tw-amber-900)', lineHeight: 1.55 }}>
              {t.rich('p711Held', { b: (c) => <strong>{c}</strong> })}
              {link?.status === 'REJECTED' && link?.rejectedReason ? t('p711AdminNote', { reason: link.rejectedReason }) : ''}
            </div>
            {invite.signupUrl && (
              <a href={invite.signupUrl} target="_blank" rel="noreferrer noopener" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
                {t('p711NoAccount')}
              </a>
            )}
            <form onSubmit={claim} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <label style={{ flex: '1 1 220px', fontSize: 12 }}>
                {t('p711EmailLabel')}
                <input type="email" className="form-input" value={email} placeholder={t('p711EmailPh')}
                  onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? tc('saving') : t('p711Connect')}
              </button>
            </form>
          </div>
        )}

        {link && link.status === 'CLAIMED' && !needsMember && (
          <p style={{ margin: 0, color: 'var(--tw-amber-800)' }}>
            {t.rich('p711Pending', { email: link.memberEmail, b: (c) => <strong>{c}</strong> })}
          </p>
        )}

        {info.lastError && st === 'FAILED' && (
          <p style={{ margin: 0, color: 'var(--tw-red-800)' }}>{info.lastError}</p>
        )}
      </div>
    </div>
  );
}

// Proxy share-code card — shown for PROXY_9PROXY packages. Displays the 9proxy
// share code once the fulfiller worker has delivered it; otherwise a friendly
// "being prepared" state (the worker usually delivers within seconds).
// Official 9proxy client downloads, grouped: common apps (icon tiles) + Linux
// packages (compact chips). URLs are the vendor CDN's latest installers.
const NINE_PROXY_DOWNLOADS = {
  apps: [
    { label: 'Android', sub: 'APK', Icon: Smartphone, url: 'https://static.9proxy-cdn.net/download/install/android/9proxy-hub-lite-v1-0-1.apk?t=1782373276610' },
    { label: 'Windows', sub: '.exe', Icon: Monitor, url: 'https://static.9proxy-cdn.net/download/latest/windows/9proxy-windows-installer.exe' },
    { label: 'macOS', sub: '.pkg', Icon: Apple, url: 'https://static.9proxy-cdn.net/download/latest/macos/9proxy-macos.pkg' },
  ],
  linux: [
    { label: 'Debian/Ubuntu', sub: '.deb · amd64', url: 'https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-debian-amd64.deb' },
    { label: 'Debian/Ubuntu', sub: '.deb · i386', url: 'https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-debian-i386.deb' },
    { label: 'RedHat/Fedora', sub: '.rpm · amd64', url: 'https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-redhat-amd64.rpm' },
    { label: 'RedHat/Fedora', sub: '.rpm · i386', url: 'https://static.9proxy-cdn.net/download/latest/linux/9proxy-linux-redhat-i386.rpm' },
  ],
};

// Pick a platform icon for an admin-managed proxy app from its file name / URL.
function proxyAppIcon(app) {
  const s = `${app.originalName || ''} ${app.downloadUrl || ''}`.toLowerCase();
  if (/\.apk|android/.test(s)) return Smartphone;
  if (/\.exe|\.msi|windows/.test(s)) return Monitor;
  if (/\.dmg|\.pkg|macos|mac-/.test(s)) return Apple;
  return Download;
}

function ProxyCodeCard({ delivery, status, apps = [] }) {
  const t = useTranslations('buyerOrderDetail');
  const [copied, setCopied] = useState(false);
  function copy(v) {
    try { navigator.clipboard.writeText(v); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }

  const delivered = delivery && delivery.status === 'DELIVERED' && delivery.code;

  if (!delivered) {
    const waiting = status === 'PENDING_PAYMENT' ? t('proxyWaitPending') : t('proxyWaitPrep');
    return (
      <div style={{ background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)', borderRadius: 16, padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}>
          <div style={{
            width: 46, height: 46, borderRadius: 12, background: 'var(--bg-card)', border: '1px solid var(--tw-amber-200)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <KeyRound size={22} strokeWidth={2} color="#b45309" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--tw-amber-800)' }}>{t('proxyCodeTitle')}</div>
            <div style={{ fontSize: 13, color: 'var(--tw-amber-700)', opacity: 0.85 }}>9proxy</div>
          </div>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--tw-amber-800)', lineHeight: 1.6 }}>{waiting}</p>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '10px 13px',
          background: 'var(--bg-card)', border: '1px solid var(--tw-amber-100)', borderRadius: 10, fontSize: 12.5, color: 'var(--tw-amber-800)',
        }}>
          <Sparkles size={15} strokeWidth={2} color="#d97706" style={{ flexShrink: 0 }} />
          {t('autoDelivery')}
        </div>
      </div>
    );
  }

  return (
    <div className={`${od.card} ${od.cardPad}`}>
      <h3 className={od.cardTitle} style={{ marginBottom: '0.75rem' }}>
        <Globe size={17} /> {t('proxyCode9proxy')}
        <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 600, color: 'var(--accent-primary)' }}>{delivery.numberOfIps} IP</span>
      </h3>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-line)', borderRadius: 10 }}>
        <code style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', wordBreak: 'break-all', flex: 1 }}>{delivery.code}</code>
        <button onClick={() => copy(delivery.code)} className="btn btn-primary btn-sm" style={{ whiteSpace: 'nowrap' }}>
          {copied ? <><Check size={13} style={{ verticalAlign: -2 }} /> {t('copied')}</> : t('copy')}
        </button>
      </div>
      <div style={{ marginTop: 10, padding: 12, background: 'var(--bg-primary)', borderRadius: 8, fontSize: 13, color: 'var(--tw-slate-600)', lineHeight: 1.6 }}>
        <strong>{t('howToUse')}</strong>
        <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          <li>{t.rich('proxyStep1', { a: (c) => <a href="https://9proxy.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{c}</a> })}</li>
          <li>{t.rich('proxyStep2', { b: (c) => <strong>{c}</strong> })}</li>
          <li>{t.rich('proxyStep3', { b: (c) => <strong>{c}</strong>, n: delivery.numberOfIps })}</li>
        </ol>
      </div>

      {/* Download the 9proxy client — common apps as icon tiles + Linux chips. */}
      <div style={{ marginTop: 10, padding: 14, background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Download size={15} color="#0d9488" /> {t('proxyDownloadTitle')}
        </div>
        <p style={{ fontSize: 12, color: '#94a3b8', margin: '4px 0 12px', lineHeight: 1.5 }}>{t('proxyDownloadDesc')}</p>

        {apps.length > 0 ? (
          /* Admin-managed proxy apps (uploaded .exe/.apk or pasted URLs). */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {apps.map((a) => {
              const Icon = proxyAppIcon(a);
              return (
                <a key={a.id} href={a.downloadUrl} {...(a.isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : { download: true })}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <Icon size={18} color="#0d9488" strokeWidth={2} style={{ flexShrink: 0 }} />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{a.label}</span>
                    {a.description && <span style={{ display: 'block', fontSize: 11.5, color: '#94a3b8' }}>{a.description}</span>}
                  </span>
                  <Download size={14} color="#94a3b8" style={{ flexShrink: 0 }} />
                </a>
              );
            })}
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {NINE_PROXY_DOWNLOADS.apps.map(({ label, sub, Icon, url }) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, padding: '12px 8px', borderRadius: 10, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', textDecoration: 'none', color: 'var(--text-primary)' }}>
                  <Icon size={20} color="#0d9488" strokeWidth={2} />
                  <span style={{ fontSize: 12.5, fontWeight: 700 }}>{label}</span>
                  <span style={{ fontSize: 10.5, color: '#94a3b8' }}>{sub}</span>
                </a>
              ))}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, margin: '12px 0 6px', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Terminal size={12} /> Linux
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {NINE_PROXY_DOWNLOADS.linux.map(({ label, sub, url }) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 11px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', textDecoration: 'none', fontSize: 12, color: 'var(--text-secondary)' }}>
                  <Download size={12} color="#0d9488" />
                  <span style={{ fontWeight: 600 }}>{label}</span>
                  <span style={{ color: '#94a3b8' }}>{sub}</span>
                </a>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Seller promotion and bonus time frozen on this order at checkout (nothing to do — just shown).
function OrderPromoNote({ order }) {
  const tp = useTranslations('promo');
  const promo = Number(order.promoDiscount || 0);
  const bonus = order.specSnapshot?.bonus || null;
  if (!(promo > 0) && !bonus) return null;
  return (
    <div style={{ marginTop: 14, padding: '10px 12px', borderRadius: 10, background: 'var(--tint-accent-bg)', border: '1px solid var(--tint-accent-bd)', color: 'var(--tint-accent-fg)', fontSize: 12.5, lineHeight: 1.55 }}>
      {promo > 0 && <div><b>{tp('promoRow', { name: order.specSnapshot?.promo?.name || tp('discount') })}</b> −{formatPrice(promo)}</div>}
      {bonus && <div><b>{tp('bonusRow')}:</b> {tp('bonusRowValue', { bonus: bonusText(tp, bonus) })}</div>}
      <div style={{ opacity: 0.85, marginTop: 2 }}>
        {tp(order.specSnapshot?.promo?.discountDuration === 'RECURRING' ? 'recurringPeriodNote' : 'firstPeriodNote')}
        {order.specSnapshot?.promo?.discountDuration === 'RECURRING' && Number(order.discountAmount) > 0 && <> {tp('voucherFirstPeriodNote')}</>}
        {order.specSnapshot?.promo?.discountDuration === 'RECURRING' && bonus && <> {tp('bonusFirstPeriodNote')}</>}
      </div>
    </div>
  );
}

// Promo code applier for a pending order. Shows an input + "Terapkan" when no
// coupon is applied, or an "applied" chip with the discount + a remove button
// when one is. Hits the buyer coupon endpoints, then onChanged() to re-pull the
// order so the pay total updates in place.
function PromoCodeBox({ order, onChanged }) {
  const t = useTranslations('buyerOrderDetail');
  const promoErr = usePromoErrorText();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const applied = order.couponCode;
  const discount = Number(order.discountAmount || 0);
  const orderRef = order.orderNumber || order.id;

  async function apply(e) {
    e?.preventDefault?.();
    const c = code.trim();
    if (!c || busy) return;
    setBusy(true); setErr('');
    try {
      await api.post(`/api/buyer/orders/${orderRef}/coupon`, { code: c });
      setCode('');
      await onChanged?.();
    } catch (e2) {
      setErr(e2.code ? promoErr(e2.code, e2.message || t('promoInvalid'), { amount: formatPrice(e2.data?.minOrderAmount || 0) }) : (e2.message || t('promoInvalid')));
    } finally { setBusy(false); }
  }

  async function remove() {
    if (busy) return;
    setBusy(true); setErr('');
    try {
      await api.delete(`/api/buyer/orders/${orderRef}/coupon`);
      await onChanged?.();
    } catch (e2) {
      setErr(e2.message || t('promoRemoveFailed'));
    } finally { setBusy(false); }
  }

  if (applied) {
    return (
      <div style={{ marginTop: 16, padding: '12px 14px', borderRadius: 10, background: 'var(--tw-green-50)', border: '1px solid var(--tw-green-200)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 800, color: 'var(--tw-emerald-700)' }}>
            <Tag size={15} strokeWidth={2.4} /> {applied}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--tw-green-700)', fontWeight: 600 }}>−{formatPrice(discount)}</span>
          <button type="button" onClick={remove} disabled={busy} title={t('promoRemoveTitle')}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 7, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-tertiary)', fontSize: 12, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>
            <X size={13} /> {t('promoRemove')}
          </button>
        </div>
        {err && <p style={{ color: 'var(--tw-red-600)', fontSize: 12, margin: '8px 0 0' }}>{err}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={apply} style={{ marginTop: 16 }}>
      <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 7 }}>{t('promoLabel')}</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Tag size={15} strokeWidth={2} color="#94a3b8" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
          <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(''); }}
            placeholder={t('promoPh')} autoCapitalize="characters" spellCheck={false}
            style={{ width: '100%', padding: '10px 12px 10px 34px', borderRadius: 9, border: '1.5px solid var(--border-color)', fontSize: 14, fontWeight: 600, letterSpacing: '0.03em', textTransform: 'uppercase', outline: 'none', boxSizing: 'border-box' }} />
        </div>
        <button type="submit" disabled={busy || !code.trim()}
          style={{ flexShrink: 0, padding: '10px 16px', borderRadius: 9, border: 'none', background: (busy || !code.trim()) ? '#94a3b8' : '#0f172a', color: 'var(--text-inverse)', fontSize: 13.5, fontWeight: 700, cursor: (busy || !code.trim()) ? 'not-allowed' : 'pointer' }}>
          {busy ? '…' : t('promoApply')}
        </button>
      </div>
      {err && <p style={{ color: 'var(--tw-red-600)', fontSize: 12, margin: '8px 0 0' }}>{err}</p>}
    </form>
  );
}

// Pending-payment card: gateway picker + pay button + cancel + countdown. Sits at the
// top of the aside (and first on narrow screens) while the order awaits payment.
function PendingPaymentCard({ order, orderExpiryHours, now, gateways, gateway, setGateway, channel, setChannel, payError, paying, onPay, walletBalance = 0, payingWallet, onPayWallet, cancelling, onCancel, onCouponChanged, confirmingFree, onConfirmFree }) {
  const t = useTranslations('buyerOrderDetail');
  const tc = useTranslations('common');
  const cd = computeCountdown(order, orderExpiryHours, now, t);
  const due = Number(order.amount) - Number(order.walletApplied || 0);
  const payDisabled = paying || !gateway || cd.expired;
  // Wallet is only offered when the balance covers the full remaining due.
  const canPayWallet = Number(walletBalance) >= due && due > 0 && !cd.expired;
  // A voucher covered the whole price: nothing to pay, the buyer only confirms.
  const isFree = due <= 0 && order.billingMode !== 'HOURLY';
  return (
    <div className={`${od.card} ${od.cardPad}`}>
      {/* Eyebrow + amount with a countdown chip in the corner. */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-tertiary)', marginBottom: 6 }}>{Number(order.walletApplied || 0) > 0 ? t('payRemaining') : t('payDueLabel')}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{formatPrice(due)}</div>
          {Number(order.walletApplied || 0) > 0 && (
            <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 6, lineHeight: 1.45 }}>
              {t('payBreakdown', { total: formatPrice(Number(order.amount)), wallet: formatPrice(Number(order.walletApplied)) })}
            </div>
          )}
        </div>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0,
          padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 700,
          background: cd.expired ? 'var(--tw-red-100)' : cd.urgent ? 'var(--tw-amber-100)' : 'var(--tw-blue-50)',
          color: cd.expired ? 'var(--tw-red-800)' : cd.urgent ? 'var(--tw-amber-800)' : 'var(--tw-blue-800)',
        }}><Clock size={13} strokeWidth={2.2} />{cd.text}</span>
      </div>

      {/* Seller promotion already in the price + bonus time (frozen at checkout). */}
      <OrderPromoNote order={order} />

      {/* Promo code — apply/remove a coupon against this pending order. Updates
          order.amount so the pay total below follows automatically. */}
      <PromoCodeBox order={order} onChanged={onCouponChanged} />

      {isFree ? (
        <div style={{ marginTop: 16, padding: '14px 15px', borderRadius: 12, background: 'var(--status-paid-bg)', border: '1px solid var(--status-paid-bd)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 800, color: 'var(--status-paid-fg)' }}>
            <Gift size={17} strokeWidth={2.2} /> {t('freeTitle')}
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 13, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
            {order.couponCode ? t('freeBody', { code: order.couponCode }) : t('freeBodyNoCode')}
          </p>
          {payError && <p style={{ color: 'var(--tw-red-600)', fontSize: 13, margin: '10px 0 0' }}>{payError}</p>}
          <button type="button" className="odPayBtn" disabled={confirmingFree || cd.expired} onClick={onConfirmFree}
            style={{
              width: '100%', marginTop: 14, padding: '14px 18px', borderRadius: 10, border: 'none',
              background: 'var(--accent-primary)', color: 'var(--text-inverse)', fontSize: 15, fontWeight: 700,
              cursor: (confirmingFree || cd.expired) ? 'not-allowed' : 'pointer', opacity: (confirmingFree || cd.expired) ? 0.65 : 1,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }}>
            <CheckCircle2 size={17} strokeWidth={2.2} />
            {confirmingFree ? tc('processing') : cd.expired ? t('deadlinePassed') : t('freeConfirm')}
          </button>
        </div>
      ) : gateways.length === 0 ? (
        <p style={{ marginTop: 16, color: 'var(--text-muted)' }}>{t('noGateways')}</p>
      ) : (
        <>
          <div style={{ fontSize: 13.5, color: 'var(--text-tertiary)', margin: '18px 0 10px' }}>{t('selectPaymentMethod')}</div>
          <div style={{ display: 'grid', gap: 10 }}>
            {gateways.map((g) => {
              const selected = gateway === g.id;
              return (
                <label key={g.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '13px 15px', cursor: 'pointer',
                  borderRadius: 12, border: `1.5px solid ${selected ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                  background: selected ? 'var(--tint-accent-bg)' : 'var(--bg-card)', transition: 'border-color .15s, background .15s',
                }}>
                  <input type="radio" name="gateway" value={g.id} checked={selected}
                    onChange={(e) => setGateway(e.target.value)}
                    style={{ position: 'absolute', opacity: 0, width: 0, height: 0 }} />
                  <span aria-hidden="true" style={{
                    width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                    border: `2px solid ${selected ? 'var(--accent-primary)' : 'var(--border-color-hover)'}`,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    {selected && <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent-primary)' }} />}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{g.name}</span>
                    <span style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginTop: 1 }}>{gatewaySub(g, t)}</span>
                  </span>
                  <ShieldCheck size={18} strokeWidth={2} color={selected ? '#0d9488' : '#cbd5e1'} style={{ flexShrink: 0 }} />
                </label>
              );
            })}
          </div>
          {gateway === 'ipaymu' && <div style={{ marginTop: 14 }}><ChannelPicker amount={due} value={channel} onChange={setChannel} /></div>}
          {due < VA_MIN_AMOUNT && (
            <div style={{
              display: 'flex', gap: 9, alignItems: 'flex-start',
              marginTop: 14, padding: '11px 13px', borderRadius: 10,
              background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)',
            }}>
              <AlertTriangle size={16} strokeWidth={2.2} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 12.5, color: 'var(--tw-amber-800)', lineHeight: 1.5 }}>
                {t.rich('vaWarn', { b: (c) => <strong>{c}</strong> })}
              </span>
            </div>
          )}
          {payError && <p style={{ color: 'var(--tw-red-600)', fontSize: 13, margin: '12px 0 0' }}>{payError}</p>}
          <button type="button" className="odPayBtn" disabled={payDisabled} onClick={onPay}
            style={{
              width: '100%', marginTop: 16, padding: '14px 18px', borderRadius: 10, border: 'none',
              background: 'var(--accent-primary)', color: 'var(--text-inverse)', fontSize: 15, fontWeight: 700,
              cursor: payDisabled ? 'not-allowed' : 'pointer', opacity: payDisabled ? 0.65 : 1,
              transition: 'background .15s',
            }}>
            {paying ? tc('processing') : cd.expired ? t('deadlinePassed') : t('payAmount', { amount: formatPrice(due) })}
          </button>

          {/* Pay instantly from wallet — no gateway needed. Shown when the
              balance covers the full remaining due. */}
          {canPayWallet ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 4px' }}>
                <span style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
                <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>{t('orDivider')}</span>
                <span style={{ flex: 1, height: 1, background: 'var(--border-color)' }} />
              </div>
              <button type="button" disabled={payingWallet} onClick={onPayWallet}
                style={{
                  width: '100%', marginTop: 8, padding: '13px 18px', borderRadius: 10,
                  border: '1.5px solid #10b981', background: payingWallet ? 'var(--tw-emerald-50)' : 'var(--bg-card)',
                  color: 'var(--tw-emerald-700)', fontSize: 14.5, fontWeight: 700,
                  cursor: payingWallet ? 'not-allowed' : 'pointer',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                }}>
                <Wallet size={17} strokeWidth={2} />
                {payingWallet ? tc('processing') : t('wpPayButton', { amount: formatPrice(due) })}
              </button>
              <p style={{ fontSize: 11.5, color: '#94a3b8', textAlign: 'center', margin: '8px 0 0' }}>
                {t('wpBalanceHint', { amount: formatPrice(walletBalance) })}
              </p>
            </>
          ) : due > 0 && Number(walletBalance) > 0 && (
            <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', margin: '12px 0 0' }}>
              {t('wpNotEnough', { amount: formatPrice(walletBalance) })}{' '}
              <Link href="/buyer/wallet" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{t('wpTopUp')}</Link>
            </p>
          )}
          {order.paymentInvoiceUrl && (
            <a href={order.paymentInvoiceUrl} target="_blank" rel="noreferrer"
              style={{ display: 'block', textAlign: 'center', marginTop: 10, fontSize: 13, color: 'var(--accent-primary)', fontWeight: 600 }}>
              {t('continueInvoice')}
            </a>
          )}
        </>
      )}

      <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--bg-secondary)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" onClick={onCancel} disabled={cancelling} className="odCancelBtn"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', borderRadius: 8,
            background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-muted-strong)',
            cursor: cancelling ? 'not-allowed' : 'pointer', fontSize: 13, fontWeight: 600, flexShrink: 0,
          }}>
          <X size={15} /> {cancelling ? t('cancelling2') : t('cancelOrderBtn')}
        </button>
        <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: '#94a3b8', lineHeight: 1.4 }}>
          {Number(order.walletApplied || 0) > 0
            ? t('walletRefundNote', { amount: Number(order.walletApplied).toLocaleString('id-ID') })
            : t('stockReturnNote')}
        </span>
      </div>
    </div>
  );
}
