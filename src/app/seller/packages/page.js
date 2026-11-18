'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Sparkles, X, Check, Pencil, Archive, ArchiveRestore, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { previewData } from '@/preview/api.mjs';
import { useToast } from '../../components/Toast';
import ResponsiveTable from '../../components/ResponsiveTable';
import styles from '../../components/dashboard.module.css';
import { PageSkeleton } from '../../components/Skeleton';

const API_BASE = '';
const absUrl = (url) => (url?.startsWith('http') ? url : `${API_BASE}${url}`);

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p);
}

export default function SellerPackagesPage() {
  const t = useTranslations('sellerPackages');
  const tc = useTranslations('common');
  const router = useRouter();
  const [packages, setPackages] = useState(() => previewData('/api/seller/packages', { role: 'SELLER' })?.packages || []);
  const [loading, setLoading] = useState(false);
  // Premium boost modal — null when closed, the target package when open.
  const [boostPkg, setBoostPkg] = useState(null);
  // Category filter — sellers mix VPS and physical Bare Metal listings in one
  // table; this splits them. 'ALL' | 'VPS' | 'BAREMETAL'.
  const [typeFilter, setTypeFilter] = useState('ALL');
  const { addToast } = useToast();

  async function loadData() {
    try {
      const pkgData = await api.get('/api/seller/packages');
      setPackages(pkgData.packages || []);
    } catch { /* empty */ } finally { setLoading(false); }
  }
  useEffect(() => { loadData(); }, []);

  // Create + edit both live on the dedicated editor PAGE now (was an inline
  // form). The editor detects VPS vs bare metal from the package itself.
  const openEditor = (pkg) => router.push(`/seller/packages/editor/${pkg.id}`);
  const openNew = () => router.push('/seller/packages/editor/new');

  // Archive (hide) or restore — reversible, keeps all data.
  async function handleArchive(pkg) {
    const archived = pkg.isActive; // currently active → archive it; else restore
    try {
      const r = await api.put(`/api/seller/packages/${pkg.id}/archive`, { archived });
      addToast(r?.message || (archived ? t('pkgArchived') : t('pkgActivated')), 'success');
      await loadData();
    } catch (err) {
      addToast(err.message || t('archiveError'), 'error');
    }
  }

  // Permanent delete. Hard-deletes when possible; the backend keeps order
  // history safe by tombstoning packages that already have orders.
  async function handleDelete(pkg) {
    const hasOrders = (pkg._count?.orders || 0) > 0;
    const msg = hasOrders
      ? t('deleteConfirmOrders', { name: pkg.name, count: pkg._count.orders })
      : t('deleteConfirm', { name: pkg.name });
    if (!confirm(msg)) return;
    try {
      const r = await api.delete(`/api/seller/packages/${pkg.id}`);
      addToast(r?.message || t('pkgDeleted'), 'success');
      await loadData();
    } catch (err) {
      addToast(err.message || t('deleteError'), 'error');
    }
  }

  if (loading) return <PageSkeleton />;

  // A listing is Bare Metal when it's bound to a physical box (or carries the
  // BAREMETAL fulfillment type); everything else — AUTO node, MANUAL, reseller,
  // cloud VARIANT — is a VPS product.
  const isBareMetalPkg = (pkg) => Boolean(pkg.bareMetalServerId || pkg.fulfillmentType === 'BAREMETAL');
  const typeTabs = [
    { key: 'ALL', label: t('filterAll'), count: packages.length },
    { key: 'VPS', label: t('filterVps'), count: packages.filter((p) => !isBareMetalPkg(p)).length },
    { key: 'BAREMETAL', label: t('filterBareMetal'), count: packages.filter(isBareMetalPkg).length },
  ];
  const visiblePackages = typeFilter === 'BAREMETAL' ? packages.filter(isBareMetalPkg)
    : typeFilter === 'VPS' ? packages.filter((p) => !isBareMetalPkg(p))
    : packages;

  return (
    <>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>{t('title')}</h1>
        <p className={styles.pageSubtitle}>{t('subtitle')}</p>
      </div>

      <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
        <button className="btn btn-primary btn-sm" onClick={openNew}>{t('newPackageBtn')}</button>
      </div>

      {packages.length === 0 ? (
        <div className={styles.card}>
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📦</div>
            <div className={styles.emptyTitle}>{t('emptyTitle')}</div>
            <div className={styles.emptyDesc}>{t('emptyDesc')}</div>
          </div>
        </div>
      ) : (
        <>
          {/* Category tabs — split the mixed list into VPS vs Bare Metal. */}
          <div style={{ display: 'inline-flex', gap: 4, marginBottom: '1rem', background: '#f1f5f9', padding: 4, borderRadius: 9, flexWrap: 'wrap' }}>
            {typeTabs.map((tab) => {
              const active = typeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 14px', border: 'none', borderRadius: 7,
                    background: active ? '#ffffff' : 'transparent', color: active ? '#0f172a' : '#64748b',
                    fontSize: 13, fontWeight: 600, cursor: 'pointer', boxShadow: active ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
                  }}
                >
                  {tab.label}
                  <span style={{
                    fontSize: 11, fontWeight: 700, minWidth: 18, textAlign: 'center', padding: '1px 6px', borderRadius: 20,
                    background: active ? '#e0f2fe' : '#e2e8f0', color: active ? '#075985' : '#64748b',
                  }}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          {visiblePackages.length === 0 ? (
            <div className={styles.card}>
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>📦</div>
                <div className={styles.emptyTitle}>{t('emptyCategoryTitle')}</div>
                <div className={styles.emptyDesc}>{t('emptyCategoryDesc')}</div>
              </div>
            </div>
          ) : (
            <ResponsiveTable
              data={visiblePackages}
              rowKey={(pkg) => pkg.id}
              columns={[
                {
                  key: 'name', header: t('colName'), primary: true, cellStyle: { fontWeight: 600 },
                  render: (pkg) => (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {pkg.images?.[0]?.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={absUrl(pkg.images[0].url)} alt={pkg.name}
                          style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover', flexShrink: 0, border: '1px solid #e2e8f0' }} />
                      ) : (
                        <div title={t('noImageTitle')} style={{ width: 40, height: 40, borderRadius: 6, flexShrink: 0, background: '#fef2f2', border: '1px dashed #fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: '#dc2626' }}>!</div>
                      )}
                      <div>
                        {pkg.name}
                        <div style={{ display: 'flex', gap: 4, marginTop: 3, flexWrap: 'wrap' }}>
                          {(!pkg.images || pkg.images.length === 0) && (
                            <span style={{ fontSize: 10, background: '#fee2e2', color: '#991b1b', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }} title={t('noImageBadgeTitle')}>{t('noImageBadge')}</span>
                          )}
                          {isBareMetalPkg(pkg)
                            ? <span style={{ fontSize: 10, background: '#e0f2fe', color: '#075985', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>BARE METAL</span>
                            : pkg.fulfillmentType === 'MANUAL' && <span style={{ fontSize: 10, background: '#fef3c7', color: '#92400e', padding: '1px 6px', borderRadius: 4 }}>MANUAL</span>}
                          {pkg.productType === 'VARIANT' && <span style={{ fontSize: 10, background: '#e0e7ff', color: '#4338ca', padding: '1px 6px', borderRadius: 4 }}>{t('variantBadge', { n: pkg.variants?.length || 0 })}</span>}
                        </div>
                      </div>
                    </div>
                  ),
                },
                { key: 'status', header: 'Status', mobileHeader: true, render: (pkg) => <span className={`${styles.statusBadge} ${pkg.isActive ? styles.statusActive : styles.statusInactive}`}>{pkg.isActive ? t('statusActiveBadge') : t('statusArchivedBadge')}</span> },
                { key: 'node', header: 'Node', render: (pkg) => pkg.node?.name || <span style={{ color: '#94a3b8' }}>—</span> },
                {
                  key: 'spec', header: t('colSpec'), cellStyle: { fontSize: '0.8rem' },
                  render: (pkg) => pkg.productType === 'VARIANT'
                    ? <span style={{ color: '#64748b' }}>{pkg.variants?.length || 0} plan</span>
                    : <>{pkg.vcpu} vCPU · {pkg.ramMb >= 1024 ? `${(pkg.ramMb / 1024).toFixed(0)}GB` : `${pkg.ramMb}MB`} · {pkg.diskGb}GB</>,
                },
                { key: 'price', header: t('colPriceMonth'), render: (pkg) => pkg.productType === 'VARIANT' ? t('fromPrice', { price: formatPrice(Number(pkg.priceMonthly)) }) : formatPrice(Number(pkg.priceMonthly)) },
                { key: 'stock', header: t('colStock'), render: (pkg) => pkg.stock },
                { key: 'orders', header: 'Order', render: (pkg) => pkg._count?.orders || 0 },
                {
                  key: 'action', header: t('colAction'), mobileFullWidth: true,
                  render: (pkg) => {
                    const boosted = pkg.premiumUntil && new Date(pkg.premiumUntil) > new Date();
                    return (
                      <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                        <button className={styles.actionBtn} onClick={() => openEditor(pkg)}><Pencil size={12} /> {tc('edit')}</button>
                        <button
                          className={styles.actionBtn}
                          style={boosted ? { background: '#f0fdfa', color: '#0f766e', borderColor: '#99f6e4' } : { background: '#fef9c3', color: '#854d0e', borderColor: '#fde047' }}
                          onClick={() => setBoostPkg(pkg)}
                          title={boosted ? t('premiumActiveTitle') : t('boostTitle')}
                        >
                          <Sparkles size={11} /> {boosted ? 'Premium' : 'Boost'}
                        </button>
                        <button
                          className={styles.actionBtn}
                          onClick={() => handleArchive(pkg)}
                          title={pkg.isActive ? t('archiveTitle') : t('restoreTitle')}
                        >
                          {pkg.isActive ? <><Archive size={12} /> {t('archiveBtn')}</> : <><ArchiveRestore size={12} /> {t('activateBtn')}</>}
                        </button>
                        <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => handleDelete(pkg)} title={t('deleteTitle')}><Trash2 size={12} /> {tc('delete')}</button>
                      </div>
                    );
                  },
                },
              ]}
            />
          )}
        </>
      )}

      {boostPkg && (
        <PremiumBoostModal
          pkg={boostPkg}
          onClose={() => setBoostPkg(null)}
          onSuccess={() => { setBoostPkg(null); loadData(); }}
        />
      )}
    </>
  );
}

/**
 * Modal for buying a Premium boost. Shows the available tiers + currently
 * active premium expiry (if any) + wallet balance. Wallet-charged on submit;
 * the parent reloads packages on success so the row's "Premium" pill appears.
 */
function PremiumBoostModal({ pkg, onClose, onSuccess }) {
  const [tiers, setTiers] = useState([]);
  const [wallet, setWallet] = useState(0);
  const [picked, setPicked] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [premiumUntil, setPremiumUntil] = useState(pkg.premiumUntil || null);
  const { addToast } = useToast();
  const t = useTranslations('sellerPackages');
  const tc = useTranslations('common');

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/api/seller/packages/${pkg.id}/premium`),
      api.get('/api/buyer/wallet').catch(() => ({ balance: 0 })),
    ]).then(([prem, wal]) => {
      if (!active) return;
      setTiers(prem.tiers || []);
      setPremiumUntil(prem.premiumUntil);
      setWallet(Number(wal.spendableBalance ?? wal.balance ?? 0));
      if ((prem.tiers || []).length > 0) setPicked(prem.tiers[0].days);
      setLoading(false);
    });
    return () => { active = false; };
  }, [pkg.id]);

  async function submit() {
    if (!picked) return;
    setSubmitting(true);
    try {
      await api.post(`/api/seller/packages/${pkg.id}/premium`, { days: picked });
      addToast(t('boostSuccess'), 'success');
      onSuccess();
    } catch (e) {
      addToast(e.message || t('boostError'), 'error');
      setSubmitting(false);
    }
  }

  const pickedTier = tiers.find((tier) => tier.days === picked);
  const isActiveNow = premiumUntil && new Date(premiumUntil) > new Date();

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: 16,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 14, padding: 24,
        maxWidth: 520, width: '100%',
        boxShadow: '0 24px 60px rgba(15,23,42,0.3)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={20} color="#0d9488" />
            <h3 style={{ margin: 0, fontSize: 18 }}>Boost Premium</h3>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: 13, color: '#475569', marginTop: 0, marginBottom: 14 }}>
          {t.rich('boostDesc', { b: (c) => <strong>{c}</strong>, name: pkg.name })}
        </p>

        {isActiveNow && (
          <div style={{
            background: '#f0fdfa', border: '1px solid #99f6e4',
            borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#134e4a',
            marginBottom: 14,
          }}>
            {t.rich('premiumActiveUntil', { b: (c) => <strong>{c}</strong>, date: new Date(premiumUntil).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) })}
          </div>
        )}

        {loading ? (
          <div style={{ padding: 20, textAlign: 'center' }}><div className="spinner" /></div>
        ) : tiers.length === 0 ? (
          <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
            {t('noTiers')}
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${tiers.length}, 1fr)`, gap: 8, marginBottom: 14 }}>
              {tiers.map((tier) => {
                const active = picked === tier.days;
                return (
                  <button
                    key={tier.days}
                    onClick={() => setPicked(tier.days)}
                    style={{
                      background: active ? 'rgba(13,148,136,0.08)' : '#fff',
                      border: `2px solid ${active ? '#0d9488' : '#e2e8f0'}`,
                      borderRadius: 10, padding: '12px 8px',
                      cursor: 'pointer',
                      transition: 'all 150ms ease',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: 18, fontWeight: 800, color: active ? '#0f766e' : '#0f172a' }}>
                      {t('tierDays', { n: tier.days })}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      Rp {tier.price.toLocaleString('id-ID')}
                    </div>
                    {tier.days === 30 && (
                      <div style={{ marginTop: 4, fontSize: 9, color: '#dc2626', fontWeight: 700 }}>{t('popular')}</div>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{
              background: '#f8fafc', borderRadius: 10, padding: 14,
              fontSize: 13, color: '#475569', marginBottom: 14,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span>{t('walletBalance')}</span>
                <strong>Rp {wallet.toLocaleString('id-ID')}</strong>
              </div>
              {pickedTier && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t('payNow')}</span>
                  <strong style={{ color: '#0d9488' }}>Rp {pickedTier.price.toLocaleString('id-ID')}</strong>
                </div>
              )}
              {pickedTier && wallet < pickedTier.price && (
                <div style={{ marginTop: 6, fontSize: 11, color: '#b91c1c' }}>
                  {t('walletShort')}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={onClose}
                style={{
                  background: '#fff', color: '#475569',
                  border: '1px solid #e2e8f0', borderRadius: 8,
                  padding: '9px 14px', fontSize: 13, fontWeight: 500,
                  cursor: 'pointer',
                }}
              >{tc('cancel')}</button>
              <button
                onClick={submit}
                disabled={submitting || !pickedTier || wallet < (pickedTier?.price || 0)}
                style={{
                  background: !pickedTier || wallet < (pickedTier?.price || 0) ? '#cbd5e1' : '#0d9488',
                  color: '#fff', border: 'none', borderRadius: 8,
                  padding: '9px 18px', fontSize: 13, fontWeight: 600,
                  cursor: submitting ? 'default' : 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                }}
              >
                <Check size={14} />
                {submitting ? tc('processing') : t('payAndBoost')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
