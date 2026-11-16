'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import styles from './sellerVmCreate.module.css';

export default function SellerVmDialog({ title, closeLabel, onClose, busy = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus?.(); };
  }, []);
  return <dialog ref={ref} className={styles.dialog} aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.dialogHeader}><h2>{title}</h2><button type="button" className="btn btn-secondary btn-sm" aria-label={closeLabel} disabled={busy} onClick={onClose}><X size={18} /></button></div>
    {children}
  </dialog>;
}
