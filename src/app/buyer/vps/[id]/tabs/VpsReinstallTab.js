'use client';

import { useState } from 'react';
import { Disc, AlertTriangle, KeyRound, ShieldAlert, Check, Loader2, RefreshCw } from 'lucide-react';
import { OsIcon } from '../../../../lib/osIcon';
import { useToast } from '../../../../components/Toast';
import { generateDemoPassword } from '../../demoStore';
import d from '../detail.module.css';

const OS_CATALOG = [
  { id: 'ubuntu', name: 'Ubuntu', family: 'ubuntu', versions: ['Ubuntu 24.04 LTS', 'Ubuntu 22.04 LTS', 'Ubuntu 20.04 LTS'], slugs: { 'Ubuntu 24.04 LTS': 'ubuntu-24.04', 'Ubuntu 22.04 LTS': 'ubuntu-22.04', 'Ubuntu 20.04 LTS': 'ubuntu-20.04' } },
  { id: 'debian', name: 'Debian', family: 'debian', versions: ['Debian 12 Bookworm', 'Debian 11 Bullseye'], slugs: { 'Debian 12 Bookworm': 'debian-12', 'Debian 11 Bullseye': 'debian-11' } },
  { id: 'almalinux', name: 'AlmaLinux', family: 'almalinux', versions: ['AlmaLinux 9.4', 'AlmaLinux 8.10'], slugs: { 'AlmaLinux 9.4': 'almalinux-9', 'AlmaLinux 8.10': 'almalinux-8' } },
  { id: 'rocky', name: 'Rocky Linux', family: 'rocky', versions: ['Rocky Linux 9.4', 'Rocky Linux 8.10'], slugs: { 'Rocky Linux 9.4': 'rocky-9', 'Rocky Linux 8.10': 'rocky-8' } },
  { id: 'windows', name: 'Windows Server', family: 'windows', versions: ['Windows Server 2022 Standard', 'Windows Server 2019 Datacenter'], slugs: { 'Windows Server 2022 Standard': 'win-server-2022', 'Windows Server 2019 Datacenter': 'win-server-2019' } },
];

export default function VpsReinstallTab({ vps, onReinstalled }) {
  const { addToast } = useToast();
  const [selectedId, setSelectedId] = useState('ubuntu');
  const [selectedVersion, setSelectedVersion] = useState('Ubuntu 24.04 LTS');
  const [authMode, setAuthMode] = useState('password'); // 'password' | 'ssh'
  const [rootPass, setRootPass] = useState(() => generateDemoPassword());
  const [sshKey, setSshKey] = useState('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAINodeKptDemoKey2026 admin@macbook-pro');
  const [ackErase, setAckErase] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progressStage, setProgressStage] = useState('');

  const selectedOs = OS_CATALOG.find((o) => o.id === selectedId) || OS_CATALOG[0];

  function chooseOs(os) {
    setSelectedId(os.id);
    setSelectedVersion(os.versions[0]);
  }

  function startReinstall() {
    setConfirmOpen(false);
    setInstalling(true);
    const slug = selectedOs.slugs[selectedVersion] || selectedOs.id;
    const finalPass = authMode === 'password' ? (rootPass.trim() || generateDemoPassword()) : vps?.rootPassword;

    setProgressStage('Formatting primary NVMe disk...');
    addToast(`Reinstalling ${selectedVersion} on ${vps?.hostname || 'server'}...`, 'info');

    setTimeout(() => setProgressStage(`Writing ${selectedVersion} image...`), 850);
    setTimeout(() => setProgressStage('Configuring cloud-init & network...'), 1700);
    setTimeout(() => {
      setInstalling(false);
      setProgressStage('');
      setAckErase(false);
      onReinstalled?.({
        osName: selectedVersion,
        osTemplate: slug,
        rootPassword: finalPass,
        loginUsername: selectedId === 'windows' ? 'Administrator' : 'root',
      });
      addToast(`OS reinstalled to ${selectedVersion}`, 'success');
    }, 2500);
  }

  return (
    <section className={d.card}>
      <div className={d.cardHeader}>
        <div>
          <h2 className={d.cardTitle}>
            <Disc size={16} color="#10B981" />
            <span>Reinstall Operating System</span>
          </h2>
          <p className={d.cardSub}>
            Current OS: <strong style={{ color: '#F0F6FC' }}>{vps?.osName || 'Ubuntu 24.04 LTS'}</strong>. Select a clean OS image below to re-provision your server.
          </p>
        </div>
      </div>

      {installing ? (
        <div style={{
          padding: '42px 24px',
          textAlign: 'center',
          background: '#0f1318',
          border: '1px solid #262C36',
          borderRadius: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}>
          <Loader2 size={36} color="#10B981" className={d.spin} />
          <div style={{ fontSize: 15, fontWeight: 600, color: '#F0F6FC' }}>
            Reinstalling {selectedVersion}...
          </div>
          <div style={{ fontSize: 13, color: '#10B981', fontFamily: 'var(--font-mono)' }}>{progressStage}</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* OS Grid */}
          <div>
            <label className={d.fieldLabel}>1. Choose Operating System</label>
            <div className={d.osGrid}>
              {OS_CATALOG.map((os) => {
                const active = os.id === selectedId;
                return (
                  <button
                    key={os.id}
                    type="button"
                    className={`${d.osCard} ${active ? d.osCardSelected : ''}`}
                    onClick={() => chooseOs(os)}
                  >
                    <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                      <OsIcon os={os.family} size={26} />
                      {active && (
                        <span style={{
                          width: 20, height: 20, borderRadius: '50%', background: '#10B981',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF',
                        }}>
                          <Check size={12} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#F0F6FC' }}>{os.name}</div>
                      <div style={{ fontSize: 11.5, color: '#8B949E', marginTop: 2 }}>{os.versions[0]}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Version + Auth */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
            <div>
              <label className={d.fieldLabel}>2. Version / Release</label>
              <select
                className={d.selectDark}
                value={selectedVersion}
                onChange={(e) => setSelectedVersion(e.target.value)}
              >
                {selectedOs.versions.map((ver) => (
                  <option key={ver} value={ver}>{ver}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={d.fieldLabel}>3. Authentication Method</label>
              <div className={d.segmentGroup} style={{ width: '100%' }}>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={`${d.segmentBtn} ${authMode === 'password' ? d.segmentBtnActive : ''}`}
                  onClick={() => setAuthMode('password')}
                >
                  Root Password
                </button>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={`${d.segmentBtn} ${authMode === 'ssh' ? d.segmentBtnActive : ''}`}
                  onClick={() => setAuthMode('ssh')}
                >
                  SSH Key
                </button>
              </div>
            </div>
          </div>

          {authMode === 'password' ? (
            <div>
              <label className={d.fieldLabel}>New Root / Administrator Password</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className={`${d.inputDark} ${d.mono}`}
                  value={rootPass}
                  onChange={(e) => setRootPass(e.target.value)}
                  placeholder="Enter new root password"
                />
                <button
                  type="button"
                  className={d.btnOutlineDark}
                  onClick={() => setRootPass(generateDemoPassword())}
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <RefreshCw size={13} />
                  <span>Generate</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <label className={d.fieldLabel}>SSH Public Key</label>
              <textarea
                rows={3}
                className={`${d.textareaDark} ${d.mono}`}
                value={sshKey}
                onChange={(e) => setSshKey(e.target.value)}
                placeholder="ssh-ed25519 AAAA..."
              />
            </div>
          )}

          {/* Erase Warning Checkbox */}
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 8,
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.28)',
            cursor: 'pointer',
            fontSize: 13,
            color: '#FCA5A5',
          }}>
            <input
              type="checkbox"
              checked={ackErase}
              onChange={(e) => setAckErase(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: '#EF4444' }}
            />
            <span>I understand all data on the disk will be permanently erased</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className={d.btnDangerDark}
              disabled={!ackErase}
              onClick={() => setConfirmOpen(true)}
            >
              <Disc size={15} />
              <span>Reinstall OS</span>
            </button>
          </div>
        </div>
      )}

      {/* Reinstall Confirmation Modal */}
      {confirmOpen && (
        <div className={d.modalBackdrop} onClick={() => setConfirmOpen(false)}>
          <div className={d.modalPanel} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={d.modalHeader}>
              <div className={d.modalIconDanger}>
                <ShieldAlert size={18} />
              </div>
              <h3 className={d.modalTitle}>Confirm OS Reinstall?</h3>
            </div>
            <p className={d.modalBody}>
              This will wipe all data on <strong style={{ color: '#F0F6FC' }}>{vps?.hostname || 'this VPS'}</strong> and install{' '}
              <strong style={{ color: '#10B981' }}>{selectedVersion}</strong>.
              {authMode === 'password' && (
                <> New credentials will be set using <KeyRound size={12} style={{ verticalAlign: '-1px' }} /> custom password.</>
              )}
            </p>
            <div className={d.modalFooter}>
              <button type="button" className={d.btnOutlineDark} onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button type="button" className={d.btnDangerDark} onClick={startReinstall}>
                <AlertTriangle size={14} />
                <span>Confirm Reinstall</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
