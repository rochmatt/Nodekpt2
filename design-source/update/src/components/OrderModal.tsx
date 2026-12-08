import React, { useState } from 'react';
import { Product } from '../data/products';
import { X, Check, Server, ShieldCheck, Terminal, Copy } from 'lucide-react';

interface OrderModalProps {
  product: Product | null;
  onClose: () => void;
  currency: 'IDR' | 'USD';
  billingPeriod: 'monthly' | 'yearly';
  isLightTheme?: boolean;
  claimedVoucherCode?: string;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  product,
  onClose,
  currency,
  billingPeriod,
  isLightTheme = true,
  claimedVoucherCode,
}) => {
  if (!product) return null;

  const [selectedOs, setSelectedOs] = useState<string>(
    product.osSupported[0] || 'Ubuntu 24.04 LTS'
  );
  const [hostname, setHostname] = useState<string>(
    `node-${product.category}-${Math.floor(100 + Math.random() * 900)}`
  );
  const [addonBackup, setAddonBackup] = useState<boolean>(false);
  const [addonExtraIp, setAddonExtraIp] = useState<boolean>(false);
  const [provisionState, setProvisionState] = useState<'config' | 'deploying' | 'completed'>(
    'config'
  );
  const [progress, setProgress] = useState<number>(0);
  const [copiedPass, setCopiedPass] = useState<boolean>(false);

  // Voucher discount state
  const [voucherInput, setVoucherInput] = useState<string>(claimedVoucherCode || '');
  const [appliedVoucher, setAppliedVoucher] = useState<string | null>(
    claimedVoucherCode || null
  );

  // Price calculations
  const basePrice =
    billingPeriod === 'yearly' ? product.pricing.yearlyIdr / 12 : product.pricing.monthlyIdr;
  const backupPrice = addonBackup ? 25000 : 0;
  const ipPrice = addonExtraIp ? 35000 : 0;

  // Calculate discount nominal
  const discountAmount = appliedVoucher
    ? appliedVoucher.toUpperCase() === 'MEGA50' || appliedVoucher.toUpperCase() === 'FLASH50'
      ? basePrice * 0.5
      : appliedVoucher.toUpperCase() === 'DISKON10'
      ? basePrice * 0.1
      : basePrice * 0.2
    : 0;

  const totalPriceIdr = Math.max(0, basePrice - discountAmount + backupPrice + ipPrice);

  const formattedTotal =
    currency === 'IDR'
      ? `Rp ${Math.round(totalPriceIdr).toLocaleString('id-ID')}`
      : `$${(totalPriceIdr / 16000).toFixed(2)}`;

  const handleStartDeploy = () => {
    setProvisionState('deploying');
    let p = 10;
    setProgress(p);

    const interval = setInterval(() => {
      p += 25;
      if (p >= 100) {
        setProgress(100);
        clearInterval(interval);
        setTimeout(() => {
          setProvisionState('completed');
        }, 500);
      } else {
        setProgress(p);
      }
    }, 450);
  };

  const modalSurface = isLightTheme
    ? 'bg-white border-slate-200 text-ryusan-dark shadow-[0_24px_60px_rgba(0,100,210,0.2)]'
    : 'bg-[#0f2341] border-white/15 text-white shadow-2xl';

  const headerFooterSurface = isLightTheme
    ? 'bg-[#f5f9fc] border-slate-200'
    : 'bg-[#0a1628] border-white/10';

  const boxSurface = isLightTheme
    ? 'bg-[#f5f9fc] border-slate-200/90 text-ryusan-dark'
    : 'bg-[#0a1628] border-white/10 text-white';

  const mutedText = isLightTheme ? 'text-ryusan-gray' : 'text-slate-300';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative w-full max-w-2xl border rounded-3xl overflow-hidden max-h-[90vh] flex flex-col transition-colors ${modalSurface}`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between p-5 border-b ${headerFooterSurface}`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-ryusan-blue/15 border border-ryusan-blue/30 text-ryusan-blue">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold tracking-tight">
                  {provisionState === 'completed'
                    ? 'Instance Berhasil Dideploy'
                    : 'Konfigurasi & Pesan Layanan'}
                </h3>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-lg font-mono font-bold border ${
                    isLightTheme
                      ? 'bg-white border-slate-200 text-ryusan-dark'
                      : 'bg-[#0f2341] border-white/15 text-cyan-300'
                  }`}
                >
                  {product.location.flag} {product.location.city}
                </span>
              </div>
              <p className={`text-xs ${mutedText}`}>
                NodeKPT Infrastructure Marketplace ({isLightTheme ? 'Mode Terang' : 'Mode Navy'})
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
              isLightTheme
                ? 'text-ryusan-gray hover:text-ryusan-dark hover:bg-slate-200/60'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {provisionState === 'config' && (
            <>
              {/* Product Summary Box */}
              <div
                className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${boxSurface}`}
              >
                <div>
                  <div className="text-xs uppercase font-extrabold text-ryusan-blue tracking-wider">
                    {product.categoryLabel}
                  </div>
                  <div className="text-base font-extrabold mt-0.5">{product.name}</div>
                  <div className={`text-xs mt-1 ${mutedText}`}>
                    {product.specs.cpu} · {product.specs.ram} · {product.specs.storage}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xl font-extrabold font-mono text-ryusan-orange">
                    {currency === 'IDR'
                      ? `Rp ${Math.round(basePrice).toLocaleString('id-ID')}`
                      : `$${(basePrice / 16000).toFixed(2)}`}
                  </div>
                  <div className={`text-[11px] ${mutedText}`}>
                    {product.pricing.isOneTime ? 'sekali bayar' : `per bulan (${billingPeriod})`}
                  </div>
                </div>
              </div>

              {/* Hostname Input */}
              <div>
                <label className="block text-xs font-bold mb-1.5">
                  1. Server Hostname / Label Instance:
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={hostname}
                    onChange={(e) => setHostname(e.target.value)}
                    className={`w-full border rounded-xl py-2.5 px-3.5 text-sm font-mono focus:outline-none focus:border-ryusan-blue ${boxSurface}`}
                    placeholder="misal: vps-production.nodekpt.com"
                  />
                </div>
              </div>

              {/* OS Selection */}
              <div>
                <label className="block text-xs font-bold mb-2">
                  2. Pilih Sistem Operasi (OS):
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {product.osSupported.map((os) => (
                    <button
                      key={os}
                      type="button"
                      onClick={() => setSelectedOs(os)}
                      className={`p-3 rounded-xl border text-left text-xs transition-all flex items-center justify-between cursor-pointer ${
                        selectedOs === os
                          ? 'border-ryusan-blue bg-ryusan-blue/10 font-extrabold text-ryusan-blue'
                          : `${boxSurface} opacity-80 hover:opacity-100`
                      }`}
                    >
                      <span>{os}</span>
                      {selectedOs === os && <Check className="w-4 h-4 text-ryusan-blue" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Add-ons */}
              {!product.pricing.isOneTime && (
                <div>
                  <label className="block text-xs font-bold mb-2">
                    3. Layanan Tambahan (Opsional):
                  </label>
                  <div className="space-y-2">
                    <label
                      className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ${boxSurface}`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={addonBackup}
                          onChange={(e) => setAddonBackup(e.target.checked)}
                          className="rounded border-slate-400 text-ryusan-blue focus:ring-0 w-4 h-4"
                        />
                        <div>
                          <div className="text-xs font-bold">Daily Snapshot & Auto Backup</div>
                          <div className={`text-[11px] ${mutedText}`}>
                            Pencadangan otomatis setiap malam dengan 3 restore point
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-ryusan-blue">
                        +Rp 25.000/bln
                      </span>
                    </label>

                    <label
                      className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ${boxSurface}`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={addonExtraIp}
                          onChange={(e) => setAddonExtraIp(e.target.checked)}
                          className="rounded border-slate-400 text-ryusan-blue focus:ring-0 w-4 h-4"
                        />
                        <div>
                          <div className="text-xs font-bold">
                            Tambahan 1x Dedicated IPv4 Publik
                          </div>
                          <div className={`text-[11px] ${mutedText}`}>
                            Reverse DNS (rDNS) / PTR record didukung penuh
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-ryusan-blue">
                        +Rp 35.000/bln
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* Voucher / Coupon Code Input Section */}
              <div className="pt-2">
                <label className="block text-xs font-bold mb-1.5">
                  {product.pricing.isOneTime ? '3.' : '4.'} Voucher / Kupon Diskon Promo:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: DISKON20 atau MEGA50"
                    className={`flex-1 border rounded-xl py-2 px-3 text-xs font-mono uppercase focus:outline-none focus:border-ryusan-orange ${boxSurface}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (voucherInput.trim()) {
                        setAppliedVoucher(voucherInput.trim().toUpperCase());
                      } else {
                        setAppliedVoucher(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Terapkan
                  </button>
                </div>

                {appliedVoucher && (
                  <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-mono flex items-center justify-between">
                    <span>
                      ✓ Kupon <strong>{appliedVoucher}</strong> aktif:{' '}
                      {appliedVoucher.toUpperCase() === 'MEGA50' || appliedVoucher.toUpperCase() === 'FLASH50'
                        ? 'Diskon 50%'
                        : appliedVoucher.toUpperCase() === 'DISKON10'
                        ? 'Diskon 10%'
                        : 'Diskon 20%'}
                    </span>
                    <strong className="text-emerald-500">
                      -Rp {Math.round(discountAmount).toLocaleString('id-ID')}
                    </strong>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Deploying Progress Screen */}
          {provisionState === 'deploying' && (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full border-4 border-ryusan-blue/20 border-t-ryusan-blue animate-spin flex items-center justify-center">
                <Terminal className="w-6 h-6 text-ryusan-blue animate-pulse" />
              </div>
              <h4 className="text-lg font-extrabold">
                Memproses Deploy Server ke NodeKPT...
              </h4>
              <p className={`text-xs max-w-sm mx-auto ${mutedText}`}>
                Mengalokasikan IP dedicated, menginstal image <strong>{selectedOs}</strong>, dan mengonfigurasi port uplink 10 Gbps.
              </p>

              <div
                className={`w-full max-w-md mx-auto p-3.5 rounded-2xl border text-left font-mono text-[11px] space-y-1.5 ${boxSurface}`}
              >
                <div className="text-emerald-500 font-bold">
                  ✓ Inisialisasi hypervisor KVM node...
                </div>
                <div className="text-emerald-500 font-bold">
                  ✓ Binding IP 103.189.{Math.floor(10 + Math.random() * 80)}.
                  {Math.floor(1 + Math.random() * 250)}
                </div>
                <div className={progress >= 50 ? 'text-emerald-500 font-bold' : mutedText}>
                  {progress >= 50
                    ? `✓ Menulis root image ${selectedOs}...`
                    : '... Mengunduh image kernel'}
                </div>
                <div className={progress >= 100 ? 'text-emerald-500 font-bold' : mutedText}>
                  {progress >= 100 ? '✓ Firewall Anti-DDoS aktif' : '... Memasang aturan firewall'}
                </div>
              </div>
            </div>
          )}

          {/* Completed Screen */}
          {provisionState === 'completed' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold">
                  ✓
                </div>
                <div>
                  <div className="text-sm font-extrabold">
                    Instance Aktif & Siap Digunakan!
                  </div>
                  <div className={`text-xs ${mutedText}`}>
                    Kredensial SSH / RDP telah dibuat secara otomatis untuk hostname{' '}
                    <strong>{hostname}</strong>.
                  </div>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border font-mono text-xs space-y-2 ${boxSurface}`}>
                <div className="flex justify-between items-center border-b border-slate-300/20 pb-2">
                  <span className={mutedText}>IP Address:</span>
                  <span className="font-extrabold">103.189.24.88</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-300/20 pb-2">
                  <span className={mutedText}>Username:</span>
                  <span className="font-extrabold">
                    {selectedOs.includes('Windows') ? 'Administrator' : 'root'}
                  </span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-300/20 pb-2">
                  <span className={mutedText}>Default Password:</span>
                  <div className="flex items-center gap-2">
                    <span className="text-ryusan-orange font-extrabold">
                      Nod3Kpt!2026#Secure
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText('Nod3Kpt!2026#Secure');
                        setCopiedPass(true);
                        setTimeout(() => setCopiedPass(false), 2000);
                      }}
                      className="opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      {copiedPass ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className={mutedText}>Status DDoS:</span>
                  <span className="text-emerald-500 font-bold">Protected (Mitigated)</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Summary & Button */}
        <div className={`p-5 border-t flex items-center justify-between ${headerFooterSurface}`}>
          {provisionState === 'config' && (
            <>
              <div>
                <div className={`text-[11px] ${mutedText}`}>Total Tagihan:</div>
                <div className="text-xl font-extrabold font-mono text-ryusan-blue tabular-nums">
                  {formattedTotal}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${mutedText}`}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleStartDeploy}
                  className="px-6 py-2.5 rounded-xl bg-ryusan-orange hover:bg-orange-600 text-white font-extrabold text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Proses & Lanjut Checkout</span>
                </button>
              </div>
            </>
          )}

          {provisionState === 'completed' && (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-ryusan-blue hover:bg-ryusan-blue-dark text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Tutup Modal Demo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
