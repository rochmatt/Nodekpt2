'use client';

import { useState } from 'react';
import { Network, Plus, Copy, Check, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

export default function VpsNetworkTab({ vps, onActivity }) {
  const { addToast } = useToast();
  const primaryIp = vps?.ipAddress || '192.0.2.10';
  const primaryParts = primaryIp.split('.');
  const gatewayV4 = primaryParts.length === 4 ? `${primaryParts[0]}.${primaryParts[1]}.${primaryParts[2]}.1` : '192.0.2.1';
  const ipv6 = vps?.ipv6Address || '2001:db8:40::10';
  const ipv6Gw = ipv6.includes('::') ? `${ipv6.split('::')[0]}::1` : '2001:db8:40::1';
  const hostSlug = (vps?.hostname || 'demo-cloud-01').replace(/[^a-z0-9-]/gi, '-').toLowerCase();

  const [allocations, setAllocations] = useState([
    {
      id: 'ip-primary-v4',
      address: primaryIp,
      type: 'Primary IPv4',
      gateway: gatewayV4,
      netmask: '255.255.255.0',
      antiSpoof: true,
      rdns: `${hostSlug}.jkt.nodekpt.net`,
      editableRdns: true,
      floating: false,
    },
    {
      id: 'ip-internal-v4',
      address: '10.24.0.14',
      type: 'Internal IPv4',
      gateway: '10.24.0.1',
      netmask: '255.255.0.0',
      antiSpoof: true,
      rdns: '—',
      editableRdns: false,
      floating: false,
    },
    {
      id: 'ip-primary-v6',
      address: ipv6,
      type: 'IPv6 (/64)',
      gateway: ipv6Gw,
      netmask: 'ffff:ffff:ffff:ffff::',
      antiSpoof: true,
      rdns: `${hostSlug}.v6.nodekpt.net`,
      editableRdns: true,
      floating: false,
    },
  ]);

  const [copiedId, setCopiedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [rdnsDraft, setRdnsDraft] = useState('');

  async function copyIp(id, val) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
      addToast(`Copied ${val}`, 'success');
    } catch {
      addToast('Clipboard unavailable', 'error');
    }
  }

  function toggleAntiSpoof(row) {
    const next = !row.antiSpoof;
    setAllocations((prev) => prev.map((a) => (a.id === row.id ? { ...a, antiSpoof: next } : a)));
    addToast(`Anti-Spoof ${next ? 'enabled' : 'disabled'} for ${row.address}`, next ? 'success' : 'info');
    onActivity?.(`Anti-Spoof (${row.address}) ${next ? 'Enabled' : 'Disabled'}`);
  }

  function startEditRdns(row) {
    setEditingId(row.id);
    setRdnsDraft(row.rdns === '—' ? '' : row.rdns);
  }

  function saveRdns(row) {
    const val = rdnsDraft.trim();
    if (!val) {
      addToast('PTR record cannot be empty', 'error');
      return;
    }
    setAllocations((prev) => prev.map((a) => (a.id === row.id ? { ...a, rdns: val } : a)));
    setEditingId(null);
    addToast(`PTR record updated to ${val}`, 'success');
    onActivity?.(`rDNS Updated (${row.address} → ${val})`);
  }

  function assignFloatingIp() {
    const floatingCount = allocations.filter((a) => a.floating).length;
    if (floatingCount >= 3) {
      addToast('Maximum 3 floating IPs in demo mode', 'info');
      return;
    }
    const octet = 42 + floatingCount * 17;
    const newIp = `198.51.100.${octet}`;
    const newRow = {
      id: `ip-float-${Date.now()}`,
      address: newIp,
      type: 'Floating IPv4',
      gateway: '198.51.100.1',
      netmask: '255.255.255.0',
      antiSpoof: true,
      rdns: `float-${octet}.nodekpt.net`,
      editableRdns: true,
      floating: true,
    };
    setAllocations((prev) => [...prev, newRow]);
    addToast(`Floating IP ${newIp} assigned to ${vps?.hostname || 'server'}`, 'success');
    onActivity?.(`Floating IP Assigned (${newIp})`);
  }

  function releaseFloatingIp(row) {
    setAllocations((prev) => prev.filter((a) => a.id !== row.id));
    addToast(`Floating IP ${row.address} released`, 'info');
    onActivity?.(`Floating IP Released (${row.address})`);
  }

  return (
    <section className={d.card}>
      <div className={d.cardHeader}>
        <div>
          <h2 className={d.cardTitle}>
            <Network size={16} color="#10B981" />
            <span>Network Interfaces &amp; IP Allocations</span>
          </h2>
          <p className={d.cardSub}>
            Manage public IPv4/IPv6 addresses, private VPC interfaces, Anti-Spoof protection, and rDNS PTR records.
          </p>
        </div>
        <button type="button" className={d.btnPrimaryDark} onClick={assignFloatingIp}>
          <Plus size={15} />
          <span>Assign Floating IP</span>
        </button>
      </div>

      <div className={d.tableWrap}>
        <table className={d.tableDark}>
          <thead>
            <tr>
              <th>IP Address</th>
              <th>Type</th>
              <th>Gateway</th>
              <th>Netmask</th>
              <th>Anti-Spoof</th>
              <th>rDNS / PTR Record</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {allocations.map((row) => (
              <tr key={row.id}>
                <td>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className={d.mono} style={{ fontWeight: 600, color: '#F0F6FC' }}>{row.address}</span>
                    <button
                      type="button"
                      className={d.iconBtn}
                      onClick={() => copyIp(row.id, row.address)}
                      title="Copy IP"
                      aria-label={`Copy ${row.address}`}
                    >
                      {copiedId === row.id ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
                    </button>
                  </div>
                </td>
                <td>
                  <span className={row.floating ? d.tagOk : row.type.includes('Internal') ? d.tagMuted : d.tagBlue}>
                    {row.type}
                  </span>
                </td>
                <td className={d.mono} style={{ color: '#9CA3AF' }}>{row.gateway}</td>
                <td className={d.mono} style={{ color: '#9CA3AF' }}>{row.netmask}</td>
                <td>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={row.antiSpoof}
                      aria-label={`Toggle Anti-Spoof for ${row.address}`}
                      className={`${d.switchBtn} ${row.antiSpoof ? d.switchBtnOn : ''}`}
                      onClick={() => toggleAntiSpoof(row)}
                    >
                      <span className={d.switchKnob} />
                    </button>
                    <span style={{ fontSize: 12, color: row.antiSpoof ? '#10B981' : '#8B949E', fontWeight: 500 }}>
                      {row.antiSpoof ? 'Protected' : 'Off'}
                    </span>
                  </div>
                </td>
                <td>
                  {editingId === row.id ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 210 }}>
                      <input
                        type="text"
                        value={rdnsDraft}
                        onChange={(e) => setRdnsDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveRdns(row);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className={`${d.inputDark} ${d.mono}`}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        autoFocus
                      />
                      <button type="button" className={`${d.btnPrimaryDark} ${d.btnSm}`} onClick={() => saveRdns(row)}>
                        Save
                      </button>
                      <button type="button" className={`${d.btnOutlineDark} ${d.btnSm}`} onClick={() => setEditingId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span className={d.mono} style={{ fontSize: 12.5, color: row.rdns === '—' ? '#6E7681' : '#C9D1D9' }}>
                        {row.rdns}
                      </span>
                      {row.editableRdns && (
                        <button
                          type="button"
                          className={d.iconBtn}
                          onClick={() => startEditRdns(row)}
                          title="Edit rDNS / PTR Record"
                          aria-label={`Edit PTR record for ${row.address}`}
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                    </div>
                  )}
                </td>
                <td style={{ textAlign: 'right' }}>
                  {row.floating ? (
                    <button
                      type="button"
                      className={d.iconBtnDanger}
                      onClick={() => releaseFloatingIp(row)}
                      title="Release Floating IP"
                      aria-label={`Release ${row.address}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  ) : (
                    <span style={{ fontSize: 11.5, color: '#6E7681', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <ShieldCheck size={13} color="#10B981" /> Static
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
