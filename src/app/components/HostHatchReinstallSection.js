'use client';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import styles from './HostHatchReinstallSection.module.css';

const labels = { REINSTALLING: 'Menginstal OS', RESETTING: 'Menyiapkan password baru', ATTENTION: 'Perlu pemeriksaan admin', DONE: 'Reinstall selesai', RESOLVED: 'Kegagalan ditutup admin' };

export default function HostHatchReinstallSection({ item, d, onChanged }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(null);
  const [run, setRun] = useState(d.reinstall || null);
  const [image, setImage] = useState('');
  const [confirmNo, setConfirmNo] = useState('');
  const [erase, setErase] = useState(false);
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
  }, [open, base]);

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
        confirmOrderNumber: confirmNo.trim(), eraseConfirmed: erase, providerChecked,
      });
      setRun(result.run); setErase(false); setConfirmNo('');
      onChanged();
    } catch (e) { setError(e.message || 'Permintaan belum terkonfirmasi. Muat ulang status sebelum mencoba lagi.'); }
    finally { setBusy(false); }
  }
  const confirmed = !!orderNo && confirmNo.trim() === orderNo && erase && !busy;
  const attention = run?.status === 'ATTENTION';
  return (
    <section className={styles.box}>
      <button type="button" className={styles.toggle} onClick={() => setOpen(v => !v)} aria-expanded={open}>
        {open ? '▾' : '▸'} Reinstall OS
      </button>
      {run && <p role="status" className={styles.status}>{labels[run.status] || run.status} · {run.imageLabel || run.image}</p>}
      {open && <div className={styles.content}>
        <p>Instal ulang menggunakan image Linux dari HostHatch. Untuk Windows, instal Ubuntu terlebih dahulu, lalu gunakan “Convert ke Windows” setelah selesai.</p>
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        {!options && !error && <p role="status">Memeriksa server dan daftar OS…</p>}
        {run?.error && <p className={styles.warning}>{run.error}</p>}
        {run?.active && <p>Proses tetap dipantau saat jendela ditutup. Power dan konversi dinonaktifkan sampai proses terselesaikan.</p>}
        {run?.actionId && <p className={styles.reference}>Tindakan provider #{run.actionId} · Project {run.project}</p>}
        {!run?.active && options && !options.canReinstall && <p className={styles.warning}>{options.reason}</p>}
        {!run?.active && options?.canReinstall && <>
          <p>Server terverifikasi: <strong>{options.target.ip}</strong></p>
          <label className={styles.field}>Sistem operasi
            <select value={image} onChange={e => setImage(e.target.value)} disabled={busy}>
              <option value="">Pilih OS</option>
              {options.images.map(i => <option key={i.name} value={i.name}>{i.label}</option>)}
            </select>
          </label>
          <p className={styles.warning}>Seluruh data disk VPS akan dihapus. Pastikan backup sudah tersedia. Masa aktif dan tagihan tidak berubah.</p>
        </>}
        {((!run?.active && options?.canReinstall) || attention) && <>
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
          </> : <button type="button" className={styles.action} disabled={!confirmed || !image} onClick={() => submit('reinstall')}>{busy ? 'Mengirim permintaan…' : 'Hapus disk & reinstall'}</button>}
        </>}
        {run?.status === 'DONE' && <p>Provider menyatakan instalasi selesai. Password baru tersedia di detail VPS. Login belum diuji otomatis.</p>}
      </div>}
    </section>
  );
}
