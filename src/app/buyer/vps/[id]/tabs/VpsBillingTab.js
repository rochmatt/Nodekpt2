'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CreditCard, Download, CheckCircle2, FileText } from 'lucide-react';
import { useToast } from '../../../../components/Toast';
import d from '../detail.module.css';

const formatIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

export default function VpsBillingTab({ vps, onActivity }) {
  const { addToast } = useToast();
  const [autoRenew, setAutoRenew] = useState(true);

  const amount = Number(vps?.order?.amount ?? vps?.order?.package?.priceMonthly ?? 100000);
  const planName = vps?.order?.package?.name || 'Demo Cloud 2';
  const dueDate = vps?.order?.expiresAt
    ? new Date(vps.order.expiresAt).toLocaleDateString('en-GB')
    : '12/12/2026';

  const invoices = [
    {
      id: 'INV-2026-001',
      description: `Monthly Cycle — ${planName} (${vps?.hostname || 'demo-cloud-01'})`,
      date: '12/11/2026',
      amount,
      method: 'Wallet Balance',
      status: 'PAID',
    },
    {
      id: 'INV-2026-000',
      description: `Initial Deployment — ${planName}`,
      date: '12/10/2026',
      amount: 100000,
      method: 'QRIS Instant',
      status: 'PAID',
    },
  ];

  function toggleAutoRenew() {
    const next = !autoRenew;
    setAutoRenew(next);
    addToast(`Auto-Renew ${next ? 'enabled' : 'disabled'} for ${vps?.hostname || 'server'}`, next ? 'success' : 'info');
    onActivity?.(`Auto-Renew ${next ? 'Enabled' : 'Disabled'}`);
  }

  function downloadDummyInvoice(inv) {
    const receipt = [
      'NODEKPT CLOUD PLATFORM — INVOICE RECEIPT',
      '========================================',
      `Invoice Number : ${inv.id}`,
      `Server         : ${vps?.hostname || 'demo-cloud-01'} (${vps?.ipAddress || '192.0.2.10'})`,
      `Description    : ${inv.description}`,
      `Issue Date     : ${inv.date}`,
      `Payment Method : ${inv.method}`,
      `Status         : ${inv.status}`,
      `Total Paid     : ${formatIdr(inv.amount)}`,
      '========================================',
      'Thank you for running your infrastructure on NodeKPT.',
    ].join('\n');

    const blob = new Blob([receipt], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inv.id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addToast(`Downloaded ${inv.id}.pdf`, 'success');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Billing Summary Card */}
      <section className={d.card}>
        <div className={d.cardHeader}>
          <div>
            <h2 className={d.cardTitle}>
              <CreditCard size={16} color="#10B981" />
              <span>Subscription &amp; Billing Cycle</span>
            </h2>
            <p className={d.cardSub}>Manage renewal preferences and inspect upcoming invoice schedule.</p>
          </div>
          {vps?.order?.orderNumber && (
            <Link
              href={`/buyer/orders/${vps.order.orderNumber}`}
              className={`${d.btnOutlineDark} ${d.btnSm}`}
            >
              <FileText size={13} />
              <span>View Order</span>
            </Link>
          )}
        </div>

        <div className={d.haGrid} style={{ marginBottom: 0 }}>
          <div className={d.haBox}>
            <div className={d.haBoxLabel}>Billing Cycle</div>
            <div className={d.haBoxValue}>{vps?.order?.billingCycle === 'MONTHLY' ? 'Monthly' : (vps?.order?.billingCycle || 'Monthly')}</div>
          </div>
          <div className={d.haBox}>
            <div className={d.haBoxLabel}>Next Due Date</div>
            <div className={`${d.haBoxValue} ${d.mono}`}>{dueDate}</div>
          </div>
          <div className={d.haBox}>
            <div className={d.haBoxLabel}>Recurring Amount</div>
            <div className={`${d.haBoxValue} ${d.mono}`} style={{ color: '#10B981' }}>{formatIdr(amount)}</div>
          </div>
          <div className={d.haBox} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div className={d.haBoxLabel}>Auto-Renew</div>
              <div className={d.haBoxValue} style={{ fontSize: 13.5, color: autoRenew ? '#10B981' : '#9CA3AF' }}>
                {autoRenew ? 'Enabled' : 'Disabled'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoRenew}
              aria-label="Toggle Auto-Renew"
              className={`${d.switchBtn} ${autoRenew ? d.switchBtnOn : ''}`}
              onClick={toggleAutoRenew}
            >
              <span className={d.switchKnob} />
            </button>
          </div>
        </div>
      </section>

      {/* Invoice History Table */}
      <section className={d.card}>
        <div className={d.cardHeader}>
          <h3 className={d.cardTitle}>Invoice History</h3>
        </div>

        <div className={d.tableWrap}>
          <table className={d.tableDark}>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Description</th>
                <th>Date</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Download</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className={d.mono} style={{ fontWeight: 600, color: '#F0F6FC' }}>{inv.id}</td>
                  <td style={{ color: '#C9D1D9' }}>{inv.description}</td>
                  <td className={d.mono} style={{ color: '#8B949E' }}>{inv.date}</td>
                  <td style={{ color: '#9CA3AF' }}>{inv.method}</td>
                  <td className={d.mono} style={{ fontWeight: 600, color: '#F0F6FC' }}>{formatIdr(inv.amount)}</td>
                  <td>
                    <span className={d.tagOk}>
                      <CheckCircle2 size={11} /> Paid
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className={`${d.btnOutlineDark} ${d.btnSm}`}
                      onClick={() => downloadDummyInvoice(inv)}
                    >
                      <Download size={12} />
                      <span>PDF</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
