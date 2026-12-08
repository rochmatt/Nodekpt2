'use client';

// Seller package editor: which plans of the current product a VPS of this package may upgrade to
// (buyer VPS page, Upgrade tab). Saved on its own, separate from the package form.
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { TrendingUp, Save } from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import styles from '../../../../components/dashboard.module.css';

export default function UpgradeTargets({ packageId }) {
  const t = useTranslations('sellerPackages');
  const locale = useLocale();
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    api.get(`/api/seller/packages/${packageId}/upgrade-targets`)
      .then((d) => { if (active) { setData(d); setPicked(d.selected || []); } })
      .catch((e) => { if (active) setError(e.message || t('upgradeLoadError')); });
    return () => { active = false; };
  }, [packageId, t]);

  async function save() {
    setSaving(true);
    try {
      const d = await api.put(`/api/seller/packages/${packageId}/upgrade-targets`, { targetIds: picked });
      setData(d);
      setPicked(d.selected || []);
      addToast(t('upgradeSaved'), 'success');
    } catch (e) {
      addToast(e.message || t('upgradeLoadError'), 'error');
    } finally {
      setSaving(false);
    }
  }

  const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
  const gb = (mb) => (Number(mb) / 1024).toLocaleString(locale, { maximumFractionDigits: 1 });
  // A single-plan package has no other plan to move to inside itself.
  const candidates = data?.candidates || [];
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div className={styles.card} style={{ padding: '1.25rem', marginTop: '1.25rem' }}>
      <h3 className={styles.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <TrendingUp size={16} aria-hidden="true" /> {t('upgradeTitle')}
      </h3>
      <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 14px', lineHeight: 1.55 }}>{t('upgradeHint')}</p>
      {error && <p role="alert" style={{ color: 'var(--tw-red-700)', fontSize: 13, margin: 0 }}>{error}</p>}
      {!error && !data && <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: 0 }}>{t('upgradeLoading')}</p>}
      {data && candidates.length === 0 && <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: 0 }}>{t('upgradeEmpty')}</p>}
      {data && candidates.length > 0 && (
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8 }}>
          <legend className="sr-only">{t('upgradeTitle')}</legend>
          {candidates.map((c) => {
            return (
              <label key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', border: '1px solid var(--border-color)', borderRadius: 7, cursor: 'pointer', background: picked.includes(c.id) ? 'var(--tint-accent-bg)' : 'var(--bg-card)' }}>
                <input type="checkbox" checked={picked.includes(c.id)} onChange={() => toggle(c.id)} style={{ marginTop: 3 }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 600, fontSize: 14, overflowWrap: 'anywhere' }}>
                    {c.name}
                  </span>
                  <span style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {[c.autoSelectNode ? t('upgradeNodeAuto') : c.nodeName, c.location,
                      t('upgradePlanSpec', { price: rp(c.priceMonthly), cpu: c.vcpu, ram: gb(c.ramMb), disk: c.diskGb })].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {data && (
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving}
          style={{ marginTop: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Save size={14} aria-hidden="true" /> {saving ? t('upgradeSaving') : t('upgradeSave')}
        </button>
      )}
    </div>
  );
}
