'use client';

import { useState } from 'react';
import { Sparkles, Cpu, MemoryStick, HardDrive, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

const UPGRADE_TIERS = [
  {
    id: 'demo-cloud-4',
    name: 'Demo Cloud 4',
    vcpu: 4,
    ramMb: 4096,
    diskGb: 80,
    bandwidthTb: 2,
    monthlyPrice: 150000,
    badge: 'Popular Upgrade',
  },
  {
    id: 'demo-cloud-8',
    name: 'Demo Cloud 8',
    vcpu: 8,
    ramMb: 8192,
    diskGb: 160,
    bandwidthTb: 4,
    monthlyPrice: 275000,
    badge: 'High Performance',
  },
  {
    id: 'demo-nvme-pro',
    name: 'Demo NVMe Pro',
    vcpu: 12,
    ramMb: 16384,
    diskGb: 320,
    bandwidthTb: 8,
    monthlyPrice: 490000,
    badge: 'Dedicated vCPU',
  },
];

const formatIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

export default function VpsUpgradeTab({ vps, onUpgraded }) {
  const { addToast } = useToast();
  const [confirmPlan, setConfirmPlan] = useState(null);

  const curVcpu = Number(vps?.specs?.vcpu ?? vps?.order?.package?.vcpu ?? 2);
  const curRamMb = Number(vps?.specs?.ramMb ?? vps?.order?.package?.ramMb ?? 2048);
  const curDiskGb = Number(vps?.specs?.diskGb ?? vps?.order?.package?.diskGb ?? 40);
  const curPrice = Number(vps?.order?.amount ?? vps?.order?.package?.priceMonthly ?? 100000);
  const curPlanName = vps?.order?.package?.name || 'Demo Cloud 2';

  // Assume 16/30 days remaining in current billing period for clean prorata preview
  const remainingRatio = 16 / 30;
  const calcProrata = (newPrice) => Math.max(0, Math.round((newPrice - curPrice) * remainingRatio));

  function handleConfirmUpgrade() {
    if (!confirmPlan) return;
    const plan = confirmPlan;
    setConfirmPlan(null);
    onUpgraded?.(plan);
    addToast(`Server upgraded to ${plan.name} (${plan.vcpu} vCPU, ${plan.ramMb / 1024} GB RAM)`, 'success');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Current Plan Summary */}
      <section className={d.card}>
        <div className={d.cardHeader} style={{ marginBottom: 10 }}>
          <div>
            <h2 className={d.cardTitle}>
              <Sparkles size={16} color="#10B981" />
              <span>Scale Compute &amp; Storage</span>
            </h2>
            <p className={d.cardSub}>Upgrade vCPU cores, RAM, and NVMe SSD instantly without losing your IP address.</p>
          </div>
          <span className={d.tagOk}>Zero IP Change</span>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
          padding: '14px 16px',
          borderRadius: 8,
          background: '#0f1318',
          border: '1px solid #262C36',
        }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#6E7681' }}>
              Current Plan
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#F0F6FC', marginTop: 2 }}>{curPlanName}</div>
            <div className={d.mono} style={{ fontSize: 12.5, color: '#9CA3AF', marginTop: 3 }}>
              {curVcpu} vCPU · {(curRamMb / 1024).toFixed(0)} GB RAM · {curDiskGb} GB NVMe SSD
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: '#6E7681' }}>Monthly Rate</div>
            <div className={d.mono} style={{ fontSize: 17, fontWeight: 700, color: '#10B981' }}>
              {formatIdr(curPrice)}<span style={{ fontSize: 12, color: '#8B949E', fontWeight: 500 }}>/mo</span>
            </div>
          </div>
        </div>
      </section>

      {/* Upgrade Plans Grid */}
      <div className={d.planGrid}>
        {UPGRADE_TIERS.map((plan, idx) => {
          const isCurrentOrSmaller = curVcpu >= plan.vcpu;
          const prorata = calcProrata(plan.monthlyPrice);
          return (
            <div key={plan.id} className={`${d.planCard} ${idx === 0 && !isCurrentOrSmaller ? d.planCardRecommended : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#F0F6FC' }}>{plan.name}</span>
                <span className={isCurrentOrSmaller ? d.tagMuted : d.tagOk}>{isCurrentOrSmaller ? 'Active / Lower' : plan.badge}</span>
              </div>

              <div>
                <div className={d.mono} style={{ fontSize: 22, fontWeight: 700, color: '#F0F6FC' }}>
                  {formatIdr(plan.monthlyPrice)}
                  <span style={{ fontSize: 12.5, color: '#8B949E', fontWeight: 500 }}> / mo</span>
                </div>
                {!isCurrentOrSmaller && (
                  <div style={{ fontSize: 12, color: '#10B981', marginTop: 3 }}>
                    Prorata due today (16 days left): <strong>{formatIdr(prorata)}</strong>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 10, borderTop: '1px solid #262C36', fontSize: 13, color: '#C9D1D9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Cpu size={14} color="#10B981" />
                  <span><strong>{plan.vcpu}</strong> vCPU Cores</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <MemoryStick size={14} color="#10B981" />
                  <span><strong>{plan.ramMb / 1024} GB</strong> DDR5 RAM</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <HardDrive size={14} color="#10B981" />
                  <span><strong>{plan.diskGb} GB</strong> Enterprise NVMe SSD</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={14} color="#10B981" />
                  <span><strong>{plan.bandwidthTb} TB</strong> Monthly Transfer</span>
                </div>
              </div>

              <button
                type="button"
                className={isCurrentOrSmaller ? d.btnOutlineDark : d.btnPrimaryDark}
                disabled={isCurrentOrSmaller}
                onClick={() => setConfirmPlan(plan)}
                style={{ marginTop: 'auto', width: '100%' }}
              >
                <span>{isCurrentOrSmaller ? 'Current Tier' : 'Upgrade Plan'}</span>
                {!isCurrentOrSmaller && <ArrowUpRight size={15} />}
              </button>
            </div>
          );
        })}
      </div>

      {/* Confirm Upgrade Modal */}
      {confirmPlan && (
        <div className={d.modalBackdrop} onClick={() => setConfirmPlan(null)}>
          <div className={d.modalPanel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={d.modalHeader}>
              <div className={d.modalIconEmerald}>
                <Sparkles size={18} />
              </div>
              <h3 className={d.modalTitle}>Confirm Plan Upgrade</h3>
            </div>
            <p className={d.modalBody}>
              Upgrade <strong style={{ color: '#F0F6FC' }}>{vps?.hostname || 'server'}</strong> from{' '}
              <strong>{curPlanName}</strong> to <strong style={{ color: '#10B981' }}>{confirmPlan.name}</strong> ({confirmPlan.vcpu} vCPU · {confirmPlan.ramMb / 1024} GB RAM · {confirmPlan.diskGb} GB SSD).
            </p>
            <div style={{
              padding: 12, borderRadius: 8, background: '#0f1318', border: '1px solid #262C36',
              display: 'flex', justifyContent: 'space-between', fontSize: 13,
            }}>
              <span style={{ color: '#8B949E' }}>Estimated Prorata Charge Today</span>
              <strong className={d.mono} style={{ color: '#10B981' }}>{formatIdr(calcProrata(confirmPlan.monthlyPrice))}</strong>
            </div>
            <div className={d.modalFooter}>
              <button type="button" className={d.btnOutlineDark} onClick={() => setConfirmPlan(null)}>
                Cancel
              </button>
              <button type="button" className={d.btnPrimaryDark} onClick={handleConfirmUpgrade}>
                Confirm Upgrade
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
