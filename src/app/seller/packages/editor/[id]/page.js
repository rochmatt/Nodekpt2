'use client';

/**
 * Dedicated package editor PAGE (create + edit). Replaces the old inline
 * "popup" form on /seller/packages — a full page has room for the complete VPS
 * configurator plus media (cover/gallery images + a promo video embed).
 *
 * Route: /seller/packages/editor/[id]
 *   - id = 'new'  → create a VPS package (bare metal is created on the Bare
 *     Metal page; it can only be EDITED here once it exists).
 *   - id = <uuid> → edit that package. VPS packages get the full form; BAREMETAL
 *     packages get read-only hardware + editable listing (name/desc/price) +
 *     media, and a link to the Bare Metal page for hardware / BMC / add-ons.
 *
 * Save targets differ by type:
 *   - VPS      → POST/PUT /api/seller/packages
 *   - BAREMETAL→ PATCH /api/seller/baremetal/servers/:boxId/listing (we round-trip
 *     the box's existing hourly/add-on config so the listing endpoint's
 *     replace-semantics can't wipe settings managed on the Bare Metal page).
 */

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Server, HardDrive, ExternalLink, Cpu, Database, Network, MapPin, Image as ImageIcon, Save, Globe, Router, Wifi, Copy, Trash2, Plus, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../../../../lib/api';
import { useToast } from '../../../../components/Toast';
import PackageImageManager from '../../../../components/PackageImageManager';
import styles from '../../../../components/dashboard.module.css';
import ve from './variantEditor.module.css';
import { PageSkeleton } from '../../../../components/Skeleton';
import { useBreadcrumbTitle } from '../../../../components/Breadcrumbs';
import { toEmbedUrl, isEmbeddableOrEmpty } from '../../../../lib/videoEmbed';
import UpgradeTargets from './UpgradeTargets';

const FAMILY_EMOJI = {
  ubuntu: '🟧', debian: '🌀', alma: '🐂', centos: '🌐', rocky: '🪨', windows: '🪟', custom: '💿',
};

function formatPrice(p) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(p || 0);
}

const defaultFeatures = { console: true, restart: true, stop: true, reinstall: true };

function makeEmptyForm() {
  return {
    fulfillmentType: 'AUTO', productType: 'SINGLE',
    nodeId: '', autoSelectNode: false, autoApprove: false, name: '', description: '',
    videoUrl: '',
    vcpu: 1, ramMb: 1024, diskGb: 20, bandwidthGb: '', bandwidthMbps: '',
    location: '',
    ipMode: 'NAT', publicIpSurchargeMonthly: '', publicIpSetupFee: '', publicIpFreeMinRamGb: '',
    priceMonthly: '', priceQuarterly: '', priceSemiannual: '', priceYearly: '', priceBiennial: '',
    hourlyBillingEnabled: false, priceHourly: '',
    osTemplates: [], stock: 10, features: { ...defaultFeatures },
    variants: [],
    // Bare-metal listing extras (mirror the old "Edit listing" modal). Ignored for VPS.
    hourlyMinHours: '', addonsEnabled: false,
    addonPriceRamGb: '', addonMaxRamGb: '', addonStepRamGb: '',
    addonPriceDiskGb: '', addonMaxDiskGb: '', addonStepDiskGb: '', addonLeadTimeHours: '',
    addonIpv4Enabled: false, addonPriceIpv4: '', // extra-IPv4 add-on: on/off + per-IP monthly price
    addonIpv4Blocks: [], // subnet-block prices: [{ prefix, priceMonthly }]
  };
}

const str = (v) => (v != null ? String(v) : '');

// Cap the name + description (both editors) so the marketplace card / detail page
// stay tidy (short title, no wall of text). Shown as live counters next to the field.
const NAME_MAX = 80;
const DESC_MAX = 500;

/**
 * VirtFusion picks each server's IPv4 from its own IP blocks, so a package on such a node keeps
 * the default IP type (NAT, no public-IP surcharge); the backend refuses anything else.
 */
function vfIpLockedFor(form, nodes) {
  const typeOf = (id) => nodes.find((n) => n.id === id)?.type;
  return form.fulfillmentType === 'AUTO' && (
    (!form.autoSelectNode && typeOf(form.nodeId) === 'VIRTFUSION')
    || (form.productType === 'VARIANT' && form.variants.some((v) => typeOf(v.nodeId) === 'VIRTFUSION'))
  );
}

function emptyVariant(sortOrder = 0) {
  return {
    name: '', provider: '', nodeId: '',
    vcpu: 1, ramMb: 1024, diskGb: 20,
    bandwidthGb: '', bandwidthMbps: '',
    priceMonthly: '', priceQuarterly: '', priceSemiannual: '', priceYearly: '', priceBiennial: '',
    priceHourly: '',
    stock: 10, isActive: true, sortOrder,
  };
}

// Populate the form from a loaded package (mirror of the old startEdit mapping).
function formFromPackage(pkg) {
  return {
    fulfillmentType: pkg.fulfillmentType || 'AUTO',
    productType: pkg.productType || 'SINGLE',
    nodeId: pkg.nodeId || pkg.node?.id || '',
    autoSelectNode: !!pkg.autoSelectNode,
    autoApprove: !!pkg.autoApprove,
    name: pkg.name, description: pkg.description || '',
    videoUrl: pkg.videoUrl || '',
    vcpu: pkg.vcpu, ramMb: pkg.ramMb, diskGb: pkg.diskGb,
    bandwidthGb: pkg.bandwidthGb || '',
    bandwidthMbps: pkg.bandwidthMbps || '',
    location: pkg.location || '',
    ipMode: pkg.ipMode || 'NAT',
    publicIpSurchargeMonthly: pkg.publicIpSurchargeMonthly != null ? Number(pkg.publicIpSurchargeMonthly) : '',
    publicIpSetupFee: pkg.publicIpSetupFee != null ? Number(pkg.publicIpSetupFee) : '',
    publicIpFreeMinRamGb: pkg.publicIpFreeMinRamGb ?? '',
    priceMonthly: Number(pkg.priceMonthly),
    priceQuarterly: pkg.priceQuarterly ? Number(pkg.priceQuarterly) : '',
    priceSemiannual: pkg.priceSemiannual ? Number(pkg.priceSemiannual) : '',
    priceYearly: pkg.priceYearly ? Number(pkg.priceYearly) : '',
    priceBiennial: pkg.priceBiennial ? Number(pkg.priceBiennial) : '',
    hourlyBillingEnabled: !!pkg.hourlyBillingEnabled,
    priceHourly: pkg.priceHourly ? Number(pkg.priceHourly) : '',
    osTemplates: Array.isArray(pkg.osTemplates) ? pkg.osTemplates : [],
    stock: pkg.stock,
    features: { ...defaultFeatures, ...(pkg.features || {}) },
    // Bare-metal listing extras.
    hourlyMinHours: str(pkg.hourlyMinHours),
    addonsEnabled: pkg.addonPriceRamGb != null || pkg.addonPriceDiskGb != null,
    addonPriceRamGb: str(pkg.addonPriceRamGb), addonMaxRamGb: str(pkg.addonMaxRamGb), addonStepRamGb: str(pkg.addonStepRamGb),
    addonPriceDiskGb: str(pkg.addonPriceDiskGb), addonMaxDiskGb: str(pkg.addonMaxDiskGb), addonStepDiskGb: str(pkg.addonStepDiskGb),
    addonLeadTimeHours: str(pkg.addonLeadTimeHours),
    addonIpv4Enabled: Number(pkg.addonPriceIpv4) > 0 || (Array.isArray(pkg.addonIpv4Blocks) && pkg.addonIpv4Blocks.length > 0),
    addonPriceIpv4: str(pkg.addonPriceIpv4),
    addonIpv4Blocks: Array.isArray(pkg.addonIpv4Blocks) ? pkg.addonIpv4Blocks.map((b) => ({ prefix: Number(b.prefix), priceMonthly: str(b.priceMonthly) })) : [],
    variants: (pkg.variants || []).map((v, i) => ({
      id: v.id,
      name: v.name, provider: v.provider || '',
      nodeId: v.nodeId || '',
      vcpu: v.vcpu, ramMb: v.ramMb, diskGb: v.diskGb,
      bandwidthGb: v.bandwidthGb ?? '', bandwidthMbps: v.bandwidthMbps ?? '',
      priceMonthly: Number(v.priceMonthly),
      priceQuarterly: v.priceQuarterly ? Number(v.priceQuarterly) : '',
      priceSemiannual: v.priceSemiannual ? Number(v.priceSemiannual) : '',
      priceYearly: v.priceYearly ? Number(v.priceYearly) : '',
      priceBiennial: v.priceBiennial ? Number(v.priceBiennial) : '',
      priceHourly: v.priceHourly ? Number(v.priceHourly) : '',
      stock: v.stock, isActive: v.isActive, sortOrder: v.sortOrder ?? i,
    })),
  };
}

export default function PackageEditorPage() {
  const t = useTranslations('sellerPackages');
  const tc = useTranslations('common');
  const tb = useTranslations('sellerBaremetal'); // reuse the listing-field labels
  const router = useRouter();
  const params = useParams();
  const routeId = Array.isArray(params.id) ? params.id[0] : params.id;
  const isNew = routeId === 'new';

  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [nodes, setNodes] = useState([]);
  const [osCatalog, setOsCatalog] = useState([]);
  const [nodeOsMap, setNodeOsMap] = useState({});
  // nodeId → { slug: { ramMb, diskGb, vcpu } }: smallest plan a VirtFusion node offers that OS on
  const [nodeOsNeeds, setNodeOsNeeds] = useState({});
  const [pkg, setPkg] = useState(null);          // loaded package (edit mode)
  const [box, setBox] = useState(null);          // bare-metal hardware (read-only)
  const [savedId, setSavedId] = useState(null);  // package id once it exists (for image manager)
  const [form, setForm] = useState(makeEmptyForm());

  const isBareMetal = !!(pkg && (pkg.bareMetalServerId || pkg.fulfillmentType === 'BAREMETAL'));
  const vfIpLocked = vfIpLockedFor(form, nodes);

  async function load() {
    setLoading(true);
    try {
      const [nodeData, osData] = await Promise.all([
        api.get('/api/seller/nodes').catch(() => ({ nodes: [] })),
        fetch('/api/public/os-images.json').then((r) => r.json()).catch(() => ({ images: [] })),
      ]);
      setNodes(nodeData.nodes || []);
      setOsCatalog(osData.images || []);

      if (!isNew) {
        const pkgData = await api.get('/api/seller/packages');
        const found = (pkgData.packages || []).find((p) => p.id === routeId);
        if (!found) { addToast(t('pkgNotFound'), 'error'); router.push('/seller/packages'); return; }
        setPkg(found);
        setSavedId(found.id);
        setForm(formFromPackage(found));
        if (found.bareMetalServerId) {
          api.get(`/api/seller/baremetal/servers/${found.bareMetalServerId}`)
            .then((r) => setBox(r?.server || r || null)).catch(() => {});
        }
      }
    } finally { setLoading(false); }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [routeId]);

  // Per-node OS availability when a node is picked.
  useEffect(() => {
    if (!form.nodeId || nodeOsMap[form.nodeId]) return;
    api.get(`/api/seller/nodes/${form.nodeId}/os-images`)
      .then((r) => {
        const detected = (r.items || []).filter((i) => i.detected).map((i) => i.slug);
        const needs = Object.fromEntries((r.items || []).filter((i) => i.detected && i.needs).map((i) => [i.slug, i.needs]));
        setNodeOsNeeds((prev) => ({ ...prev, [form.nodeId]: needs }));
        setNodeOsMap((prev) => ({ ...prev, [form.nodeId]: detected }));
      })
      .catch(() => {});
  }, [form.nodeId, nodeOsMap]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.videoUrl && !isEmbeddableOrEmpty(form.videoUrl)) {
      addToast(t('videoInvalid'), 'error');
      return;
    }
    setSaving(true);
    try {
      if (isBareMetal) {
        const bmServerId = pkg.bareMetalServerId;
        // Pool listings are managed on the Bare Metal page (no single bound box to
        // PATCH here). Kelola Paket routes those away, but guard direct URLs too.
        if (!bmServerId) { addToast(tb('poolManageOnBareMetal'), 'info'); return; }
        if (!(Number(form.priceMonthly) > 0)) { addToast(tb('priceRequired'), 'error'); return; }
        // Full listing payload — mirrors the old "Edit listing" modal exactly, so
        // the box's hourly + hardware-add-on config is set from the form (no wipe).
        const hourly = !!form.hourlyBillingEnabled;
        const payload = {
          name: form.name,
          description: form.description ?? '',
          priceMonthly: Number(form.priceMonthly),
          hourlyBillingEnabled: hourly,
          priceHourly: hourly ? Number(form.priceHourly) : undefined,
          hourlyMinHours: hourly ? Math.max(0, Math.floor(Number(form.hourlyMinHours) || 0)) : undefined,
          features: { console: !!form.features.console, restart: !!form.features.restart, stop: !!form.features.stop, reinstall: !!form.features.reinstall },
          videoUrl: form.videoUrl || '',
          // Extra-IPv4 add-on: toggle gates the price; off/blank → backend clears it.
          addonPriceIpv4: form.addonIpv4Enabled ? form.addonPriceIpv4 : '',
          // Subnet-block prices (/30, /29, …). Empty array when the add-on is off or no blocks set.
          addonIpv4Blocks: form.addonIpv4Enabled
            ? (form.addonIpv4Blocks || []).filter((b) => Number(b.priceMonthly) > 0).map((b) => ({ prefix: Number(b.prefix), priceMonthly: Math.floor(Number(b.priceMonthly)) }))
            : [],
          // Add-ons: sent as strings (backend normalizeAddons coerces). Unchecked →
          // blanks so the backend clears the prices (feature off).
          ...(form.addonsEnabled ? {
            addonPriceRamGb: form.addonPriceRamGb, addonMaxRamGb: form.addonMaxRamGb, addonStepRamGb: form.addonStepRamGb,
            addonPriceDiskGb: form.addonPriceDiskGb, addonMaxDiskGb: form.addonMaxDiskGb, addonStepDiskGb: form.addonStepDiskGb,
            addonLeadTimeHours: form.addonLeadTimeHours,
          } : {
            addonPriceRamGb: '', addonMaxRamGb: '', addonStepRamGb: '',
            addonPriceDiskGb: '', addonMaxDiskGb: '', addonStepDiskGb: '', addonLeadTimeHours: '',
          }),
        };
        await api.patch(`/api/seller/baremetal/servers/${bmServerId}/listing`, payload);
        addToast(t('pkgUpdated'), 'success');
        router.push('/seller/packages');
        return;
      }

      const isManual = form.fulfillmentType === 'MANUAL';
      const isVariant = form.productType === 'VARIANT';
      const num = (v) => (v === '' || v == null ? undefined : Number(v));
      const intOrUndef = (v) => (v === '' || v == null ? undefined : parseInt(v, 10));

      const ipMode = (isManual || vfIpLocked) ? 'NAT' : (form.ipMode || 'NAT');
      const payload = {
        fulfillmentType: form.fulfillmentType,
        productType: form.productType,
        nodeId: (isManual || form.autoSelectNode) ? null : form.nodeId,
        autoSelectNode: !isManual && !!form.autoSelectNode,
        autoApprove: !isManual && !!form.autoApprove,
        name: form.name,
        description: form.description ?? '',
        videoUrl: form.videoUrl || '',
        location: form.location,
        ipMode,
        publicIpSurchargeMonthly: (ipMode !== 'NAT' && form.publicIpSurchargeMonthly !== '')
          ? parseFloat(form.publicIpSurchargeMonthly) : null,
        publicIpSetupFee: (ipMode !== 'NAT' && form.publicIpSetupFee !== '')
          ? parseFloat(form.publicIpSetupFee) : null,
        publicIpFreeMinRamGb: (ipMode !== 'NAT' && Number(form.publicIpFreeMinRamGb) >= 1)
          ? Math.floor(Number(form.publicIpFreeMinRamGb)) : null,
        hourlyBillingEnabled: !isManual && !!form.hourlyBillingEnabled,
        priceHourly: (!isManual && form.hourlyBillingEnabled && !isVariant && form.priceHourly !== '')
          ? parseFloat(form.priceHourly) : null,
        osTemplates: isManual ? [] : (Array.isArray(form.osTemplates) ? form.osTemplates : []),
        features: isManual ? undefined : {
          console: !!form.features.console,
          restart: !!form.features.restart,
          stop: !!form.features.stop,
          reinstall: !!form.features.reinstall,
        },
      };

      if (isVariant) {
        payload.variants = form.variants.map((v, i) => ({
          id: v.id || undefined,
          name: v.name,
          provider: v.provider || null,
          nodeId: v.nodeId || null,
          vcpu: parseInt(v.vcpu, 10), ramMb: parseInt(v.ramMb, 10), diskGb: parseInt(v.diskGb, 10),
          bandwidthGb: intOrUndef(v.bandwidthGb), bandwidthMbps: intOrUndef(v.bandwidthMbps),
          priceMonthly: Number(v.priceMonthly),
          priceQuarterly: num(v.priceQuarterly),
          priceSemiannual: num(v.priceSemiannual),
          priceYearly: num(v.priceYearly),
          priceBiennial: num(v.priceBiennial),
          priceHourly: (form.hourlyBillingEnabled ? num(v.priceHourly) : null) ?? null,
          stock: parseInt(v.stock, 10) || 0, isActive: v.isActive !== false, sortOrder: i,
        }));
      } else {
        Object.assign(payload, {
          vcpu: parseInt(form.vcpu, 10), ramMb: parseInt(form.ramMb, 10), diskGb: parseInt(form.diskGb, 10),
          bandwidthGb: intOrUndef(form.bandwidthGb), bandwidthMbps: intOrUndef(form.bandwidthMbps),
          priceMonthly: parseFloat(form.priceMonthly),
          priceQuarterly: form.priceQuarterly ? parseFloat(form.priceQuarterly) : undefined,
          priceSemiannual: form.priceSemiannual ? parseFloat(form.priceSemiannual) : undefined,
          priceYearly: form.priceYearly ? parseFloat(form.priceYearly) : undefined,
          priceBiennial: form.priceBiennial ? parseFloat(form.priceBiennial) : undefined,
          stock: parseInt(form.stock, 10),
        });
      }

      if (savedId) {
        await api.put(`/api/seller/packages/${savedId}`, payload);
        addToast(t('pkgUpdated'), 'success');
        router.push('/seller/packages');
      } else {
        // Create, then switch into edit mode (URL → the new id) so the seller can
        // immediately upload the required product image — the marketplace hides
        // products with no image.
        const r = await api.post('/api/seller/packages', payload);
        addToast(t('pkgCreated'), 'info');
        if (r?.package?.id) {
          router.replace(`/seller/packages/editor/${r.package.id}`);
        } else {
          router.push('/seller/packages');
        }
      }
    } catch (err) {
      addToast(err.message || t('saveError'), 'error');
    } finally { setSaving(false); }
  }

  useBreadcrumbTitle(isNew ? t('newPackageTitle') : pkg?.name);
  if (loading) return <PageSkeleton />;

  const heading = isNew ? t('newPackageTitle') : (isBareMetal ? t('editBareMetalListing') : t('editPackage'));
  // Pool listings have no single bound box to PATCH here — they're managed on the
  // Bare Metal page. Rare (Kelola Paket routes them away); guard direct URLs.
  const bmPool = isBareMetal && !pkg?.bareMetalServerId;
  const typeBadge = isBareMetal ? 'Dedicated' : 'VPS';

  return (
    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
      {/* Header banner — a bit of colour so the page doesn't read flat. */}
      <div style={{
        borderRadius: 16, padding: '20px 22px', marginBottom: 22, color: '#fff',
        background: 'linear-gradient(120deg, #0f766e 0%, #0d9488 55%, #14b8a6 100%)',
        display: 'flex', alignItems: 'center', gap: 16,
        boxShadow: '0 12px 28px rgba(13,148,136,0.28)',
      }}>
        <div style={{ width: 50, height: 50, borderRadius: 13, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {isBareMetal ? <HardDrive size={26} /> : <Server size={26} />}
        </div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.2 }}>{heading}</div>
          <div style={{ fontSize: 13, opacity: 0.9, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pkg?.name || t('editorNewSub')}</div>
        </div>
        <span style={{ marginLeft: 'auto', flexShrink: 0, padding: '5px 13px', borderRadius: 20, background: 'rgba(255,255,255,0.18)', fontSize: 12, fontWeight: 700, letterSpacing: 0.3 }}>{typeBadge}</span>
      </div>

      {bmPool ? (
        <div className={styles.card} style={{ padding: '1.25rem' }}>
          <p style={{ fontSize: 14, color: '#334155', margin: '0 0 14px' }}>{tb('poolManageOnBareMetal')}</p>
          <a href="/seller/baremetal" className="btn btn-primary btn-sm" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {t('bmManageHardware')} <ExternalLink size={14} />
          </a>
          {savedId && (
            <div className="form-group" style={{ marginTop: 20 }}>
              <label className="form-label">{t('productImagesLabel')}</label>
              <PackageImageManager packageId={savedId} required />
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="editorGrid">
            {/* ── LEFT: the configurator / listing fields ── */}
            <div className="editorMain">
              {isBareMetal
                ? <BareMetalListingFields form={form} setForm={setForm} box={box} t={t} tb={tb} />
                : <VpsFields form={form} setForm={setForm} nodes={nodes} osCatalog={osCatalog} nodeOsMap={nodeOsMap} nodeOsNeeds={nodeOsNeeds} t={t} />}
              {!isBareMetal && savedId && pkg?.fulfillmentType === 'AUTO' && <UpgradeTargets packageId={savedId} />}
            </div>

            {/* ── RIGHT: media + sticky save rail ── */}
            <aside className="editorSide">
              <div className={styles.card} style={{ padding: '1.1rem' }}>
                <h3 className={styles.cardTitle} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <ImageIcon size={16} color="#0d9488" /> {t('mediaTitle')}
                </h3>
                <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 14px' }}>{t('mediaHint')}</p>

                <div className="form-group">
                  <label className="form-label">
                    {t('productImagesLabel')} <span style={{ color: '#dc2626' }}>*</span>{' '}
                    <span style={{ fontSize: 11, fontWeight: 400, color: '#64748b' }}>{t('imagesRequired')}</span>
                  </label>
                  {savedId ? (
                    <PackageImageManager packageId={savedId} required />
                  ) : (
                    <div style={{ padding: 12, background: '#fff7ed', border: '1px dashed #fdba74', borderRadius: 8, fontSize: 13, color: '#9a3412' }}>
                      {t('saveFirstImages')}
                    </div>
                  )}
                </div>

                <VideoField value={form.videoUrl} onChange={(v) => setForm({ ...form, videoUrl: v })} t={t} />
              </div>

              {/* Sticky-ish save rail */}
              <div className={styles.card} style={{ padding: '1rem 1.1rem', marginTop: 16, borderTop: '3px solid #0d9488' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}
                  style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <Save size={16} /> {saving ? tc('saving') : (savedId ? t('updatePackage') : t('createBtn'))}
                </button>
                <button type="button" className="btn" onClick={() => router.push('/seller/packages')}
                  style={{ width: '100%', marginTop: 8 }}>
                  {tc('cancel')}
                </button>
              </div>
            </aside>
          </div>
        </form>
      )}

      <style jsx>{`
        .editorGrid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 380px;
          gap: 20px;
          align-items: start;
        }
        .editorSide { position: sticky; top: 12px; }
        @media (max-width: 940px) {
          .editorGrid { grid-template-columns: minmax(0, 1fr); }
          .editorSide { position: static; }
        }
      `}</style>
    </div>
  );
}

// ── Promo video: URL input + live embed preview ──────────────────────────────
function VideoField({ value, onChange, t }) {
  const embed = toEmbedUrl(value);
  const invalid = !!(value && value.trim() && !embed);
  return (
    <div className="form-group" style={{ marginTop: '1.25rem' }}>
      <label className="form-label" htmlFor="pkg-video">{t('videoLabel')}</label>
      <input id="pkg-video" className="form-input" value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="https://youtu.be/… / https://vimeo.com/…" />
      <p style={{ fontSize: 11, color: invalid ? '#dc2626' : 'var(--text-tertiary, #64748b)', margin: '4px 0 0' }}>
        {invalid ? t('videoInvalid') : t('videoHint')}
      </p>
      {embed && (
        <div style={{ marginTop: 10, position: 'relative', paddingTop: '56.25%', borderRadius: 8, overflow: 'hidden', border: '1px solid #e2e8f0', maxWidth: 480 }}>
          <iframe src={embed} title="video preview"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
        </div>
      )}
    </div>
  );
}

// ── Bare-metal editor: read-only hardware + FULL listing form (merged from the
// old "Edit listing" modal — pricing, hourly, hardware add-ons, buyer buttons). ─
function BareMetalListingFields({ form, setForm, box, t, tb }) {
  const set = (k, v) => setForm({ ...form, [k]: v });
  const feats = form.features || {};
  const setFeat = (k, v) => setForm({ ...form, features: { ...feats, [k]: v } });
  const minH = Math.floor(Number(form.hourlyMinHours) || 0);
  const specRow = (Icon, label, val) => val ? (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
      <Icon size={15} color="#0d9488" /> <span style={{ color: '#64748b', minWidth: 70 }}>{label}</span> <strong>{val}</strong>
    </div>
  ) : null;
  return (
    <>
      {/* Hardware — read-only; owned by the Bare Metal page. */}
      <div className={styles.card} style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>{t('bmHardwareTitle')}</h3>
          <a href="/seller/baremetal" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#0d9488', textDecoration: 'none' }}>
            {t('bmManageHardware')} <ExternalLink size={13} />
          </a>
        </div>
        {box ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {specRow(Cpu, 'CPU', box.cpu)}
            {specRow(Database, 'RAM', box.ramGb ? `${box.ramGb} GB` : null)}
            {specRow(HardDrive, 'Storage', box.disks)}
            {specRow(Network, 'Network', box.bandwidth)}
            {specRow(MapPin, t('locationLabel'), box.location)}
            {/* IP / network detail of the box being edited. Each row hides when
                empty, so a box without a stored IP simply shows nothing extra. */}
            {(box.hostname || box.ip || box.gateway || box.netmask || box.macAddress) && (
              <>
                <div style={{ height: 1, background: 'var(--border-subtle, #e2e8f0)', margin: '4px 0' }} />
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: '#94a3b8' }}>{t('bmNetTitle')}</div>
                {specRow(Server, 'Hostname', box.hostname)}
                {specRow(Globe, 'IP', box.ip)}
                {specRow(Router, 'Gateway', box.gateway)}
                {specRow(Network, 'Netmask', box.netmask)}
                {specRow(Wifi, 'MAC', box.macAddress)}
              </>
            )}
          </div>
        ) : (
          <p style={{ fontSize: 12.5, color: '#94a3b8', margin: 0 }}>{t('bmHardwareHint')}</p>
        )}
      </div>

      {/* Info listing — name + description in their own card. */}
      <div className={styles.card} style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('bmInfoTitle')}</h3>
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <label className="form-label" htmlFor="bm-name" style={{ margin: 0 }}>{tb('listingName')}</label>
            <span style={{ fontSize: 11, fontWeight: 700, color: (form.name?.length || 0) >= NAME_MAX ? '#dc2626' : '#94a3b8' }}>
              {form.name?.length || 0}/{NAME_MAX}
            </span>
          </div>
          <input id="bm-name" className="form-input" value={form.name} onChange={(e) => set('name', e.target.value)} required minLength={2} maxLength={NAME_MAX} />
        </div>
        <div className="form-group" style={{ marginTop: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <label className="form-label" htmlFor="bm-desc" style={{ margin: 0 }}>{tb('descriptionLabel')}</label>
            <span style={{ fontSize: 11, fontWeight: 700, color: (form.description?.length || 0) >= DESC_MAX ? '#dc2626' : '#94a3b8' }}>
              {form.description?.length || 0}/{DESC_MAX}
            </span>
          </div>
          <textarea id="bm-desc" className="form-input" rows={9} maxLength={DESC_MAX} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder={tb('descriptionPh')} style={{ resize: 'vertical', minHeight: 190 }} />
          <p style={{ fontSize: 11, color: '#94a3b8', margin: '5px 0 0' }}>{tb('descriptionMaxHint', { max: DESC_MAX })}</p>
        </div>
      </div>

      {/* Harga & sewa — monthly price + hourly rental, its own card. */}
      <div className={styles.card} style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('bmPriceTitle')}</h3>
        <div className="form-group" style={{ maxWidth: 320 }}>
          <label className="form-label" htmlFor="bm-price">{tb('priceMonthly')} <span style={{ color: '#dc2626' }}>*</span></label>
          <input id="bm-price" className="form-input" type="number" min={1} value={form.priceMonthly} onChange={(e) => set('priceMonthly', e.target.value)} required placeholder="e.g. 1500000" />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#334155', margin: '16px 0 4px', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!form.hourlyBillingEnabled} onChange={(e) => set('hourlyBillingEnabled', e.target.checked)} /> {tb('enableHourly')}
        </label>
        {form.hourlyBillingEnabled && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginTop: 8 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-pricehr">{tb('priceHourly')}</label>
              <input id="bm-pricehr" className="form-input" type="number" min={0} value={form.priceHourly} onChange={(e) => set('priceHourly', e.target.value)} placeholder="e.g. 2500" />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bm-minh">{tb('minHours')}</label>
              <input id="bm-minh" className="form-input" type="number" min={0} step={1} value={form.hourlyMinHours} onChange={(e) => set('hourlyMinHours', e.target.value)} placeholder={tb('minHoursPh')} />
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '5px 0 0', lineHeight: 1.4 }}>
                {minH > 0
                  ? tb('minHoursHintActive', { hours: minH }) + (Number(form.priceHourly) > 0 ? ' ' + tb('minHoursHintBalance', { amount: (minH * Number(form.priceHourly)).toLocaleString('id-ID') }) : '')
                  : tb('minHoursHintNone')}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add-on opsional — hardware + IPv4, its own card. */}
      <div className={styles.card} style={{ padding: '1.25rem', marginBottom: '1.25rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{t('bmAddonTitle')}</h3>

        {/* Hardware add-ons */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#334155', margin: '2px 0 4px', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!form.addonsEnabled} onChange={(e) => set('addonsEnabled', e.target.checked)} /> {tb('addonsEnable')}
        </label>
        {form.addonsEnabled && (
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 9, padding: '12px 13px 4px', marginTop: 8, background: '#f8fafc' }}>
            <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 11, lineHeight: 1.45 }}>{tb('addonsHint')}</div>
            {[
              { k: 'Ram', unit: 'GB RAM', ph: '25000', phMax: '64', phStep: '16' },
              { k: 'Disk', unit: 'GB storage', ph: '1500', phMax: '2048', phStep: '512' },
            ].map(({ k, unit, ph, phMax, phStep }) => (
              <div key={k} style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>{tb(`addon${k}Title`)}</div>
                <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <label className="form-label" style={{ fontSize: 11 }}>{tb('addonPricePerGb')}</label>
                    <input className="form-input" type="number" min={0} value={form[`addonPrice${k}Gb`]} onChange={(e) => set(`addonPrice${k}Gb`, e.target.value)} placeholder={ph} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: 11 }}>{tb('addonMax')}</label>
                    <input className="form-input" type="number" min={0} value={form[`addonMax${k}Gb`]} onChange={(e) => set(`addonMax${k}Gb`, e.target.value)} placeholder={phMax} />
                  </div>
                  <div>
                    <label className="form-label" style={{ fontSize: 11 }}>{tb('addonStep')}</label>
                    <input className="form-input" type="number" min={0} value={form[`addonStep${k}Gb`]} onChange={(e) => set(`addonStep${k}Gb`, e.target.value)} placeholder={phStep} />
                  </div>
                </div>
                {Number(form[`addonPrice${k}Gb`]) > 0 && !(Number(form[`addonMax${k}Gb`]) > 0) && (
                  <div style={{ fontSize: 11, color: '#c2410c', marginTop: 5 }}>{tb('addonNeedsMax', { unit })}</div>
                )}
              </div>
            ))}
            <div className="form-group" style={{ maxWidth: 200 }}>
              <label className="form-label">{tb('addonLeadTime')}</label>
              <input className="form-input" type="number" min={1} value={form.addonLeadTimeHours} onChange={(e) => set('addonLeadTimeHours', e.target.value)} placeholder="72" />
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '5px 0 0', lineHeight: 1.4 }}>{tb('addonLeadTimeHint')}</p>
            </div>
          </div>
        )}

        <div style={{ height: 1, background: 'var(--border-subtle, #e2e8f0)', margin: '16px 0' }} />

        {/* Extra-IPv4 add-on — on/off toggle gates the per-IP monthly price. */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: '#334155', margin: '2px 0 4px', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!form.addonIpv4Enabled} onChange={(e) => set('addonIpv4Enabled', e.target.checked)} /> {tb('addonIpv4Enable')}
        </label>
        {form.addonIpv4Enabled && (
          <div className="form-group" style={{ marginTop: 8, maxWidth: 340 }}>
            <label className="form-label" htmlFor="bm-ipv4">{tb('addonIpv4Title')}</label>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 13, color: '#94a3b8', pointerEvents: 'none' }}>Rp</span>
              <input id="bm-ipv4" className="form-input" type="number" min={0} step={1000} value={form.addonPriceIpv4} onChange={(e) => set('addonPriceIpv4', e.target.value)} placeholder="15000" style={{ paddingLeft: 34 }} />
            </div>
            <p style={{ fontSize: 11, color: '#94a3b8', margin: '5px 0 0', lineHeight: 1.4 }}>{tb('addonIpv4Hint')}</p>

            {/* Subnet-block prices (/30, /29, …) — each a flat monthly price, distinct from per-IP above. */}
            <div style={{ marginTop: 16, maxWidth: 440 }}>
              <label className="form-label">{tb('addonIpv4BlocksTitle')}</label>
              {(form.addonIpv4Blocks || []).map((b, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <select className="form-input" value={b.prefix} style={{ width: 116, flexShrink: 0 }}
                    onChange={(e) => { const v = [...form.addonIpv4Blocks]; v[i] = { ...v[i], prefix: Number(e.target.value) }; set('addonIpv4Blocks', v); }}>
                    {[31, 30, 29, 28, 27, 26, 25, 24].map((p) => <option key={p} value={p}>/{p} · {2 ** (32 - p)} IP</option>)}
                  </select>
                  <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 13, color: '#94a3b8', pointerEvents: 'none' }}>Rp</span>
                    <input className="form-input" type="number" min={0} step={1000} value={b.priceMonthly} placeholder="150000" style={{ paddingLeft: 34 }}
                      onChange={(e) => { const v = [...form.addonIpv4Blocks]; v[i] = { ...v[i], priceMonthly: e.target.value }; set('addonIpv4Blocks', v); }} />
                  </div>
                  <button type="button" aria-label="Hapus" onClick={() => set('addonIpv4Blocks', form.addonIpv4Blocks.filter((_, j) => j !== i))}
                    style={{ border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', borderRadius: 8, padding: '7px 11px', fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}>✕</button>
                </div>
              ))}
              <button type="button" onClick={() => set('addonIpv4Blocks', [...(form.addonIpv4Blocks || []), { prefix: 30, priceMonthly: '' }])}
                style={{ border: '1px dashed #c7d2fe', background: '#eef2ff', color: '#4338ca', borderRadius: 8, padding: '7px 13px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                + {tb('addonIpv4BlockAdd')}
              </button>
              <p style={{ fontSize: 11, color: '#94a3b8', margin: '6px 0 0', lineHeight: 1.4 }}>{tb('addonIpv4BlocksHint')}</p>
            </div>
          </div>
        )}
      </div>

      {/* Kontrol buyer — power buttons shown to the buyer, its own card. */}
      <div className={styles.card} style={{ padding: '1.25rem' }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: '1rem' }}>{tb('buttonsShown')}</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          {[['restart', tb('btnRestart')], ['stop', tb('btnStop')], ['reinstall', tb('btnReinstall')], ['console', tb('btnConsole')]].map(([k, lbl]) => (
            <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={!!feats[k]} onChange={(e) => setFeat(k, e.target.checked)} /> {lbl}
            </label>
          ))}
        </div>
      </div>
    </>
  );
}

// ── VPS editor: the full configurator (moved from the old inline form) ───────
function VpsFields({ form, setForm, nodes, osCatalog, nodeOsMap, nodeOsNeeds = {}, t }) {
  const vfIpLocked = vfIpLockedFor(form, nodes);
  // Plan sizes this package sells on the picked node (variants pinned to another node excluded).
  const planSpecs = (form.productType === 'VARIANT'
    ? form.variants.filter((v) => !v.nodeId || v.nodeId === form.nodeId)
    : [form]).map((p) => ({ ramMb: Number(p.ramMb) || 0, diskGb: Number(p.diskGb) || 0, vcpu: Number(p.vcpu) || 0 }));
  return (
    <div className={styles.card} style={{ padding: '1.25rem' }}>
      {/* Jenis pemenuhan + jenis produk */}
      <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 18 }}>
        <SegToggle
          label={t('fulfillmentLabel')}
          value={form.fulfillmentType}
          options={[
            { value: 'AUTO', label: t('autoLabel'), hint: t('autoHint') },
            { value: 'MANUAL', label: t('manualLabel'), hint: t('manualHint') },
          ]}
          onChange={(v) => setForm({ ...form, fulfillmentType: v })}
        />
        <SegToggle
          label={t('productTypeLabel')}
          value={form.productType}
          options={[
            { value: 'SINGLE', label: t('singleLabel'), hint: t('singleHint') },
            { value: 'VARIANT', label: t('variantOptLabel'), hint: t('variantOptHint') },
          ]}
          onChange={(v) => setForm({ ...form, productType: v, variants: v === 'VARIANT' && form.variants.length === 0 ? [emptyVariant(0)] : form.variants })}
        />
      </div>

      <div className={styles.formGrid}>
        {form.fulfillmentType === 'AUTO' && (
          <div className="form-group">
            <label className="form-label" htmlFor="pkg-node">Node</label>
            <select id="pkg-node" className="form-input" value={form.nodeId}
              onChange={(e) => setForm({ ...form, nodeId: e.target.value })}
              required={!form.autoSelectNode} disabled={form.autoSelectNode}
              style={form.autoSelectNode ? { opacity: 0.5 } : undefined}>
              <option value="">{t('selectNode')}</option>
              {nodes.map((n) => <option key={n.id} value={n.id}>{n.name} ({n.type})</option>)}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.autoSelectNode} onChange={(e) => setForm({ ...form, autoSelectNode: e.target.checked })} />
              <span>{t.rich('autoSelectLabel', { b: (c) => <strong>{c}</strong> })}</span>
            </label>
            {form.autoSelectNode && (
              <p style={{ fontSize: 11, color: '#0d9488', margin: '4px 0 0' }}>{t('autoSelectHint')}</p>
            )}
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 13, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.autoApprove} onChange={(e) => setForm({ ...form, autoApprove: e.target.checked })} />
              <span>{t.rich('autoApproveLabel', { b: (c) => <strong>{c}</strong> })}</span>
            </label>
            {form.autoApprove && (
              <p style={{ fontSize: 11, color: '#0d9488', margin: '4px 0 0' }}>{t('autoApproveHint')}</p>
            )}
          </div>
        )}
        <div className="form-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <label className="form-label" htmlFor="pkg-name" style={{ margin: 0 }}>{t('nameLabel')}</label>
            <span style={{ fontSize: 11, fontWeight: 700, color: (form.name?.length || 0) >= NAME_MAX ? '#dc2626' : '#94a3b8' }}>
              {form.name?.length || 0}/{NAME_MAX}
            </span>
          </div>
          <input id="pkg-name" className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={NAME_MAX} />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="pkg-loc">{t('locationLabel')}</label>
          <input id="pkg-loc" className="form-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required placeholder="Singapore" />
        </div>

        {form.fulfillmentType === 'AUTO' && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-ipmode">{t('ipModeLabel')}</label>
              {vfIpLocked ? (
                <>
                  {/* VirtFusion: the IP type follows the panel's IP blocks (private block = NAT
                      through the node's NAT router, public block = direct). */}
                  <input id="pkg-ipmode" className="form-input" value={t('ipModeVfLocked')} readOnly aria-describedby="pkg-ipmode-vf" />
                  <p id="pkg-ipmode-vf" style={{ fontSize: 11.5, color: '#0f766e', background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: 7, padding: '6px 8px', margin: '6px 0 0', lineHeight: 1.5 }}>
                    {t('ipModeVfNote')}
                  </p>
                </>
              ) : (
                <>
                  <select id="pkg-ipmode" className="form-input" value={form.ipMode}
                    onChange={(e) => setForm({ ...form, ipMode: e.target.value })}>
                    <option value="NAT">{t('ipModeNat')}</option>
                    <option value="PUBLIC">{t('ipModePublic')}</option>
                    <option value="BOTH">{t('ipModeBoth')}</option>
                  </select>
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                    {t('ipModeHint')}
                  </p>
                </>
              )}
            </div>
            {!vfIpLocked && form.ipMode !== 'NAT' && (
              <div className="grid-1-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-ipsur">{t('ipSurchargeLabel')}</label>
                  <input id="pkg-ipsur" className="form-input" type="number" min={0} step="1000" placeholder={t('freePh')}
                    value={form.publicIpSurchargeMonthly} onChange={(e) => setForm({ ...form, publicIpSurchargeMonthly: e.target.value })} />
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{t('ipSurchargeHint')}</p>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="pkg-ipsetup">{t('ipSetupLabel')}</label>
                  <input id="pkg-ipsetup" className="form-input" type="number" min={0} step="1000" placeholder={t('freePh')}
                    value={form.publicIpSetupFee} onChange={(e) => setForm({ ...form, publicIpSetupFee: e.target.value })} />
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{t('ipSetupHint')}</p>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label" htmlFor="pkg-ipfree">{t('ipFreeMinRamLabel')}</label>
                  <input id="pkg-ipfree" className="form-input" type="number" min={1} step="1" placeholder={t('ipFreeMinRamPh')}
                    value={form.publicIpFreeMinRamGb} onChange={(e) => setForm({ ...form, publicIpFreeMinRamGb: e.target.value })} />
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{t('ipFreeMinRamHint')}</p>
                  {Number(form.publicIpFreeMinRamGb) >= 1 && (() => {
                    // Same rounding as backend services/publicIpFree.js (GB to one decimal).
                    const gbOf = (mb) => Math.round(Number(mb) / 102.4) / 10;
                    const plans = form.productType === 'VARIANT' ? form.variants : [form];
                    const free = [...new Set(plans.map((p) => gbOf(p.ramMb)).filter((g) => g >= Number(form.publicIpFreeMinRamGb)))].sort((a, b) => a - b);
                    return (
                      <p style={{ fontSize: 12, fontWeight: 600, color: free.length ? 'var(--accent-strong)' : 'var(--text-tertiary)', margin: '4px 0 0' }}>
                        {free.length ? t('ipFreeMinRamPlans', { list: free.map((g) => `${g} GB`).join(', ') }) : t('ipFreeMinRamNone')}
                      </p>
                    );
                  })()}
                </div>
              </div>
            )}
          </>
        )}

        {form.productType === 'SINGLE' && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-vcpu">vCPU</label>
              <input id="pkg-vcpu" className="form-input" type="number" min={1} max={128} value={form.vcpu} onChange={(e) => setForm({ ...form, vcpu: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-ram">RAM (MB)</label>
              <input id="pkg-ram" className="form-input" type="number" min={256} value={form.ramMb} onChange={(e) => setForm({ ...form, ramMb: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-disk">Disk (GB)</label>
              <input id="pkg-disk" className="form-input" type="number" min={5} value={form.diskGb} onChange={(e) => setForm({ ...form, diskGb: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-bw">{t('egressLabel')}</label>
              <input id="pkg-bw" className="form-input" type="number" value={form.bandwidthGb} onChange={(e) => setForm({ ...form, bandwidthGb: e.target.value })} placeholder={t('egressUnlimitedHint')} />
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>{t('egressUnlimitedHint')}</p>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-mbps">{t('speedLabel')}</label>
              <input id="pkg-mbps" className="form-input" type="number" value={form.bandwidthMbps} onChange={(e) => setForm({ ...form, bandwidthMbps: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-price">{t('price1m')}</label>
              <input id="pkg-price" className="form-input" type="number" min={0} value={form.priceMonthly} onChange={(e) => setForm({ ...form, priceMonthly: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-priceq">{t('price3m')}</label>
              <input id="pkg-priceq" className="form-input" type="number" min={0} value={form.priceQuarterly} onChange={(e) => setForm({ ...form, priceQuarterly: e.target.value })} placeholder={t('autoPlaceholder', { val: (Number(form.priceMonthly) || 0) * 3 || '' })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-price6">{t('price6m')}</label>
              <input id="pkg-price6" className="form-input" type="number" min={0} value={form.priceSemiannual} onChange={(e) => setForm({ ...form, priceSemiannual: e.target.value })} placeholder={t('autoPlaceholder', { val: (Number(form.priceMonthly) || 0) * 6 || '' })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-pricey">{t('price12m')}</label>
              <input id="pkg-pricey" className="form-input" type="number" min={0} value={form.priceYearly} onChange={(e) => setForm({ ...form, priceYearly: e.target.value })} placeholder={t('autoPlaceholder', { val: (Number(form.priceMonthly) || 0) * 12 || '' })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-price24">{t('price24m')}</label>
              <input id="pkg-price24" className="form-input" type="number" min={0} value={form.priceBiennial} onChange={(e) => setForm({ ...form, priceBiennial: e.target.value })} placeholder={t('autoPlaceholder', { val: (Number(form.priceMonthly) || 0) * 24 || '' })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pkg-stock">{t('stockLabel')}</label>
              <input id="pkg-stock" className="form-input" type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </div>
          </>
        )}

        {form.fulfillmentType === 'AUTO' && (
          <div className="form-group" style={{ gridColumn: '1 / -1', background: 'var(--bg-subtle, #f8fafc)', border: '1px solid var(--border-color, #e2e8f0)', borderRadius: 10, padding: 14 }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!form.hourlyBillingEnabled}
                onChange={(e) => setForm({ ...form, hourlyBillingEnabled: e.target.checked })}
                style={{ marginTop: 3, width: 16, height: 16, accentColor: 'var(--accent, #0d9488)' }} />
              <span>
                <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary, #0f172a)' }}>{t('hourlyBillingLabel')}</span>
                <span style={{ display: 'block', fontSize: 12, color: 'var(--text-tertiary, #64748b)', marginTop: 2 }}>{t('hourlyBillingHint')}</span>
              </span>
            </label>
            {form.hourlyBillingEnabled && form.productType === 'SINGLE' && (
              <div style={{ marginTop: 12, maxWidth: 260 }}>
                <label className="form-label" htmlFor="pkg-pricehr">{t('priceHourlyLabel')}</label>
                <input id="pkg-pricehr" className="form-input" type="number" min={0} step="1" value={form.priceHourly}
                  onChange={(e) => setForm({ ...form, priceHourly: e.target.value })} placeholder="cth: 150" />
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                  {t('priceHourlyHint', { cap: (Number(form.priceMonthly) || 0).toLocaleString('id-ID') })}
                </p>
              </div>
            )}
            {form.hourlyBillingEnabled && form.productType === 'VARIANT' && (
              <p style={{ fontSize: 12, color: 'var(--text-secondary, #475569)', margin: '10px 0 0' }}>{t('hourlyVariantHint')}</p>
            )}
          </div>
        )}

        {form.fulfillmentType === 'AUTO' && (
          <>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">{t('osTemplatesLabel')}</label>
              <OsCheckboxGrid catalog={osCatalog} selectedSlugs={form.osTemplates}
                detectedOnNode={form.nodeId ? nodeOsMap[form.nodeId] : null}
                needs={form.nodeId ? nodeOsNeeds[form.nodeId] : null} planSpecs={planSpecs}
                onChange={(slugs) => setForm({ ...form, osTemplates: slugs })} />
            </div>
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label className="form-label">{t('featuresLabel')}</label>
              <FeatureToggles features={form.features} onChange={(features) => setForm({ ...form, features })} />
            </div>
          </>
        )}
      </div>

      {form.productType === 'VARIANT' && (
        <div style={{ marginTop: 8 }}>
          <label className="form-label">{t('planVariantLabel')}</label>
          <VariantEditor variants={form.variants} onChange={(variants) => setForm({ ...form, variants })}
            emptyVariant={emptyVariant} nodes={nodes} packageNodeId={form.nodeId} autoSelect={form.autoSelectNode}
            hourlyEnabled={form.fulfillmentType === 'AUTO' && !!form.hourlyBillingEnabled} />
        </div>
      )}

      <div className="form-group" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
          <label className="form-label" htmlFor="pkg-desc" style={{ margin: 0 }}>{t('descLabel')}</label>
          <span style={{ fontSize: 11, fontWeight: 700, color: (form.description?.length || 0) >= DESC_MAX ? '#dc2626' : '#94a3b8' }}>
            {form.description?.length || 0}/{DESC_MAX}
          </span>
        </div>
        <textarea id="pkg-desc" className="form-input" rows={7} maxLength={DESC_MAX} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={{ resize: 'vertical', minHeight: 150 }} />
        <p style={{ fontSize: 11, color: '#94a3b8', margin: '5px 0 0' }}>{t('descMaxHint', { max: DESC_MAX })}</p>
      </div>
    </div>
  );
}

// ── Form sub-components (moved verbatim from the old inline form) ─────────────
/**
 * needs: { slug: { ramMb, diskGb, vcpu } } — the smallest plan a VirtFusion node offers that OS on
 * (services/osRequirements); planSpecs: the package's plan sizes, to flag an OS no plan can take.
 */
function OsCheckboxGrid({ catalog, selectedSlugs, detectedOnNode, needs = null, planSpecs = [], onChange }) {
  const t = useTranslations('sellerPackages');
  const specText = (n) => t('osPlanSpec', { ram: n.ramMb >= 1024 ? `${Math.round(n.ramMb / 1024)} GB` : `${n.ramMb} MB`, disk: n.diskGb, vcpu: n.vcpu });
  const fits = (n) => planSpecs.some((p) => p.ramMb >= n.ramMb && p.diskGb >= n.diskGb && p.vcpu >= n.vcpu);
  if (!catalog || catalog.length === 0) {
    return <div style={{ padding: 12, background: '#f8fafc', borderRadius: 8, fontSize: 13, color: '#64748b' }}>{t('loadingOsCatalog')}</div>;
  }
  const allSlugs = catalog.map((o) => o.slug);
  const isAllChecked = selectedSlugs.length === allSlugs.length;
  function toggle(slug) {
    if (selectedSlugs.includes(slug)) onChange(selectedSlugs.filter((s) => s !== slug));
    else onChange([...selectedSlugs, slug]);
  }
  function toggleAll() { onChange(isAllChecked ? [] : allSlugs); }
  function selectAvailableOnly() { if (detectedOnNode) onChange(allSlugs.filter((s) => detectedOnNode.includes(s))); }
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={toggleAll} className="btn btn-sm btn-secondary" style={{ padding: '4px 10px', fontSize: 11 }}>
          {isAllChecked ? t('uncheckAll') : t('checkAll')}
        </button>
        {detectedOnNode && (
          <button type="button" onClick={selectAvailableOnly} className="btn btn-sm" style={{ padding: '4px 10px', fontSize: 11, background: '#0d9488', color: '#fff' }}>
            {t('selectAvailable', { n: detectedOnNode.length })}
          </button>
        )}
        <span style={{ fontSize: 11, color: '#64748b', alignSelf: 'center' }}>
          {t('selectedLabel')} <strong>{selectedSlugs.length}</strong>/{catalog.length}
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 6, padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
        {catalog.map((os) => {
          const checked = selectedSlugs.includes(os.slug);
          const available = !detectedOnNode || detectedOnNode.includes(os.slug);
          return (
            <label key={os.slug} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, cursor: 'pointer', background: checked ? '#f0fdfa' : '#fff', border: `1px solid ${checked ? '#0d9488' : '#e2e8f0'}`, opacity: available ? 1 : 0.5, transition: 'all 0.15s' }}>
              <input type="checkbox" checked={checked} onChange={() => toggle(os.slug)} />
              <span style={{ fontSize: 18 }}>{FAMILY_EMOJI[os.family] || '💿'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>{os.name}</div>
                <div style={{ fontSize: 10, color: '#64748b' }}>{os.slug}{!available && <span style={{ color: '#dc2626' }}>{t('notOnNode')}</span>}</div>
                {available && needs?.[os.slug] && (
                  <div style={{ fontSize: 10, color: '#0f766e', marginTop: 2 }}>{t('osNeedsPlan', { spec: specText(needs[os.slug]) })}</div>
                )}
                {available && checked && needs?.[os.slug] && planSpecs.length > 0 && !fits(needs[os.slug]) && (
                  <div style={{ fontSize: 10, color: '#b45309', marginTop: 2 }}>{t('osNoPlanFits')}</div>
                )}
              </div>
            </label>
          );
        })}
      </div>
      {detectedOnNode && selectedSlugs.some((s) => !detectedOnNode.includes(s)) && (
        <div style={{ marginTop: 8, padding: 8, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, fontSize: 11, color: '#92400e' }}>{t('osMismatchWarn')}</div>
      )}
      {needs && Object.keys(needs).length > 0 && (
        <div style={{ marginTop: 8, fontSize: 11, color: '#64748b', lineHeight: 1.5 }}>{t('osNeedsHint')}</div>
      )}
    </div>
  );
}

function SegToggle({ label, value, options, onChange }) {
  return (
    <div>
      <label className="form-label" style={{ display: 'block', marginBottom: 6 }}>{label}</label>
      <div style={{ display: 'flex', gap: 6 }}>
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button key={o.value} type="button" onClick={() => onChange(o.value)} title={o.hint}
              style={{ padding: '8px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, border: `1px solid ${active ? '#0d9488' : '#e2e8f0'}`, background: active ? '#f0fdfa' : '#fff', color: active ? '#0f766e' : '#475569', textAlign: 'left', lineHeight: 1.3 }}>
              <div>{o.label}</div>
              <div style={{ fontSize: 10, fontWeight: 400, color: '#94a3b8' }}>{o.hint}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * "Plan / Varian": one card per plan with labelled, full-size fields (the old 14-column table
 * squeezed names to a few letters). Each card: name + active / duplicate / remove; provider + node;
 * specs; price + stock (+ hourly rate); other billing cycles behind a toggle.
 */
let variantKeySeq = 0;
const newVariantKey = () => `new-${Date.now().toString(36)}-${(variantKeySeq += 1)}`;

function VariantEditor({ variants, onChange, emptyVariant: mkEmpty, nodes = [], packageNodeId = '', autoSelect = false, hourlyEnabled = false }) {
  const t = useTranslations('sellerPackages');
  const [expanded, setExpanded] = useState({});
  const keyOf = (v, i) => v.id || v._k || `idx-${i}`;
  function update(i, patch) { onChange(variants.map((v, idx) => (idx === i ? { ...v, ...patch } : v))); }
  function remove(i) { onChange(variants.filter((_, idx) => idx !== i)); }
  function add() { onChange([...variants, { ...mkEmpty(variants.length), _k: newVariantKey() }]); }
  // A copy is a NEW plan: no id (the save would otherwise update the original), placed right after it.
  function duplicate(i) {
    const { id: _id, _k: _key, ...copy } = variants[i];
    const name = copy.name ? `${copy.name} ${t('vCopySuffix')}` : '';
    onChange([...variants.slice(0, i + 1), { ...copy, name, _k: newVariantKey() }, ...variants.slice(i + 1)]);
  }
  function toggle(k) { setExpanded((e) => ({ ...e, [k]: !e[k] })); }
  const vfNodes = nodes.filter((n) => n.type === 'PROXMOX' || n.type === 'VIRTFUSION');

  return (
    <div className={ve.wrap}>
      {variants.map((v, i) => {
        const k = keyOf(v, i);
        const id = `plan-${i}`;
        const m = Number(v.priceMonthly) || 0;
        const ramGb = Number(v.ramMb) / 1024;
        const active = v.isActive !== false;
        return (
          <section key={k} className={`${ve.card} ${active ? '' : ve.cardOff}`} aria-labelledby={`${id}-badge`}>
            <div className={ve.head}>
              <span id={`${id}-badge`} className={ve.badge}>{t('vPlanN', { n: i + 1 })}</span>
              <label className={ve.nameField}>
                <span className="sr-only">{t('thPlanName')}</span>
                <input id={`${id}-name`} className={`form-input ${ve.nameInput}`} value={v.name} placeholder={t('vNamePh')}
                  aria-label={t('thPlanName')} onChange={(e) => update(i, { name: e.target.value })} required />
              </label>
              <div className={ve.actions}>
                <label className={ve.switch}>
                  <input type="checkbox" checked={active} onChange={(e) => update(i, { isActive: e.target.checked })} />
                  {t('statusActiveBadge')}
                </label>
                <button type="button" className={ve.iconBtn} onClick={() => duplicate(i)}><Copy size={14} /> {t('vDuplicate')}</button>
                <button type="button" className={`${ve.iconBtn} ${ve.danger}`} onClick={() => remove(i)} disabled={variants.length <= 1}
                  title={variants.length <= 1 ? t('vRemoveLast') : undefined}><Trash2 size={14} /> {t('vRemove')}</button>
              </div>
            </div>

            <div className={ve.body}>
              <div className={`${ve.row} ${ve.rowWide}`}>
                <div className={ve.field}>
                  <label className={ve.label} htmlFor={`${id}-provider`}>{t('vProvider')}</label>
                  <input id={`${id}-provider`} className="form-input" value={v.provider} placeholder={t('vProviderPh')} onChange={(e) => update(i, { provider: e.target.value })} />
                </div>
                <div className={ve.field}>
                  <label className={ve.label} htmlFor={`${id}-node`}>{t('vNode')}</label>
                  {autoSelect ? (
                    <div id={`${id}-node`} className={ve.nodeAuto} title={t('autoNodeTitle')}><Settings size={15} /> Auto</div>
                  ) : (
                    <select id={`${id}-node`} className="form-input" value={v.nodeId || ''} onChange={(e) => update(i, { nodeId: e.target.value })} title={t('thNodeTitle')}>
                      <option value="">{t('followPackage')}{packageNodeId ? '' : t('followPackageUnset')}</option>
                      {vfNodes.map((n) => <option key={n.id} value={n.id}>{n.name}{n.location ? ` · ${n.location}` : ''}</option>)}
                    </select>
                  )}
                </div>
              </div>

              <div className={ve.group}>
                <div className={ve.groupTitle}>{t('vSpecs')}</div>
                <div className={ve.row}>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-vcpu`}>vCPU <span className={ve.req}>*</span></label>
                    <input id={`${id}-vcpu`} className="form-input" type="number" min={1} value={v.vcpu} onChange={(e) => update(i, { vcpu: e.target.value })} required />
                  </div>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-ram`}>{t('vRam')} <span className={ve.req}>*</span></label>
                    <input id={`${id}-ram`} className="form-input" type="number" min={256} step={256} value={v.ramMb} onChange={(e) => update(i, { ramMb: e.target.value })} required />
                    {ramGb > 0 && <span className={ve.hint}>{t('vRamHint', { gb: Number.isInteger(ramGb) ? ramGb : ramGb.toFixed(1) })}</span>}
                  </div>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-disk`}>{t('vDisk')} <span className={ve.req}>*</span></label>
                    <input id={`${id}-disk`} className="form-input" type="number" min={5} value={v.diskGb} onChange={(e) => update(i, { diskGb: e.target.value })} required />
                  </div>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-egress`}>{t('vEgress')}</label>
                    <input id={`${id}-egress`} className="form-input" type="number" min={0} value={v.bandwidthGb} placeholder="∞" onChange={(e) => update(i, { bandwidthGb: e.target.value })} />
                    <span className={ve.hint}>{t('egressUnlimitedHint')}</span>
                  </div>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-mbps`}>{t('vSpeed')}</label>
                    <input id={`${id}-mbps`} className="form-input" type="number" min={0} value={v.bandwidthMbps} onChange={(e) => update(i, { bandwidthMbps: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className={ve.group}>
                <div className={ve.groupTitle}>{t('vPricing')}</div>
                <div className={ve.row}>
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-price`}>{t('price1m')} <span className={ve.req}>*</span></label>
                    <input id={`${id}-price`} className="form-input" type="number" min={0} step={1000} value={v.priceMonthly} onChange={(e) => update(i, { priceMonthly: e.target.value })} required />
                    {m > 0 && <span className={ve.hint}>{t('vPricePreview', { price: formatPrice(m) })}</span>}
                  </div>
                  {hourlyEnabled && (
                    <div className={ve.field}>
                      <label className={ve.label} htmlFor={`${id}-hourly`}>{t('priceHourlyLabel')} <span className={ve.req}>*</span></label>
                      <input id={`${id}-hourly`} className="form-input" type="number" min={0} step="1" value={v.priceHourly} onChange={(e) => update(i, { priceHourly: e.target.value })} required />
                    </div>
                  )}
                  <div className={ve.field}>
                    <label className={ve.label} htmlFor={`${id}-stock`}>{t('stockLabel')}</label>
                    <input id={`${id}-stock`} className="form-input" type="number" min={0} value={v.stock} onChange={(e) => update(i, { stock: e.target.value })} />
                    {Number(v.stock) <= 0 && <span className={`${ve.hint} ${ve.hintWarn}`}>{t('vStockZero')}</span>}
                  </div>
                </div>
                <button type="button" className={ve.cyclesBtn} onClick={() => toggle(k)} aria-expanded={!!expanded[k]} title={t('toggleCyclesTitle')}>
                  {expanded[k] ? <ChevronUp size={15} /> : <ChevronDown size={15} />} {expanded[k] ? t('vCyclesHide') : t('vCycles')}
                </button>
                {expanded[k] && (
                  <>
                    <div className={ve.cycles}>
                      <CycleInput id={`${id}-c3`} label={t('cyc3')} auto={m * 3} value={v.priceQuarterly} onChange={(x) => update(i, { priceQuarterly: x })} />
                      <CycleInput id={`${id}-c6`} label={t('cyc6')} auto={m * 6} value={v.priceSemiannual} onChange={(x) => update(i, { priceSemiannual: x })} />
                      <CycleInput id={`${id}-c12`} label={t('cyc12')} auto={m * 12} value={v.priceYearly} onChange={(x) => update(i, { priceYearly: x })} />
                      <CycleInput id={`${id}-c24`} label={t('cyc24')} auto={m * 24} value={v.priceBiennial} onChange={(x) => update(i, { priceBiennial: x })} />
                    </div>
                    <span className={ve.hint}>{t('cycleBlankHint')}</span>
                  </>
                )}
              </div>
            </div>
          </section>
        );
      })}
      <button type="button" onClick={add} className={ve.addBtn}><Plus size={15} /> {t('vAddPlan')}</button>
      <div className={ve.foot}>{t('monthlyDriveHint')}</div>
    </div>
  );
}

function CycleInput({ id, label, auto, value, onChange }) {
  const t = useTranslations('sellerPackages');
  return (
    <div className={ve.field}>
      <label className={ve.label} htmlFor={id}>{label}</label>
      <input id={id} className="form-input" type="number" min={0} value={value} onChange={(e) => onChange(e.target.value)}
        placeholder={auto ? t('autoPlaceholder', { val: auto.toLocaleString('id-ID') }) : '—'} />
    </div>
  );
}

const FEATURE_DEFS = [
  { key: 'console', icon: '🖥', labelKey: 'featConsole', descKey: 'featConsoleDesc' },
  { key: 'restart', icon: '🔄', labelKey: 'featRestart', descKey: 'featRestartDesc' },
  { key: 'stop', icon: '⏹', labelKey: 'featStop', descKey: 'featStopDesc' },
  { key: 'reinstall', icon: '💿', labelKey: 'featReinstall', descKey: 'featReinstallDesc' },
];

function FeatureToggles({ features, onChange }) {
  const t = useTranslations('sellerPackages');
  function toggle(key) { onChange({ ...features, [key]: !features[key] }); }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8, padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
      {FEATURE_DEFS.map((f) => {
        const checked = !!features?.[f.key];
        return (
          <label key={f.key} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 10px', borderRadius: 6, cursor: 'pointer', background: checked ? '#f0fdfa' : '#fff', border: `1px solid ${checked ? '#0d9488' : '#e2e8f0'}`, transition: 'all 0.15s' }}>
            <input type="checkbox" checked={checked} onChange={() => toggle(f.key)} style={{ marginTop: 3 }} />
            <span style={{ fontSize: 18 }}>{f.icon}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#0f172a' }}>{t(f.labelKey)}</div>
              <div style={{ fontSize: 10, color: '#64748b' }}>{t(f.descKey)}</div>
            </div>
          </label>
        );
      })}
    </div>
  );
}
