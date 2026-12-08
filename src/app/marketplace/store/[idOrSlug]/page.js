'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Store, Package as PackageIcon, ShoppingBag, CalendarDays, Layers, Server, MessageCircle, Timer, ChevronDown } from 'lucide-react';
import { api } from '../../../lib/api';
import { useAuth } from '../../../components/AuthProvider';
import StarRating from '../../../components/StarRating';
import PromoBadge from '../../../components/PromoBadge';
import { DealBadge, DealSwitch, VoucherChips } from '../../../components/promo/PromoBits';
import styles from '../../../components/dashboard.module.css';

function formatCompact(n) {
  const x = Number(n) || 0;
  if (x >= 1_000_000) return `${(x / 1_000_000).toFixed(1)}M`;
  if (x >= 1_000) return `${(x / 1_000).toFixed(1)}K`;
  return String(x);
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);
const formatPrice = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);
const formatRAM = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} GB` : `${mb} MB`);

function lastActiveText(iso, t) {
  if (!iso) return t('storeOffline');
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return t('storeOffline');
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('storeActiveNow');
  if (min < 60) return t('storeActiveMins', { n: min, s: min > 1 ? 's' : '' });
  const h = Math.floor(min / 60);
  if (h < 24) return t('storeActiveHours', { n: h, s: h > 1 ? 's' : '' });
  const d = Math.floor(h / 24);
  if (d < 30) return t('storeActiveDays', { n: d, s: d > 1 ? 's' : '' });
  const mo = Math.floor(d / 30);
  if (mo < 12) return t('storeActiveMonths', { n: mo, s: mo > 1 ? 's' : '' });
  const y = Math.floor(mo / 12);
  return t('storeActiveYears', { n: y, s: y > 1 ? 's' : '' });
}
function memberSince(iso, locale) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', { month: 'short', year: 'numeric' });
}

// The API sends the reply-time bucket as fixed English text (services/sellerStats.js).
const REPLY_TIME_KEYS = { 'within minutes': 'storeReplyMinutes', 'within hours': 'storeReplyHours', 'within days': 'storeReplyDays' };

// Detect a raw UUID param so we can canonicalise the URL to the SEO slug.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function StorePage() {
  const params = useParams();
  const idOrSlug = params.idOrSlug;
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const t = useTranslations('marketplace');
  const locale = useLocale();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showSoldOut, setShowSoldOut] = useState(false); // collapsible sold-out list
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');

  async function openChatWithSeller() {
    // Guests are bounced to login with a return URL so they land back on the
    // store after authenticating and can hit the button again.
    if (!user) {
      router.push(`/auth/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const sellerId = data?.seller?.id;
    if (!sellerId) return;
    // Sellers visiting their own storefront: nothing to chat with.
    if (data?.seller?.user?.id && data.seller.user.id === user.id) {
      setChatError(t('storeChatSelf'));
      return;
    }
    setChatBusy(true);
    setChatError('');
    try {
      const r = await api.post('/api/buyer/conversations/open', { sellerId });
      router.push(`/buyer/messages?c=${r.conversation.id}`);
    } catch (e) {
      setChatError(e.message || t('storeChatOpenFail'));
      setChatBusy(false);
    }
  }

  useEffect(() => {
    api.get(`/api/marketplace/sellers/${idOrSlug}`)
      .then((d) => {
        setData(d);
        // SEO canonicalisation: if the visitor arrived via the legacy UUID
        // URL, silently rewrite to the slug form.
        if (d?.seller?.slug && UUID_RE.test(idOrSlug)) {
          router.replace(`/marketplace/store/${d.seller.slug}`);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [idOrSlug, router]);

  if (loading) return <div className={styles.loading}><div className="spinner" /></div>;
  if (notFound || !data?.seller) {
    return (
      <div className={styles.card}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}><Store size={40} color="#cbd5e1" /></div>
          <div className={styles.emptyTitle}>{t('storeNotFound')}</div>
          <Link href="/marketplace" className="btn btn-primary btn-sm">{t('storeBackToMarket')}</Link>
        </div>
      </div>
    );
  }

  const s = data.seller;
  const products = data.products || [];
  const soldOut = data.soldOut || [];

  return (
    <>
      {/* Store header — cover banner up top, identity overlapping it. */}
      <div className={styles.card} style={{ marginBottom: 20, padding: 0, overflow: 'hidden' }}>
        {/* Cover banner: real image when set, gradient fallback otherwise. */}
        <div style={{
          width: '100%', aspectRatio: '16 / 5',
          background: s.coverImageUrl
            ? `url(${absUrl(s.coverImageUrl)}) center/cover no-repeat`
            : 'linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-primary-light) 50%, #0ea5e9 100%)',
        }} />

        {/* Identity strip — logo overlaps the bottom of the cover */}
        <div style={{ padding: '0 20px 20px', display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: -36 }}>
          <div style={{
            width: 96, height: 96, borderRadius: 18, flexShrink: 0,
            border: '4px solid var(--bg-card)', overflow: 'hidden', background: 'var(--bg-card)',
            boxShadow: '0 4px 14px rgba(15,23,42,0.12)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {(s.logoUrl || s.user?.avatarUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={absUrl(s.logoUrl || s.user.avatarUrl)} alt={s.storeName}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <div style={{
                width: '100%', height: '100%', background: 'var(--gradient-primary, #0d9488)',
                color: 'var(--text-inverse)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: 38,
              }}>{s.storeName?.charAt(0)?.toUpperCase() || '?'}</div>
            )}
          </div>
          <div style={{ minWidth: 0, flex: 1, paddingTop: 38 }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Store size={20} color="#0d9488" /> {s.storeName}
            </h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
              {s.rating > 0
                ? <StarRating value={s.rating} size={16} showValue count={s.reviewCount} />
                : <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{t('storeNoRatings')}</span>}
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: s.online ? '#16a34a' : 'var(--text-tertiary)' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.online ? '#22c55e' : 'var(--border-color-hover)' }} />
                {s.online ? t('storeOnline') : lastActiveText(s.lastActive, t)}
              </span>
            </div>
          </div>
          {/* Chat CTA — hidden for self-view (seller looking at their own store). */}
          {(!user || user.id !== s.user?.id) && (
            <div style={{ paddingTop: 38, flexShrink: 0 }}>
              <button
                type="button"
                onClick={openChatWithSeller}
                disabled={chatBusy}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '9px 16px', borderRadius: 7, cursor: chatBusy ? 'wait' : 'pointer',
                  fontSize: 14, fontWeight: 600, border: 'none',
                  background: 'var(--accent-primary)', color: 'var(--text-inverse)',
                  boxShadow: '0 1px 2px rgba(13,148,136,.25)',
                }}
              >
                <MessageCircle size={15} /> {chatBusy ? t('storeChatOpening') : t('storeChatBtn')}
              </button>
              {chatError && (
                <div style={{ marginTop: 6, fontSize: 11, color: 'var(--tw-red-700)', maxWidth: 200 }}>{chatError}</div>
              )}
            </div>
          )}
        </div>

        <div style={{ padding: '0 20px 20px' }}>

        {s.description && (
          <p style={{ marginTop: 14, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7 }}>{s.description}</p>
        )}

        {/* Phones (2 columns): the text-valued reply-time tile takes a full row and
            dense flow pulls "Joined" up beside "Reply rate" (no 3-line tile). */}
        <style>{`@media (max-width: 440px) { .store-stats { grid-auto-flow: dense; } .store-stats > .store-stat-wide { grid-column: 1 / -1; } }`}</style>
        <div className="store-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 120px), 1fr))', gap: 10, marginTop: 16 }}>
          <StatTile Icon={ShoppingBag} label={t('storeStatProducts')} value={formatCompact(s.productCount)} />
          <StatTile Icon={PackageIcon} label={t('storeStatSales')} value={formatCompact(s.totalSales)} />
          <StatTile Icon={MessageCircle} label={t('storeStatReplyRate')} value={s.chatReplyRate != null ? `${s.chatReplyRate}%` : '—'} />
          <StatTile wide Icon={Timer} label={t('storeStatReplyTime')} value={REPLY_TIME_KEYS[s.chatReplyTime] ? t(REPLY_TIME_KEYS[s.chatReplyTime]) : (s.chatReplyTime || '—')} />
          <StatTile Icon={CalendarDays} label={t('storeStatJoined')} value={memberSince(s.memberSince, locale)} />
        </div>
        </div>
      </div>

      {/* Products */}
      {Array.isArray(data.vouchers) && data.vouchers.length > 0 && (
        // Public store vouchers: copy the code here, apply it on the product page.
        <VoucherChips vouchers={data.vouchers} style={{ marginBottom: 18, maxWidth: 720 }} />
      )}
      <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 14px' }}>{t('storeProductsCount', { n: products.length })}</h2>
      {products.length === 0 && soldOut.length === 0 ? (
        <div className={styles.card}><div className={styles.emptyState}><div className={styles.emptyTitle}>{t('storeNoProducts')}</div></div></div>
      ) : (
        <div className={styles.pkgGrid}>
          {products.map((p) => <ProductCard key={p.id} p={p} t={t} />)}
        </div>
      )}

      {/* Sold-out products — hidden by default, revealed by a collapsible toggle.
          Still clickable (buyer can open the detail page / set a restock alert). */}
      {soldOut.length > 0 && (
        <div style={{ marginTop: 26 }}>
          <button type="button" onClick={() => setShowSoldOut((v) => !v)}
            aria-expanded={showSoldOut}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', cursor: 'pointer', fontSize: 14.5, fontWeight: 700, color: 'var(--text-secondary)', padding: '6px 0' }}>
            <ChevronDown size={18} style={{ transition: 'transform .15s ease', transform: showSoldOut ? 'rotate(180deg)' : 'none' }} />
            {t('storeSoldOutToggle', { n: soldOut.length })}
          </button>
          {showSoldOut && (
            <div className={styles.pkgGrid} style={{ marginTop: 12 }}>
              {soldOut.map((p) => <ProductCard key={p.id} p={p} t={t} soldOut />)}
            </div>
          )}
        </div>
      )}
    </>
  );
}

// One store product card. `soldOut` dims it + adds a "Habis" badge, but it stays
// clickable so the buyer can open the detail page (and set a restock alert).
function ProductCard({ p, t, soldOut = false }) {
  const isVariant = p.productType === 'VARIANT';
  const cover = p.images?.[0]?.url;
  return (
    <div className={`${styles.pkgCard} ${isVariant ? styles.pkgCardVariant : ''}`} style={{ position: 'relative', ...(soldOut ? { opacity: 0.72 } : {}) }}>
      {soldOut && (
        <span style={{ position: 'absolute', top: 12, left: 12, zIndex: 2, padding: '3px 9px', borderRadius: 20, fontSize: 11, fontWeight: 800, background: 'var(--tw-red-100)', color: 'var(--tw-red-800)', border: '1px solid var(--tw-red-200)' }}>
          {t('storeSoldOutBadge')}
        </span>
      )}
      <PromoBadge promo={p.promo} style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }} />
      {/* Leave room for the voucher badge on the right; the deal chips wrap instead of covering it. */}
      {p.deal && <DealBadge deal={p.deal} style={{ position: 'absolute', top: soldOut ? 40 : 12, left: 12, right: p.promo ? 84 : 12, zIndex: 2 }} />}
      {cover && (
        <Link href={`/marketplace/${p.slug || p.id}`} style={{ display: 'block', marginBottom: '0.85rem' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={absUrl(cover)} alt={p.images[0].alt || p.name}
            style={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border-color, #e2e8f0)', display: 'block', ...(soldOut ? { filter: 'grayscale(0.35)' } : {}) }} />
        </Link>
      )}
      <div className={styles.pkgHeader}>
        <div className={styles.packageIcon}>
          {isVariant ? <Layers size={20} strokeWidth={1.5} color="#6366f1" /> : <Server size={20} strokeWidth={1.5} color="#0d9488" />}
        </div>
        <div className={styles.pkgMeta}>
          <div className={styles.pkgNameRow}>
            <span className={styles.pkgName}>{p.name}</span>
            {isVariant && p._count?.variants > 0 && <span className={styles.pkgVariantBadge}><Layers size={10} strokeWidth={2.5} /> {t('dpPlanCount', { n: p._count.variants })}</span>}
          </div>
        </div>
      </div>
      <div className={styles.pkgPrice}>
        {isVariant && <span className={styles.pkgPriceFrom}>{t('startingFrom')}</span>}
        <DealSwitch deal={p.deal} render={(d) => (
          <>
            <s style={{ color: 'var(--text-tertiary)', fontSize: 13, marginRight: 6 }}>{formatPrice(d.fromPrice)}</s>
            <span className={styles.pkgPriceAmount} style={{ color: 'var(--accent-deal)' }}>{formatPrice(d.fromPriceAfter)}</span>
          </>
        )}>
          <span className={styles.pkgPriceAmount}>{formatPrice(Number(p.priceMonthly))}</span>
        </DealSwitch>
        <span className={styles.pkgPricePeriod}>{t('perMonth')}</span>
      </div>
      <div className={styles.specRow}>
        <span>{isVariant && t('fromPrefix')}{p.vcpu} vCPU</span>
        <span>{isVariant && t('fromPrefix')}{formatRAM(p.ramMb)} RAM</span>
        <span>{isVariant && t('fromPrefix')}{p.diskGb} GB SSD</span>
        <span>{p.location}</span>
      </div>
      <Link href={`/marketplace/${p.slug || p.id}`} className={styles.packageBtn} style={{ marginTop: 'auto' }}>
        {isVariant ? t('viewPlans') : t('viewDetailsShort')}
      </Link>
    </div>
  );
}

function StatTile({ Icon, label, value, wide = false }) {
  return (
    <div className={wide ? 'store-stat-wide' : undefined} style={{ background: 'var(--bg-primary)', border: '1px solid var(--bg-secondary)', borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4 }}>
        <Icon size={13} /> {label}
      </div>
      <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>{value}</div>
    </div>
  );
}
