'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import styles from './HostHatchReinstallSection.module.css';

const labels = { REINSTALLING: 'Menginstal OS', RESETTING: 'Menyiapkan password baru', ATTENTION: 'Perlu pemeriksaan admin', WINDOWS_QUEUED: 'Menyiapkan konversi Windows', WINDOWS_INSTALLING: 'Menginstal Windows', WINDOWS_VERIFYING: 'Memverifikasi Windows dan password', WINDOWS_PASSWORD: 'Menunggu reset dari agen Windows', DONE: 'Proses selesai', RESOLVED: 'Kegagalan ditutup admin' };

export default function HostHatchReinstallSection({ item, d, onChanged }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(null);
  const [run, setRun] = useState(d.reinstall || null);
  const [image, setImage] = useState('');
  const [confirmNo, setConfirmNo] = useState('');
  const [erase, setErase] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [mode, setMode] = useState('install');
  const [providerChecked, setProviderChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const orderNo = d.orderNumber;
  const base = `/api/admin/hosthatch/${item.id}`;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api.get(`${base}/reinstall-options`).then(r => {
      if (alive) { setOptions(r); setRun(r.run); setError(''); }
    }).catch(e => { if (alive) setError(e.message || 'Pilihan reinstall belum dapat dimuat.'); });
    return () => { alive = false; };
  }, [open, base, run?.active]);

  useEffect(() => {
    if (!run?.active) return;
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const r = await api.get(`${base}/reinstall-status`);
        if (!alive) return;
        setRun(r.run);
        if (!r.run?.active) onChanged();
      } catch (e) { if (alive) setError(e.message || 'Status belum dapat diperbarui.'); }
    }, 10000);
    return () => { alive = false; clearInterval(timer); };
  }, [run?.active, base, onChanged]);

  async function submit(action) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const result = await api.post(`${base}/${action}`, {
        image, targetId: options?.target?.id, project: options?.target?.project,
        confirmOrderNumber: confirmNo.trim(), eraseConfirmed: erase, providerChecked, resetConfirmed: resetConfirm,
      });
      setRun(result.run); setErase(false); setResetConfirm(false); setConfirmNo('');
      onChanged();
    } catch (e) { setError(e.message || 'Permintaan belum terkonfirmasi. Muat ulang status sebelum mencoba lagi.'); }
    finally { setBusy(false); }
  }
  const confirmed = !!orderNo && confirmNo.trim() === orderNo && erase && !busy;
  const attention = run?.status === 'ATTENTION';
  const resetMode = mode === 'reset' && !run?.active;
  const windowsImage = options?.images?.find(i => i.name === image)?.kind === 'windows';
  return (
    <section className={styles.box}>
      <button type="button" className={styles.toggle} onClick={() => setOpen(v => !v)} aria-expanded={open}>
        {open ? '▾' : '▸'} OS & password
      </button>
      {run && <p role="status" className={styles.status}>{run.kind === 'linux-reset' && run.status === 'RESOLVED' ? 'Reset password tidak berhasil' : (labels[run.status] || run.status)} · {run.imageLabel || run.image}</p>}
      {open && <div className={styles.content}>
        <p>Linux menggunakan image HostHatch. Windows dipasang melalui Ubuntu lalu konversi NodeKPT, dengan agen untuk reset password Administrator.</p>
        {!run?.active && <div role="group" aria-label="Jenis tindakan">
          <button type="button" className={styles.secondary} aria-pressed={!resetMode} disabled={busy} onClick={() => { setMode('install'); setConfirmNo(''); setResetConfirm(false); }}>Instal ulang OS</button>{' '}
          <button type="button" className={styles.secondary} aria-pressed={resetMode} disabled={busy} onClick={() => { setMode('reset'); setConfirmNo(''); setErase(false); }}>{d.isWindows ? 'Reset password Windows' : 'Reset password root'}</button>
        </div>}
        {resetMode && options && !d.isWindows && <>
          <p>Reset membuat password root baru lewat agen tamu HostHatch, tanpa menghapus disk. VPS harus menyala. Password lama tetap berlaku sampai provider memastikan perubahan.</p>
          {!options.target && <p className={styles.warning}>{options.reason || 'Server belum terverifikasi di Console HostHatch.'}</p>}
          {options.target && <>
            <p>Server terverifikasi: <strong>{options.target.ip}</strong></p>
            <label className={styles.field}>Ketik nomor pesanan {orderNo}<input value={confirmNo} onChange={e => setConfirmNo(e.target.value)} autoComplete="off" disabled={busy} /></label>
            <label className={styles.check}><input type="checkbox" checked={resetConfirm} onChange={e => setResetConfirm(e.target.checked)} disabled={busy} /><span>Saya menyetujui penggantian password root VPS ini.</span></label>
            <button type="button" className={styles.action} disabled={busy || !resetConfirm || !orderNo || confirmNo.trim() !== orderNo} onClick={() => submit('linux-reset-password')}>{busy ? 'Mengirim…' : 'Reset password root'}</button>
          </>}
        </>}
        {resetMode && options && d.isWindows && <>
          <p>Reset mengubah password Administrator tanpa menghapus disk. Password baru ditampilkan setelah agen memverifikasi login lokal; koneksi RDP tetap bergantung pada jaringan VPS.</p>
          {!options.windows?.canReset && <p className={styles.warning}>{options.windows?.reason || options.reason || 'Agen Windows belum tersedia.'}</p>}
          {options.windows?.canReset && <>
            <p>Server terverifikasi: <strong>{options.target.ip}</strong></p>
            <label className={styles.field}>Ketik nomor pesanan {orderNo}<input value={confirmNo} onChange={e => setConfirmNo(e.target.value)} autoComplete="off" disabled={busy} /></label>
            <label className={styles.check}><input type="checkbox" checked={resetConfirm} onChange={e => setResetConfirm(e.target.checked)} disabled={busy} /><span>Saya menyetujui penggantian password Administrator VPS ini.</span></label>
            <button type="button" className={styles.action} disabled={busy || !resetConfirm || !orderNo || confirmNo.trim() !== orderNo} onClick={() => submit('windows-reset-password')}>{busy ? 'Mengirim…' : 'Reset password Administrator'}</button>
          </>}
        </>}
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        {!options && !error && <p role="status">Memeriksa server dan daftar OS…</p>}
        {run?.error && <p className={styles.warning}>{run.error}</p>}
        {run?.active && <p>Proses tetap dipantau saat jendela ditutup. Power dan konversi dinonaktifkan sampai proses terselesaikan.</p>}
        {run?.actionId && <p className={styles.reference}>Tindakan provider #{run.actionId} · Project {run.project}</p>}
        {!resetMode && !run?.active && options && !options.canReinstall && <p className={styles.warning}>{options.reason}</p>}
        {!resetMode && !run?.active && options?.canReinstall && <>
          <p>Server terverifikasi: <strong>{options.target.ip}</strong></p>
          <label className={styles.field}>Sistem operasi
            <select value={image} onChange={e => setImage(e.target.value)} disabled={busy}>
              <option value="">Pilih OS</option>
              {options.images.map(i => <option key={i.name} value={i.name}>{i.label}</option>)}
            </select>
          </label>
          {windowsImage && <p>Ubuntu dasar → Windows → verifikasi agen dan RDP. Proses dapat memerlukan 20–45 menit. Reset berikutnya memerlukan agen tetap berjalan dan HTTPS keluar tersedia.</p>}
          {!options.images.some(i => i.kind === 'windows') && <p>{options.windowsReason}</p>}
          <p className={styles.warning}>Seluruh data disk VPS akan dihapus. Pastikan backup sudah tersedia. Masa aktif dan tagihan tidak berubah.</p>
        </>}
        {((!resetMode && !run?.active && options?.canReinstall) || attention) && <>
          <label className={styles.field}>Ketik nomor pesanan {orderNo}
            <input value={confirmNo} onChange={e => setConfirmNo(e.target.value)} autoComplete="off" disabled={busy} />
          </label>
          <label className={styles.check}><input type="checkbox" checked={erase} onChange={e => setErase(e.target.checked)} disabled={busy} />
            <span>{attention ? 'Saya memahami proses dapat dilanjutkan dan data disk dapat dihapus.' : 'Saya menyetujui penghapusan seluruh data disk VPS ini.'}</span>
          </label>
          {attention ? <>
            <button type="button" className={styles.action} disabled={!confirmed} onClick={() => submit('reinstall-resume')}>{busy ? 'Memproses…' : 'Periksa / lanjutkan tindakan yang sama'}</button>
            {run.stage === 'RESETTING' && run.actionId && <button type="button" className={styles.secondary} disabled={!confirmed} onClick={() => submit('reinstall-password')}>Buat password baru setelah kegagalan reset</button>}
            {run.stage === 'REINSTALLING' && run.actionId && <>
              <label className={styles.check}><input type="checkbox" checked={providerChecked} onChange={e => setProviderChecked(e.target.checked)} /><span>Saya sudah memeriksa disk dan OS melalui panel provider.</span></label>
              <button type="button" className={styles.secondary} disabled={!confirmed || !providerChecked} onClick={() => submit('reinstall-resolve')}>Tutup jika provider memastikan gagal</button>
            </>}
            <p>Jika provider melaporkan gagal, periksa server di Console HostHatch. Tombol lanjutkan memakai tindakan yang sama, bukan memulai reinstall baru.</p>
          </> : <button type="button" className={styles.action} disabled={!confirmed || !image} onClick={() => submit('reinstall')}>{busy ? 'Mengirim permintaan…' : windowsImage ? 'Hapus disk & instal Windows' : 'Hapus disk & reinstall'}</button>}
        </>}
        {run?.status === 'DONE' && <p>{run.kind === 'linux-reset' ? 'Provider membuat password root baru. Password tersedia di detail VPS dan dashboard pembeli.' : run.kind?.startsWith('windows') ?'Agen Windows telah memverifikasi password Administrator. Password baru tersedia di detail VPS.' : 'Provider menyatakan instalasi selesai. Password baru tersedia di detail VPS. Login belum diuji otomatis.'}</p>}
      </div>}
    </section>
  );
}
