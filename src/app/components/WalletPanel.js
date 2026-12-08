'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Wallet, ArrowDownToLine, ShoppingCart, RotateCcw, Gift, AlertTriangle,
  Plus, ShieldCheck, TrendingUp, FileText, ReceiptText, QrCode, Landmark, CreditCard, Zap,
  RefreshCw, Clock, ArrowUpRight, ArrowDownRight, Globe, Bitcoin, Server, Lock, Share2,
} from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';
import ResponsiveTable from './ResponsiveTable';
import { ListSkeleton } from './Skeleton';
import QrPayModal from './QrPayModal';
import styles from './dashboard.module.css';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// Virtual Account channels reject < Rp 10.000 — warn the user to pick QRIS/e-wallet.
const VA_MIN_AMOUNT = 10000;

// Per-transaction-type presentation for the ledger.
const TX_META = {
  WITHDRAWAL: { labelKey: 'txWithdrawal', Icon: ArrowUpRight, color: 'var(--tw-amber-700)', sign: '−' },
  WITHDRAWAL_REFUND: { labelKey: 'txWithdrawalRefund', Icon: RotateCcw, color: '#0d9488', sign: '+' },
  TOPUP:   { labelKey: 'txTopup',   Icon: ArrowDownToLine, color: '#0d9488', sign: '+' },
  PAYMENT: { labelKey: 'txPayment', Icon: ShoppingCart,    color: 'var(--tw-amber-700)', sign: '−' },
  REFUND:  { labelKey: 'txRefund',  Icon: RotateCcw,       color: '#0d9488', sign: '+' },
  BONUS:   { labelKey: 'txBonus',   Icon: Gift,            color: 'var(--tw-violet-600)', sign: '+' },
  // Affiliate commission credited when the referred order's funds were released.
  AFFILIATE_COMMISSION: { labelKey: 'txAffiliate', Icon: Share2, color: '#0d9488', sign: '+' },
  // Hourly Hetzner usage — debited from the wallet directly (no Transaction row),
  // merged into the ledger by the API as read-only synthetic rows.
  USAGE:   { labelKey: 'txUsage',   Icon: Server,          color: 'var(--tw-amber-700)', sign: '−' },
};

const STATUS_BADGE = {
  SUCCESS: { labelKey: 'statusSuccess', bg: 'var(--tw-emerald-50)', fg: 'var(--tw-emerald-800)', dot: '#10b981' },
  PENDING: { labelKey: 'statusPending', bg: 'var(--tw-amber-50)', fg: 'var(--tw-amber-800)', dot: '#f59e0b' },
  FAILED:  { labelKey: 'statusFailed',  bg: 'var(--tw-red-50)', fg: 'var(--tw-red-800)', dot: '#ef4444' },
};

// Ledger filter chips — pure presentation over the already-loaded page.
const TX_FILTERS = [
  { id: 'all',    labelKey: 'filterAll',   types: null },
  { id: 'withdrawal', labelKey: 'txWithdrawal', types: ['WITHDRAWAL', 'WITHDRAWAL_REFUND'] },
  { id: 'topup',  labelKey: 'txTopup',     types: ['TOPUP'] },
  { id: 'spend',  labelKey: 'filterSpend', types: ['PAYMENT', 'USAGE'] },
  { id: 'refund', labelKey: 'txRefund',    types: ['REFUND', 'BONUS', 'AFFILIATE_COMMISSION'] },
];

const QUICK_AMOUNTS = [20000, 50000, 100000, 250000, 500000, 1000000];

// Month-over-month trend chip. `goodWhenUp` flips the color semantics: for
// top-ups an increase is good (green); for spending an increase is bad (red).
// Renders nothing when there's no prior-month baseline (pct == null).
function TrendBadge({ pct, goodWhenUp = true }) {
  const t = useTranslations('wallet');
  if (pct == null) return null;
  if (pct === 'new') {
    return (
      <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--tint-accent-fg-soft)', background: 'var(--tint-accent-bd)', padding: '2px 8px', borderRadius: 999 }}>
        {t('badgeNew')}
      </span>
    );
  }
  const up = pct > 0;
  const good = up === goodWhenUp;
  const flat = pct === 0;
  const color = flat ? '#94a3b8' : good ? 'var(--status-paid-fg)' : 'var(--status-unpaid-fg)';
  const bg = flat ? 'var(--tw-slate-100)' : good ? 'var(--tw-emerald-50)' : 'var(--tw-red-50)';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 11, fontWeight: 700, color, background: bg, padding: '2px 7px', borderRadius: 999 }}>
      {!flat && (up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />)}
      {up ? '+' : ''}{pct}%
    </span>
  );
}

// White info card beside the balance hero (Bonus & Refund · Pending Top-up).
function HeroInfoCard({ Icon, dot, label, value, sub }) {
  return (
    <div className={styles.card} style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', margin: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'var(--text-tertiary)' }}>
          <span style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon size={15} />
          </span>
          {label}
        </span>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot, flexShrink: 0 }} />
      </div>
      <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{sub}</div>
    </div>
  );
}

// Payment-method card (iPaymu/QRIS · Virtual Account · Credit Card) — a rounded
// tile with an icon chip, title + optional badge, and a sub line. Teal outline
// when selected, dimmed + "soon" chip when unavailable.
function MethodCard({ sel, disabled, onClick, Icon, title, sub, badge, note }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '14px 14px', textAlign: 'left',
        borderRadius: 12, cursor: disabled ? 'not-allowed' : 'pointer', width: '100%',
        border: `1.5px solid ${sel ? 'var(--accent-primary)' : 'var(--border-color)'}`,
        background: sel ? 'var(--tint-accent-bg)' : 'var(--bg-card)', opacity: disabled ? 0.6 : 1,
        boxShadow: sel ? '0 4px 14px rgba(13,148,136,0.12)' : 'none', transition: 'border-color .12s, box-shadow .12s',
      }}>
      <span style={{
        width: 42, height: 42, borderRadius: 11, flexShrink: 0,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        background: sel ? 'var(--accent-primary)' : 'var(--tint-accent-bg)', color: sel ? 'var(--text-inverse)' : 'var(--tint-accent-fg)',
      }}>
        <Icon size={19} />
      </span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          {badge && (
            <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--tint-accent-fg-soft)', background: 'var(--tint-accent-bd)', padding: '2px 6px', borderRadius: 999, flexShrink: 0 }}>
              {badge}
            </span>
          )}
          {note && (
            <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#94a3b8', background: 'var(--bg-secondary)', padding: '2px 6px', borderRadius: 999, flexShrink: 0 }}>
              {note}
            </span>
          )}
        </span>
        {sub && <span style={{ display: 'block', fontSize: 11.5, color: '#94a3b8', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>}
      </span>
    </button>
  );
}

// Shared wallet UI — mounted by both /buyer/wallet and /seller/wallet. Works
// for any role: the /api/buyer/wallet/* endpoints authorize BUYER+SELLER+ADMIN,
// and walletBalance lives on User (sellers spend it on package boost / NodeKPT+).
// ---------------------------------------------------------------------------
// Withdraw wallet balance to a bank account (buyer cash-out). Self-contained:
// owns its own fetch/state so it drops into the panel with one render line.
// Debits the wallet immediately on request; an admin transfers manually and
// marks it paid. Theme-tokened for dark mode (unlike the seller finance page).
// ---------------------------------------------------------------------------
function WithdrawSection({ balance, totalWithdrawn, onChanged }) {
  const t = useTranslations('wallet');
  const { addToast } = useToast();
  const [data, setData] = useState(null); // { withdrawals, pagination, config }
  const [form, setForm] = useState({ amount: '', bankName: '', accountNumber: '', accountHolder: '' });
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState('');
  const withdrawalKey = useRef(null);
  const withdrawalLock = useRef(false);

  const load = useCallback(async () => {
    try { setData(await api.get('/api/buyer/wallet/withdrawals')); }
    catch (e) { addToast(e.message || t('loadError'), 'error'); }
  }, [addToast, t]);
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer); }, [load]);

  const cfg = data?.config || { min: 50000, fee: 5000 };
  const amt = Math.floor(Number(form.amount) || 0);
  const net = Math.max(0, amt - Number(cfg.fee || 0));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const wdStatus = (s) => ({
    PENDING:    { label: t('wdStatusPending'),    dot: '#f59e0b' },
    PROCESSING: { label: t('wdStatusProcessing'), dot: '#3b82f6' },
    PAID:       { label: t('wdStatusPaid'),       dot: '#22c55e' },
    REJECTED:   { label: t('wdStatusRejected'),   dot: '#ef4444' },
    CANCELLED:  { label: t('wdStatusCancelled'),  dot: '#94a3b8' },
  }[s] || { label: s, dot: '#94a3b8' });

  async function submit(e) {
    e.preventDefault();
    if (withdrawalLock.current) return;
    if (!Number.isFinite(amt) || !amt || amt < cfg.min) { addToast(t('wdMinError', { min: rupiah(cfg.min) }), 'error'); return; }
    if (amt > Number(balance || 0)) { addToast(t('wdInsufficient'), 'error'); return; }
    if (form.bankName.trim().length < 2 || !/^[0-9]{6,25}$/.test(form.accountNumber.trim()) || form.accountHolder.trim().length < 2) {
      addToast(t('wdFillBank'), 'error'); return;
    }
    withdrawalLock.current = true;
    setBusy(true);
    try {
      const payload = { amount: amt, bankName: form.bankName.trim(), accountNumber: form.accountNumber.trim(), accountHolder: form.accountHolder.trim() };
      const fingerprint = JSON.stringify(payload);
      if (withdrawalKey.current?.fingerprint !== fingerprint) withdrawalKey.current = { fingerprint, key: crypto.randomUUID() };
      await api.post('/api/buyer/wallet/withdraw', { ...payload, idempotencyKey: withdrawalKey.current.key });
      withdrawalKey.current = null;
      addToast(t('wdCreated'), 'success');
      setForm({ amount: '', bankName: '', accountNumber: '', accountHolder: '' });
      await load();
      onChanged?.();
    } catch (e) { addToast(e.message || t('wdError'), 'error'); }
    finally { withdrawalLock.current = false; setBusy(false); }
  }

  async function cancel(w) {
    if (typeof window !== 'undefined' && !window.confirm(t('wdCancelConfirm'))) return;
    setCancelling(w.id);
    try {
      await api.post(`/api/buyer/wallet/withdrawals/${w.id}/cancel`, {});
      addToast(t('wdCancelled'), 'success');
      await load();
      onChanged?.();
    } catch (e) { addToast(e.message || t('wdError'), 'error'); }
    finally { setCancelling(''); }
  }

  return (
    <div className={styles.card} style={{ padding: 'clamp(18px, 2.4vw, 26px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
        <span style={{ display: 'inline-flex', width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
          <Landmark size={18} />
        </span>
        <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('wdTitle')}</h3>
      </div>
      <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '0 0 8px' }}>{t('wdSubtitle')}</p>
      <p style={{ fontSize: 13, marginBottom: 16 }}>{t('wdTotal', { amount: rupiah(totalWithdrawn) })}</p>

      <form onSubmit={submit} style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <label style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{t('wdAmountLabel')}</span>
            <input className="form-input" inputMode="numeric" value={form.amount} onChange={set('amount')} placeholder={String(cfg.min)} />
          </label>
          <label style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{t('wdBankLabel')}</span>
            <input className="form-input" value={form.bankName} onChange={set('bankName')} maxLength={50} placeholder="BCA" />
          </label>
          <label style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{t('wdAccountLabel')}</span>
            <input className="form-input" inputMode="numeric" value={form.accountNumber} onChange={set('accountNumber')} maxLength={25} placeholder="1234567890" />
          </label>
          <label style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{t('wdHolderLabel')}</span>
            <input className="form-input" value={form.accountHolder} onChange={set('accountHolder')} maxLength={100} placeholder={t('wdHolderPlaceholder')} />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 14px', borderRadius: 10, background: 'var(--bg-secondary)' }}>
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
            {t('wdMinNote', { min: rupiah(cfg.min) })} · {t('wdFeeNote', { fee: rupiah(cfg.fee) })}
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
            {t('wdReceiveLine', { net: rupiah(net) })}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary" disabled={busy} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ArrowUpRight size={16} /> {busy ? t('wdSubmitting') : t('wdSubmit')}
          </button>
        </div>
      </form>

      <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
        <Clock size={13} /> {t('wdProcessNote')}
      </p>

      {data && data.withdrawals.length > 0 ? (
        <ResponsiveTable
          data={data.withdrawals}
          rowKey={(w) => w.id}
          columns={[
            {
              key: 'amount', header: t('wdColAmount'), primary: true,
              render: (w) => (
                <span>
                  <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{rupiah(w.amount)}</span>
                  <span style={{ display: 'block', fontSize: 11, color: 'var(--text-tertiary)' }}>{t('wdNetReceive', { net: rupiah(w.netAmount) })}</span>
                </span>
              ),
            },
            {
              key: 'status', header: t('wdColStatus'), mobileHeader: true,
              render: (w) => {
                const s = wdStatus(w.status);
                return (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
                    <span style={{ width: 7, height: 7, borderRadius: 999, background: s.dot }} /> {s.label}
                  </span>
                );
              },
            },
            {
              key: 'bank', header: t('wdColBank'),
              render: (w) => (
                <span style={{ fontSize: 12 }}>
                  {w.bankName} · {w.accountNumber}
                  <span style={{ display: 'block', color: 'var(--text-tertiary)' }}>{w.accountHolder}</span>
                </span>
              ),
            },
            {
              key: 'date', header: t('wdColDate'),
              render: (w) => <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{new Date(w.requestedAt).toLocaleString('id-ID')}</span>,
            },
            {
              key: 'action', header: '',
              render: (w) => (w.status === 'PENDING'
                ? <button className="btn btn-secondary btn-sm" disabled={cancelling === w.id} onClick={() => cancel(w)} style={{ color: 'var(--tw-red-700)' }}>{t('wdCancelBtn')}</button>
                : (w.adminNote ? <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{w.adminNote}</span> : <span style={{ color: 'var(--text-tertiary)' }}>—</span>)),
            },
          ]}
        />
      ) : (
        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: 0 }}>{t('wdEmpty')}</p>
      )}
    </div>
  );
}

export default function WalletPanel() {
  const t = useTranslations('wallet');
  const tc = useTranslations('common');
  const { addToast } = useToast();
  // This panel is mounted at both /buyer/wallet and /seller/wallet — keep the
  // "View invoices" link within the same role area.
  const pathname = usePathname();
  const invoicesHref = pathname?.startsWith('/seller') ? '/seller/invoices' : '/buyer/invoices';
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const [txError, setTxError] = useState(false);
  const [txLoading, setTxLoading] = useState(false);
  const txSeq = useRef(0);
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState(''); // ledger date-range filter (YYYY-MM-DD, WIB)
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [gateways, setGateways] = useState([]);

  // Per-gateway floor, straight from the server — each provider reports the same
  // number its own createInvoice rejects below, so the picker can never drift from
  // enforcement. 0 = no minimum. The amount is passed in rather than closed over so
  // this is usable both in the submit handler and in render.
  // Without it the buyer only discovered a floor by clicking: Crypto wants Rp 30k
  // while the platform floor is Rp 5k, so the Rp 20k quick-pick + Crypto was a
  // reachable dead end.
  const minOf = (id) => Number(gateways.find((g) => g.id === id)?.minAmountIdr || 0);
  const clearsMin = (id, n) => { const m = minOf(id); return !m || !(n > 0) || n >= m; };
  const [gateway, setGateway] = useState('');
  // A provider-side decline (iPaymu "Suspicious buyer" risk check) refuses THIS payer on
  // every channel of that provider — a transient toast reads as "try again" and the buyer
  // hammers the same failing method. This persistent notice explains it + steers them to a
  // DIFFERENT provider (PayPal/Cryptomus, already in the picker).
  const [declineNotice, setDeclineNotice] = useState(null);
  const [channel, setChannel] = useState('qris'); // iPaymu sub-channel (qris | va-*)
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [txFilter, setTxFilter] = useState('all'); // display-only ledger filter
  const [refreshing, setRefreshing] = useState(false);
  const [loadedAt, setLoadedAt] = useState(() => Date.now());
  const [tick, setTick] = useState(() => Date.now()); // re-render the "updated Nm ago" label
  const topupRef = useRef(null);
  // In-app QRIS modal: { image (data-url), amount, orderId, paymentUrl }. The
  // shared QrPayModal renders the QR + polls the top-up status, so the buyer gets
  // a "paid" confirmation in place — no redirect to iPaymu's static QR page.
  const [qr, setQr] = useState(null);
  // iPaymu channels for the current amount (QRIS always; VA banks appear once
  // the amount passes the backend threshold). Same endpoint ChannelPicker uses —
  // fetched here so the method cards + fee summary can render inline.
  const [channels, setChannels] = useState([]);
  // USD estimate for USD-charged gateways (PayPal / crypto — neither supports
  // IDR; the buyer is charged USD, the binding rate is locked at creation).
  const [ppQuote, setPpQuote] = useState(null); // { usdAmount, rateIdr, surchargePercent } | { error, minIdr }
  const usdGateway = gateway === 'paypal' || gateway === 'cryptomus';

  useEffect(() => {
    const a = Math.round(Number(amount) || 0);
    if (!a || gateway !== 'ipaymu') { const timer = setTimeout(() => setChannels([]), 0); return () => clearTimeout(timer); }
    let stop = false;
    const id = setTimeout(() => {
      api.get(`/api/buyer/payment/channels?amount=${a}`)
        .then((r) => { if (!stop) setChannels(r.channels || []); })
        .catch(() => { if (!stop) setChannels([]); });
    }, 350);
    return () => { stop = true; clearTimeout(id); };
  }, [amount, gateway]);

  // Snap back to QRIS when the chosen VA bank fell below the threshold, so we
  // never submit an unavailable channel.
  useEffect(() => {
    if (gateway === 'ipaymu' && channel !== 'qris' && channels.length && !channels.find((c) => c.id === channel)) {
      const timer = setTimeout(() => setChannel('qris'), 0);
      return () => clearTimeout(timer);
    }
  }, [channels, channel, gateway]);

  // Live USD estimate (debounced) while a USD-charged card is selected.
  useEffect(() => {
    const a = Math.round(Number(amount) || 0);
    const ep = gateway === 'paypal' ? 'paypal-quote' : gateway === 'cryptomus' ? 'cryptomus-quote' : null;
    if (!a || !ep) { const timer = setTimeout(() => setPpQuote(null), 0); return () => clearTimeout(timer); }
    let stop = false;
    const id = setTimeout(() => {
      api.get(`/api/buyer/wallet/topup/${ep}?amount=${a}`)
        .then((r) => { if (!stop) setPpQuote(r); })
        .catch((e) => { if (!stop) setPpQuote({ error: e.message }); });
    }, 350);
    return () => { stop = true; clearTimeout(id); };
  }, [amount, gateway]);

  const loadStats = useCallback(async () => {
    try {
      const [s, g] = await Promise.all([
        api.get('/api/buyer/wallet/stats'),
        // Top-up list = checkout gateways + topup-only providers (PayPal).
        api.get('/api/buyer/payment/topup-gateways'),
      ]);
      setStats(s); setStatsError(false);
      setLoadedAt(Date.now());
      setGateways(g.gateways || []);
      if (g.gateways?.[0]) setGateway((prev) => prev || g.gateways[0].id);
    } catch (e) {
      setStatsError(true); addToast(e.message || t('loadError'), 'error');
    }
  }, [addToast, t]);

  const loadTransactions = useCallback(async (p) => {
    const seq = ++txSeq.current;
    setTxLoading(true); setTxError(false);
    try {
      const qs = new URLSearchParams({ page: String(p), filter: txFilter });
      if (dateFrom) qs.set('from', dateFrom);
      if (dateTo) qs.set('to', dateTo);
      const data = await api.get(`/api/buyer/wallet/transactions?${qs.toString()}`);
      if (seq !== txSeq.current) return;
      setTransactions(data.transactions || []);
      setPagination(data.pagination || { page: 1, totalPages: 1 });
    } catch { if (seq === txSeq.current) setTxError(true); }
    finally { if (seq === txSeq.current) setTxLoading(false); }
  }, [dateFrom, dateTo, txFilter]);

  useEffect(() => { const timer = setTimeout(() => loadStats().finally(() => setLoading(false)), 0); return () => clearTimeout(timer); }, [loadStats]);
  useEffect(() => { const timer = setTimeout(() => loadTransactions(page), 0); return () => clearTimeout(timer); }, [page, loadTransactions]);

  // Tick once a minute so the "Updated Nm ago" label stays current.
  useEffect(() => { const iv = setInterval(() => setTick(Date.now()), 60000); return () => clearInterval(iv); }, []);

  // Returning from the gateway with ?topup=success — gentle confirmation.
  // Read from window (not useSearchParams) to avoid a Suspense boundary requirement.
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('topup') === 'success') {
      addToast(t('topupProcessing'), 'success');
    }
  }, [addToast, t]);

  async function submitTopup(e) {
    e.preventDefault();
    setDeclineNotice(null); // fresh attempt clears any prior provider-decline notice
    const amt = Math.round(Number(amount));
    if (!amt || amt <= 0) { addToast(t('enterAmount'), 'error'); return; }
    if (!gateway) { addToast(t('pickGateway'), 'error'); return; }
    // Stop here rather than letting the server 400 — same number, said sooner.
    if (!clearsMin(gateway, amt)) {
      addToast(t('belowMinWarning', { min: minOf(gateway).toLocaleString('id-ID') }), 'error');
      return;
    }
    setSubmitting(true);
    try {
      const r = await api.post('/api/buyer/wallet/topup', { amount: amt, gateway, channel });
      if (r.qrImage) {
        setQr({ image: r.qrImage, amount: r.chargeAmount ?? r.amount ?? amt, creditedAmount: r.amount || amt, orderId: r.orderId, paymentUrl: r.paymentUrl });
      } else if (r.vaNumber) {
        setQr({ vaNumber: r.vaNumber, vaBank: r.vaBank, amount: r.chargeAmount ?? r.amount ?? amt, creditedAmount: r.amount || amt, orderId: r.orderId });
      } else if (r.paymentUrl) {
        window.location.href = r.paymentUrl; // gateway without in-app QR → redirect
      } else {
        addToast(t('topupCreated'), 'success');
      }
    } catch (e) {
      if (e.code === 'GATEWAY_DECLINED' || e.code === 'GATEWAY_UNAVAILABLE') {
        // Provider refused THIS payer (risk check) — repeats on every channel of that
        // provider. Surface a PERSISTENT notice + auto-select a different provider that's
        // already in the picker, so the buyer pivots instead of hammering the same one.
        const failed = gateways.find((g) => g.id === gateway);
        const alt = gateways.find((g) => g.id !== gateway);
        setDeclineNotice({ failedName: failed?.name || gateway, altName: alt?.name || null, detail: e.message, unavailable: e.code === 'GATEWAY_UNAVAILABLE' });
        if (alt) setGateway(alt.id);
      } else {
        addToast(e.message || t('topupError'), 'error');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const scrollToTopup = () => topupRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  async function refresh() {
    setRefreshing(true);
    try { await Promise.all([loadStats(), loadTransactions(page)]); }
    finally { setRefreshing(false); }
  }

  if (loading) return <ListSkeleton rows={5} cols={4} />;

  const amt = Math.round(Number(amount)) || 0;
  const belowVa = amt > 0 && amt < VA_MIN_AMOUNT;
  const selBelowMin = amt > 0 && !!gateway && !clearsMin(gateway, amt);
  const vaChannels = channels.filter((c) => c.id !== 'qris');
  const isVaSel = gateway === 'ipaymu' && String(channel).startsWith('va');
  const chSel = gateway === 'ipaymu' ? (channels.find((c) => c.id === channel) || channels[0] || null) : null;
  const grossTotal = chSel ? chSel.gross : amt;
  const feeAmt = chSel ? chSel.fee : 0;
  const refundBonus = (stats?.totalRefund || 0) + (stats?.totalBonus || 0);
  const txTotal = (stats?.counts?.topup || 0) + (stats?.counts?.payment || 0) + (stats?.counts?.refund || 0) + (stats?.counts?.bonus || 0) + (stats?.counts?.affiliate || 0) + (stats?.counts?.withdrawal || 0);
  const minsAgo = Math.max(0, Math.floor((tick - loadedAt) / 60000));
  const updatedLabel = minsAgo < 1 ? t('updatedJustNow') : t('updatedMinsAgo', { min: minsAgo });
  const balTrend = stats?.trends?.balance;
  const visibleTx = transactions;

  if (!loading && !stats) return <div role="alert" className={styles.card}>{t('loadError')} <button className="btn btn-secondary" onClick={loadStats}>{t('retryLoad')}</button></div>;
  return (
    <>
      {/* ── Page header: title + quick actions ─────────────────────────── */}
      <div className={styles.pageHeader} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 className={styles.pageTitle}>{t('title')}</h1>
          <p className={styles.pageSubtitle} style={{ maxWidth: 560 }}>{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href={invoicesHref} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ReceiptText size={14} /> {t('viewInvoices')}
          </Link>
          <button type="button" onClick={scrollToTopup} className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={14} /> {t('topupNow')}
          </button>
        </div>
      </div>

      {pathname?.startsWith('/seller') && <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>{t('sellerWalletBasis')} <Link href="/seller/finance">{t('sellerBalanceLink')}</Link></p>}
      {statsError && <p role="alert">{t('loadError')} <button className="btn btn-secondary btn-sm" onClick={loadStats}>{t('retryLoad')}</button></p>}
      {/* ── Hero balance + side info cards ──────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.9fr) minmax(0, 1fr)', gap: 16, marginBottom: 20 }} className="walletHero">
        <style>{`
          @media (max-width: 860px){
            .walletHero{ grid-template-columns: 1fr !important; }
            .walletGrid{ grid-template-columns: 1fr !important; }
          }
          @keyframes nkspin{to{transform:rotate(360deg)}}
        `}</style>

        {/* Balance card — vibrant teal */}
        <div style={{
          borderRadius: 16, padding: 'clamp(20px, 2.6vw, 28px)', color: '#f8fafc',
          background: 'linear-gradient(140deg, #0d9488 0%, #0f766e 55%, #115e59 100%)',
          boxShadow: '0 14px 34px rgba(13,148,136,0.26)', position: 'relative', overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
        }}>
          {/* Wraps on phones: the verified badge + refresh button drop under the title
              instead of pushing the button past the card edge (overflow:hidden clipped it). */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, rowGap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ width: 46, height: 46, borderRadius: 13, background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.22)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Wallet size={22} />
              </span>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.82)' }}>{t('heroAvailable')}</div>
                <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.68)', marginTop: 2 }}>{t('heroWalletLabel')}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10.5, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase',
                padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', color: '#eafff7', border: '1px solid rgba(255,255,255,0.28)',
              }}>
                <ShieldCheck size={12} /> {t('heroVerified')}
              </span>
              <button type="button" onClick={refresh} aria-label={t('refresh')} disabled={refreshing} style={{
                width: 32, height: 32, borderRadius: 999, cursor: refreshing ? 'default' : 'pointer',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.26)', color: '#fff', flexShrink: 0,
              }}>
                <RefreshCw size={15} style={refreshing ? { animation: 'nkspin 0.8s linear infinite' } : undefined} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '18px 0 8px' }}>
            <span style={{ fontSize: 'clamp(20px, 2.4vw, 26px)', fontWeight: 700, color: 'rgba(255,255,255,0.85)' }}>Rp</span>
            <span style={{ fontSize: 'clamp(32px, 5vw, 46px)', fontWeight: 800, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
              {Number(stats?.balance || 0).toLocaleString('id-ID')}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: 'rgba(255,255,255,0.8)', marginBottom: 16 }}>
            {balTrend != null && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 700, color: balTrend >= 0 ? '#a7f3d0' : '#fecaca' }}>
                {balTrend >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                {balTrend >= 0 ? '+' : ''}{balTrend}% {t('vsLastMonth')}
              </span>
            )}
            {balTrend != null && <span style={{ opacity: 0.5 }}>•</span>}
            <span>{updatedLabel}</span>
          </div>

          {/* Part of the balance promised to an hourly rental whose first block isn't charged yet */}
          {Number(stats?.hourlyLocked?.total || 0) > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 12px', marginBottom: 14, borderRadius: 10, background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.24)', fontSize: 12.5, lineHeight: 1.5, color: '#f0fdfa' }}>
              <Lock size={14} style={{ flexShrink: 0, marginTop: 3 }} />
              <div>
                <div>{t('lockedHourly', { amount: `Rp ${Number(stats.hourlyLocked.total).toLocaleString('id-ID')}`, orders: (stats.hourlyLocked.orders || []).map((o) => String(o.orderNumber).replace(/-/g, '\u2011')).join(', ') })}</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>{t('lockedSpendable', { amount: `Rp ${Number(stats.spendableBalance || 0).toLocaleString('id-ID')}` })}</div>
              </div>
            </div>
          )}

          <Link href="/p/kebijakan-saldo-wallet" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'rgba(255,255,255,0.72)', textDecoration: 'underline', marginBottom: 16, alignSelf: 'flex-start' }}>
            <AlertTriangle size={12} /> {t('walletPolicyLink')}
          </Link>

          <button type="button" onClick={scrollToTopup} style={{
            display: 'inline-flex', alignItems: 'center', gap: 7, cursor: 'pointer', alignSelf: 'flex-start',
            padding: '10px 18px', borderRadius: 9, border: 'none', fontSize: 13.5, fontWeight: 700,
            background: '#ffffff', color: '#0f766e', boxShadow: '0 6px 16px rgba(0,0,0,0.14)', // white CTA on the teal card in both themes
          }}>
            <Plus size={15} /> {t('topupNow')}
          </button>
        </div>

        {/* Side info cards — Bonus & Refund, Pending Top-up */}
        <div style={{ display: 'grid', gap: 12, gridTemplateRows: '1fr 1fr' }}>
          <HeroInfoCard
            Icon={Gift} dot="#10b981"
            label={t('heroRefundBonus')} value={rupiah(refundBonus)}
            sub={t('txCountLabel') + ': ' + ((stats?.counts?.refund || 0) + (stats?.counts?.bonus || 0))}
          />
          <HeroInfoCard
            Icon={Clock} dot={stats?.pendingTopupCount ? '#f59e0b' : '#cbd5e1'}
            label={t('heroPendingTopup')} value={rupiah(stats?.pendingTopup)}
            sub={stats?.pendingTopupCount ? t('heroPendingSub', { count: stats.pendingTopupCount }) : t('heroPendingNone')}
          />
        </div>
      </div>

      {/* ── Stats (with month-over-month trend chips) ───────────────────── */}
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 24 }}>
        <div className={styles.statCard} title={t('statTotalTopupTip')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className={styles.statIcon}><ArrowDownToLine size={22} /></div>
            <TrendBadge pct={stats?.trends?.topup} goodWhenUp />
          </div>
          <div className={styles.statValue}>{rupiah(stats?.totalTopup)}</div>
          <div className={styles.statLabel}>{t('statTotalTopup')}</div>
        </div>
        <div className={styles.statCard} title={t('statSpentTip')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className={styles.statIcon}><ShoppingCart size={22} /></div>
            <TrendBadge pct={stats?.trends?.spent} goodWhenUp={false} />
          </div>
          <div className={styles.statValue}>{rupiah(stats?.totalSpent)}</div>
          <div className={styles.statLabel}>{t('statSpent')}</div>
        </div>
        <div className={styles.statCard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className={styles.statIcon}><TrendingUp size={22} /></div>
            <TrendBadge pct={stats?.trends?.avgPerMonth} goodWhenUp={false} />
          </div>
          <div className={styles.statValue}>{rupiah(stats?.avgPerMonth)}</div>
          <div className={styles.statLabel}>{t('statAvgMonth')}</div>
        </div>
        <div className={styles.statCard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
            <div className={styles.statIcon}><FileText size={22} /></div>
            {stats?.txThisWeek > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, fontSize: 11, fontWeight: 700, color: '#059669', background: 'var(--tw-emerald-50)', padding: '2px 7px', borderRadius: 999 }}>
                +{stats.txThisWeek} {t('badgeThisWeek')}
              </span>
            )}
          </div>
          <div className={styles.statValue}>{txTotal.toLocaleString('id-ID')}</div>
          <div className={styles.statLabel}>{t('txCountLabel')}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: '1.25rem' }}>

        {/* ── Top-up form (full-width, matches the reference) ──────────── */}
        <div className={styles.card} ref={topupRef} style={{ scrollMarginTop: 90, padding: 'clamp(18px, 2.4vw, 26px)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700,
              letterSpacing: '0.06em', textTransform: 'uppercase',
              padding: '4px 10px', borderRadius: 999, background: 'var(--tint-accent-bg)', color: 'var(--tint-accent-fg)', border: '1px solid var(--tint-accent-bd)',
            }}>
              <Zap size={12} /> {t('topupInstant')}
            </span>
            {amt > 0 && (
              <span style={{ textAlign: 'right' }}>
                <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#94a3b8' }}>{t('estTotal')}</span>
                {usdGateway ? (
                  <>
                    <span style={{ display: 'block', fontSize: 20, fontWeight: 800, color: 'var(--accent-primary)', fontVariantNumeric: 'tabular-nums' }}>
                      {ppQuote?.usdAmount ? `$${Number(ppQuote.usdAmount).toFixed(2)}` : '…'}
                    </span>
                    {ppQuote?.rateIdr && <span style={{ display: 'block', fontSize: 11, color: '#94a3b8' }}>{t('paypalRateLine', { rate: rupiah(ppQuote.rateIdr) })}</span>}
                  </>
                ) : (
                  <>
                    <span style={{ display: 'block', fontSize: 20, fontWeight: 800, color: 'var(--accent-primary)', fontVariantNumeric: 'tabular-nums' }}>{rupiah(grossTotal)}</span>
                    {feeAmt > 0 && <span style={{ display: 'block', fontSize: 11, color: '#94a3b8' }}>{t('inclFee', { fee: rupiah(feeAmt) })}</span>}
                  </>
                )}
              </span>
            )}
          </div>
          <h3 className={styles.cardTitle} style={{ marginBottom: 4 }}>{t('topupTitle')}</h3>
          <p style={{ fontSize: 13, color: 'var(--text-tertiary)', margin: '0 0 16px' }}>
            {t('topupDesc')}
          </p>

          {gateways.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: 13 }}>{t('noGateways')}</p>
          ) : (
            <form onSubmit={submitTopup} style={{ maxWidth: 720 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{t('amountLabel')}</label>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
                border: '1px solid var(--border,#e2e8f0)', borderRadius: 10, padding: '4px 12px', background: 'var(--bg-card)',
              }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#94a3b8' }}>Rp</span>
                <input
                  type="number" inputMode="numeric" min={1} value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="50000"
                  style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', padding: '8px 0', fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', background: 'transparent' }}
                />
                {amount !== '' && (
                  <button type="button" onClick={() => setAmount('')}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#94a3b8', padding: '4px 2px', flexShrink: 0 }}>
                    {t('clearAmount')}
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {QUICK_AMOUNTS.map((q) => (
                  <button type="button" key={q} onClick={() => setAmount(String(q))}
                    style={{
                      padding: '7px 14px', borderRadius: 8, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                      border: `1px solid ${amt === q ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      background: amt === q ? 'var(--tint-accent-bg)' : 'var(--bg-card)', color: amt === q ? 'var(--tint-accent-fg)' : 'var(--text-muted-strong)',
                    }}>
                    {rupiah(q)}
                  </button>
                ))}
              </div>

              {declineNotice && (
                <div style={{ marginBottom: 14, padding: '12px 14px', borderRadius: 10, background: 'var(--tw-amber-100)', border: '1px solid var(--tw-amber-200)', color: 'var(--tw-amber-800)', fontSize: 13, lineHeight: 1.5 }}>
                  {t.rich(declineNotice.unavailable ? 'unavailableHead' : 'declineHead', { name: declineNotice.failedName, b: (c) => <strong>{c}</strong>, i: (c) => <em>{c}</em> })}
                  {declineNotice.altName
                    ? t.rich('declineAlt', { name: declineNotice.altName, b: (c) => <strong>{c}</strong> })
                    : t('declineNoAlt')}
                </div>
              )}
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>{t('methodLabel')}</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10, marginBottom: 14 }}>
                {gateways.some((g) => g.id === 'qrisstatic') && (
                  <MethodCard
                    sel={gateway === 'qrisstatic'}
                    disabled={!clearsMin('qrisstatic', amt)}
                    onClick={() => setGateway('qrisstatic')}
                    Icon={QrCode} title={t('qrisStaticTitle')} sub={t('qrisStaticSub')} badge={t('qrisStaticBadge')}
                  />
                )}
                {gateways.some((g) => g.id === 'ipaymu') ? (
                  <>
                    <MethodCard
                      sel={gateway === 'ipaymu' && channel === 'qris'}
                      onClick={() => { setGateway('ipaymu'); setChannel('qris'); }}
                      Icon={QrCode} title="QRIS" sub={t('ipaymuSub')} badge={t('payRecommended')}
                    />
                    <MethodCard
                      sel={isVaSel}
                      disabled={vaChannels.length === 0}
                      onClick={() => { if (vaChannels.length) { setGateway('ipaymu'); setChannel(vaChannels[0].id); } }}
                      Icon={Landmark} title="Virtual Account"
                      sub={vaChannels.length ? vaChannels.map((c) => c.label.replace(/\s*Virtual Account$/i, '')).join(', ') : t('vaUnavailable')}
                    />
                  </>
                ) : (
                  gateways.filter((g) => !['paypal', 'cryptomus', 'qrisstatic'].includes(g.id)).map((g) => (
                    <MethodCard key={g.id} sel={gateway === g.id} onClick={() => setGateway(g.id)} Icon={CreditCard} title={g.name} sub="" />
                  ))
                )}
                {gateways.some((g) => g.id === 'paypal') && (
                  <MethodCard
                    sel={gateway === 'paypal'}
                    disabled={!clearsMin('paypal', amt)}
                    onClick={() => setGateway('paypal')}
                    Icon={Globe} title="PayPal"
                    sub={clearsMin('paypal', amt) ? t('paypalSub') : t('minAmountNote', { min: minOf('paypal').toLocaleString('id-ID') })}
                    note="USD"
                  />
                )}
                {gateways.some((g) => g.id === 'cryptomus') && (
                  <MethodCard
                    sel={gateway === 'cryptomus'}
                    disabled={!clearsMin('cryptomus', amt)}
                    onClick={() => setGateway('cryptomus')}
                    Icon={Bitcoin} title="Crypto"
                    sub={clearsMin('cryptomus', amt) ? t('cryptoSub') : t('minAmountNote', { min: minOf('cryptomus').toLocaleString('id-ID') })}
                    note="USDT"
                  />
                )}
              </div>

              {isVaSel && vaChannels.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>{t('chooseBank')}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {vaChannels.map((c) => {
                      const sel = channel === c.id;
                      return (
                        <button type="button" key={c.id} onClick={() => setChannel(c.id)}
                          style={{
                            padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                            border: `1px solid ${sel ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                            background: sel ? 'var(--accent-primary)' : 'var(--bg-card)', color: sel ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
                          }}>
                          {c.label.replace(/^VA\s*/i, '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selBelowMin && (
                <div style={{
                  display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 14,
                  padding: '10px 12px', borderRadius: 8, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)',
                }}>
                  <AlertTriangle size={15} strokeWidth={2.2} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontSize: 12, color: 'var(--tw-amber-800)', lineHeight: 1.5 }}>
                    {t('belowMinWarning', { min: minOf(gateway).toLocaleString('id-ID') })}
                  </span>
                </div>
              )}

              {belowVa && gateway === 'ipaymu' && (
                <div style={{
                  display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 14,
                  padding: '10px 12px', borderRadius: 8, background: 'var(--tw-amber-50)', border: '1px solid var(--tw-amber-200)',
                }}>
                  <AlertTriangle size={15} strokeWidth={2.2} color="#b45309" style={{ flexShrink: 0, marginTop: 1 }} />
                  <span style={{ fontSize: 12, color: 'var(--tw-amber-800)', lineHeight: 1.5 }}>
                    {t.rich('vaWarning', { b: (c) => <strong>{c}</strong> })}
                  </span>
                </div>
              )}

              {usdGateway && amt > 0 && (
                <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--bg-secondary)', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
                  {ppQuote?.error ? (
                    <div style={{ fontSize: 12.5, color: 'var(--tw-amber-700)' }}>{ppQuote.error}</div>
                  ) : (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 6 }}>
                        <span>{t('paypalCredited')}</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{rupiah(amt)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5, paddingBottom: 8, marginBottom: 8, borderBottom: '1px dashed var(--border-color)' }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{gateway === 'cryptomus' ? t('cryptoCharged') : t('paypalCharged')}</span>
                        <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--accent-primary)', fontVariantNumeric: 'tabular-nums' }}>
                          {ppQuote?.usdAmount ? `$${Number(ppQuote.usdAmount).toFixed(2)} USD` : '…'}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', lineHeight: 1.5 }}>
                        {ppQuote?.rateIdr
                          ? (gateway === 'cryptomus'
                            ? t('cryptoNote', { rate: rupiah(ppQuote.rateIdr), surcharge: ppQuote.surchargePercent ?? 0 })
                            : t('paypalNote', { rate: rupiah(ppQuote.rateIdr), surcharge: ppQuote.surchargePercent ?? 0 }))
                          : t('paypalLoading')}
                      </div>
                    </>
                  )}
                </div>
              )}

              {!usdGateway && amt > 0 && (
                <div style={{ background: 'var(--bg-primary)', border: '1px solid var(--bg-secondary)', borderRadius: 10, padding: '12px 14px', marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 6 }}>
                    <span>{t('sumNominal')}</span>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{rupiah(amt)}</span>
                  </div>
                  {chSel && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-tertiary)', paddingBottom: 8, marginBottom: 8, borderBottom: '1px dashed var(--border-color)' }}>
                      <span>{t('sumFee')} · {chSel.label}</span>
                      <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{rupiah(feeAmt)}</span>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13.5 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{t('sumTotal')}</span>
                    <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--accent-primary)', fontVariantNumeric: 'tabular-nums' }}>{rupiah(grossTotal)}</span>
                  </div>
                </div>
              )}

              <button type="submit" disabled={submitting} className="btn btn-primary"
                style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '12px 16px', fontSize: 14.5, fontWeight: 700 }}>
                <Plus size={16} /> {submitting ? tc('processing') : t('topupNow')}
              </button>
              <p style={{ fontSize: 11, color: '#94a3b8', marginTop: 10, marginBottom: 0, lineHeight: 1.5, textAlign: 'center' }}>
                {t('topupNote')}
              </p>
            </form>
          )}
        </div>

        {/* ── Transaction history ─────────────────────────────────────── */}
        <div className={styles.card}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
            <div>
              <h3 className={styles.cardTitle} style={{ marginBottom: 2 }}>{t('historyTitle')}</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', margin: 0 }}>{t('historyDesc')}</p>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {TX_FILTERS.map((f) => {
                const sel = txFilter === f.id;
                return (
                  <button type="button" key={f.id} aria-pressed={txFilter === f.id} onClick={() => { setPage(1); setTxFilter(f.id); }}
                    style={{
                      padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                      border: `1px solid ${sel ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                      background: sel ? 'var(--accent-primary)' : 'var(--bg-card)', color: sel ? 'var(--text-inverse)' : 'var(--tw-slate-600)',
                    }}>
                    {t(f.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date-range filter — server-side, applies to real tx + Hetzner usage. */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            {/* Each label wraps together with its input ("Dari [date]" / "Sampai [date]"). */}
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)' }}>{t('histFrom')}</span>
              <input type="date" className="form-input" value={dateFrom} max={dateTo || undefined}
                onChange={(e) => { setPage(1); setDateFrom(e.target.value); }}
                style={{ padding: '5px 10px', fontSize: 13, width: 'auto', minWidth: 0 }} />
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-tertiary)' }}>{t('histTo')}</span>
              <input type="date" className="form-input" value={dateTo} min={dateFrom || undefined}
                onChange={(e) => { setPage(1); setDateTo(e.target.value); }}
                style={{ padding: '5px 10px', fontSize: 13, width: 'auto', minWidth: 0 }} />
            </label>
            {(dateFrom || dateTo) && (
              <button type="button" className="btn btn-secondary btn-sm"
                onClick={() => { setPage(1); setDateFrom(''); setDateTo(''); }}>
                {t('histClearDates')}
              </button>
            )}
          </div>

          {txLoading ? <ListSkeleton /> : txError ? <p role="alert">{t('loadError')} <button className="btn btn-secondary btn-sm" onClick={()=>loadTransactions(page)}>{t('retryLoad')}</button></p> : visibleTx.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}><Wallet size={40} color="#d1d5db" /></div>
              <div className={styles.emptyTitle}>{t('noTx')}</div>
              <div className={styles.emptyDesc}>{t('noTxDesc')}</div>
            </div>
          ) : (
            <>
              <ResponsiveTable
                data={visibleTx}
                rowKey={(tx) => tx.id}
                columns={[
                  {
                    key: 'type', header: t('colType'), primary: true,
                    render: (tx) => {
                      const m = TX_META[tx.type] || { labelKey: null, Icon: Wallet, color: '#64748b' };
                      const { Icon } = m;
                      const detail = tx.type === 'USAGE'
                        ? (tx.usageLabel || '')
                        : (tx.order?.package?.name
                          ? `${tx.order.package.name}${tx.order?.orderNumber ? ` · ${tx.order.orderNumber}` : ''}`
                          : (tx.order?.orderNumber || (tx.type === 'TOPUP' ? t('topupVia', { gateway: tx.gateway || 'gateway' }) : '')));
                      return (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--bg-primary)', border: '1px solid var(--bg-secondary)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <Icon size={15} color={m.color} />
                          </span>
                          <span style={{ display: 'inline-flex', flexDirection: 'column', minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: 13 }}>{m.labelKey ? t(m.labelKey) : tx.type}</span>
                            {detail && <span style={{ fontSize: 11.5, color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 260 }}>{detail}</span>}
                          </span>
                        </span>
                      );
                    },
                  },
                  {
                    key: 'method', header: t('colMethod'),
                    render: (tx) => (
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted-strong)', textTransform: 'capitalize' }}>
                        {tx.gateway || 'Wallet'}
                      </span>
                    ),
                  },
                  { key: 'date', header: t('colDate'), render: (tx) => <span style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>{new Date(tx.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}</span> },
                  {
                    key: 'status', header: t('colStatus'),
                    render: (tx) => {
                      const b = STATUS_BADGE[tx.status] || STATUS_BADGE.PENDING;
                      return (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700,
                          padding: '3px 10px', borderRadius: 999, background: b.bg, color: b.fg,
                        }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: b.dot }} />
                          {t(b.labelKey)}
                        </span>
                      );
                    },
                  },
                  {
                    key: 'amount', header: t('colAmount'), mobileHeader: true,
                    render: (tx) => {
                      const m = TX_META[tx.type] || { sign: '', color: 'var(--text-primary)' };
                      return <span style={{ fontWeight: 700, color: m.color, fontVariantNumeric: 'tabular-nums' }}>{m.sign}{rupiah(tx.amount)}</span>;
                    },
                  },
                ]}
              />
              {pagination.totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 }}>
                  <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('prev')}</button>
                  <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t('pageOf', { page: pagination.page, total: pagination.totalPages })}</span>
                  <button className="btn btn-secondary btn-sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>{t('next')}</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <WithdrawSection
          balance={Number(stats?.spendableBalance ?? stats?.balance ?? 0)}
          totalWithdrawn={stats?.totalWithdrawn || 0}
          onChanged={() => { loadStats(); loadTransactions(page); }}
        />
      </div>

      <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 18, lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: 6 }}>
        <ShieldCheck size={14} /> {t('footer')}
      </p>

      <QrPayModal
        qr={qr}
        statusUrl={qr ? `/api/buyer/wallet/topups/${qr.orderId}` : ''}
        paidWhen={(s) => s?.status === 'APPLIED'}
        paidText={t('qrPaid')}
        vaHint={t('vaHint')}
        onPaid={() => { loadStats(); loadTransactions(1); }}
        onClose={() => setQr(null)}
      />
    </>
  );
}
