'use client';

import { useState } from 'react';
import { Shield, Plus, Trash2, X, ShieldCheck } from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

const INITIAL_RULES = [
  { id: 'fw-1', direction: 'INBOUND', protocol: 'TCP', port: '22', source: '0.0.0.0/0', action: 'ACCEPT', note: 'SSH Remote Access' },
  { id: 'fw-2', direction: 'INBOUND', protocol: 'TCP', port: '80', source: '0.0.0.0/0', action: 'ACCEPT', note: 'HTTP Web Traffic' },
  { id: 'fw-3', direction: 'INBOUND', protocol: 'TCP', port: '443', source: '0.0.0.0/0', action: 'ACCEPT', note: 'HTTPS TLS Traffic' },
  { id: 'fw-4', direction: 'INBOUND', protocol: 'ICMP', port: 'All', source: '0.0.0.0/0', action: 'ACCEPT', note: 'ICMP Ping Diagnostics' },
  { id: 'fw-5', direction: 'OUTBOUND', protocol: 'TCP', port: '25', source: '0.0.0.0/0', action: 'DROP', note: 'Block Outbound SMTP Spam' },
];

export default function VpsFirewallTab({ onActivity }) {
  const { addToast } = useToast();
  const [rules, setRules] = useState(INITIAL_RULES);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    direction: 'INBOUND',
    protocol: 'TCP',
    port: '8080',
    source: '0.0.0.0/0',
    action: 'ACCEPT',
    note: '',
  });

  function deleteRule(rule) {
    setRules((prev) => prev.filter((r) => r.id !== rule.id));
    addToast(`Firewall rule (${rule.protocol} ${rule.port}) removed`, 'info');
    onActivity?.(`Firewall Rule Deleted (${rule.protocol}/${rule.port})`);
  }

  function applyPreset(preset) {
    setForm((prev) => ({
      ...prev,
      protocol: preset.protocol,
      port: preset.port,
      note: preset.note,
      action: 'ACCEPT',
    }));
  }

  function submitRule(e) {
    e.preventDefault();
    const portClean = form.protocol === 'ICMP' ? 'All' : (form.port.trim() || 'All');
    const sourceClean = form.source.trim() || '0.0.0.0/0';
    const newRule = {
      id: `fw-${Date.now()}`,
      direction: form.direction,
      protocol: form.protocol,
      port: portClean,
      source: sourceClean,
      action: form.action,
      note: form.note.trim() || `${form.direction === 'INBOUND' ? 'Inbound' : 'Outbound'} ${form.protocol}`,
    };
    setRules((prev) => [newRule, ...prev]);
    setModalOpen(false);
    setForm({ direction: 'INBOUND', protocol: 'TCP', port: '8080', source: '0.0.0.0/0', action: 'ACCEPT', note: '' });
    addToast(`Firewall rule ${newRule.action} ${newRule.protocol}/${newRule.port} added`, 'success');
    onActivity?.(`Firewall Rule Added (${newRule.action} ${newRule.protocol} ${newRule.port})`);
  }

  return (
    <section className={d.card}>
      <div className={d.cardHeader}>
        <div>
          <h2 className={d.cardTitle}>
            <Shield size={16} color="#10B981" />
            <span>Cloud Firewall Rules</span>
            <span className={d.tagOk} style={{ marginLeft: 4 }}>
              <ShieldCheck size={11} /> Active · {rules.length} Rules
            </span>
          </h2>
          <p className={d.cardSub}>Filter inbound and outbound hypervisor network traffic before it reaches your VPS.</p>
        </div>
        <button type="button" className={d.btnPrimaryDark} onClick={() => setModalOpen(true)}>
          <Plus size={15} />
          <span>Add Firewall Rule</span>
        </button>
      </div>

      <div className={d.tableWrap}>
        <table className={d.tableDark}>
          <thead>
            <tr>
              <th>Direction</th>
              <th>Protocol</th>
              <th>Port Range</th>
              <th>Source / Dest CIDR</th>
              <th>Action</th>
              <th>Description</th>
              <th style={{ textAlign: 'right' }}>Delete</th>
            </tr>
          </thead>
          <tbody>
            {rules.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: '#8B949E' }}>
                  No firewall rules configured. Click &ldquo;+ Add Firewall Rule&rdquo; to create one.
                </td>
              </tr>
            ) : (
              rules.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className={r.direction === 'INBOUND' ? d.tagBlue : d.tagMuted}>
                      {r.direction}
                    </span>
                  </td>
                  <td className={d.mono} style={{ fontWeight: 600 }}>{r.protocol}</td>
                  <td className={d.mono}>{r.port}</td>
                  <td className={d.mono} style={{ color: '#9CA3AF' }}>{r.source}</td>
                  <td>
                    <span className={r.action === 'ACCEPT' ? d.tagOk : d.tagDanger}>
                      {r.action}
                    </span>
                  </td>
                  <td style={{ color: '#9CA3AF' }}>{r.note}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className={d.iconBtnDanger}
                      onClick={() => deleteRule(r)}
                      title="Delete rule"
                      aria-label={`Delete firewall rule ${r.protocol} ${r.port}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className={d.modalBackdrop} onClick={() => setModalOpen(false)}>
          <form
            className={d.modalPanel}
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitRule}
            style={{ maxWidth: 480 }}
          >
            <div className={d.modalHeader} style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className={d.modalIconEmerald}>
                  <Shield size={18} />
                </div>
                <h3 className={d.modalTitle}>Add Firewall Rule</h3>
              </div>
              <button type="button" className={d.iconBtn} onClick={() => setModalOpen(false)} aria-label="Close">
                <X size={14} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              {[
                { label: 'PostgreSQL 5432', protocol: 'TCP', port: '5432', note: 'PostgreSQL Database' },
                { label: 'MySQL 3306', protocol: 'TCP', port: '3306', note: 'MySQL Server' },
                { label: 'WireGuard 51820', protocol: 'UDP', port: '51820', note: 'WireGuard VPN' },
                { label: 'Minecraft 25565', protocol: 'TCP', port: '25565', note: 'Game Server' },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={`${d.btnOutlineDark} ${d.btnSm}`}
                  onClick={() => applyPreset(p)}
                >
                  + {p.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              <div>
                <label className={d.fieldLabel}>Direction</label>
                <select
                  className={d.selectDark}
                  value={form.direction}
                  onChange={(e) => setForm((f) => ({ ...f, direction: e.target.value }))}
                >
                  <option value="INBOUND">Inbound (Ingress)</option>
                  <option value="OUTBOUND">Outbound (Egress)</option>
                </select>
              </div>
              <div>
                <label className={d.fieldLabel}>Protocol</label>
                <select
                  className={d.selectDark}
                  value={form.protocol}
                  onChange={(e) => setForm((f) => ({ ...f, protocol: e.target.value }))}
                >
                  <option value="TCP">TCP</option>
                  <option value="UDP">UDP</option>
                  <option value="ICMP">ICMP</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              <div>
                <label className={d.fieldLabel}>Port / Range</label>
                <input
                  type="text"
                  className={`${d.inputDark} ${d.mono}`}
                  disabled={form.protocol === 'ICMP'}
                  value={form.protocol === 'ICMP' ? 'All' : form.port}
                  onChange={(e) => setForm((f) => ({ ...f, port: e.target.value }))}
                  placeholder="e.g. 8080 or 3000-3010"
                  required={form.protocol !== 'ICMP'}
                />
              </div>
              <div>
                <label className={d.fieldLabel}>Action</label>
                <select
                  className={d.selectDark}
                  value={form.action}
                  onChange={(e) => setForm((f) => ({ ...f, action: e.target.value }))}
                >
                  <option value="ACCEPT">ACCEPT (Allow)</option>
                  <option value="DROP">DROP (Block)</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label className={d.fieldLabel}>Source / Destination IP (CIDR)</label>
              <input
                type="text"
                className={`${d.inputDark} ${d.mono}`}
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                placeholder="0.0.0.0/0"
                required
              />
            </div>

            <div>
              <label className={d.fieldLabel}>Rule Note (Optional)</label>
              <input
                type="text"
                className={d.inputDark}
                value={form.note}
                onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                placeholder="e.g. Allow office VPN access"
              />
            </div>

            <div className={d.modalFooter}>
              <button type="button" className={d.btnOutlineDark} onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className={d.btnPrimaryDark}>
                Add Rule
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
