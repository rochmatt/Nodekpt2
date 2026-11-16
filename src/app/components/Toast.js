'use client';

import { createContext, useContext, useState, useCallback } from 'react';
import styles from './dashboard.module.css';
import { useTranslations } from 'next-intl';

const ToastContext = createContext(null);

const AUTO_DISMISS_MS = 4000;

/** Words that mean "this did not work" — Indonesian and English, as used across this codebase. */
const LOOKS_LIKE_FAILURE = /\b(gagal|Gagal|GAGAL|tidak bisa|tidak dapat|tidak valid|tidak ditemukan|ditolak|wajib diisi|error|Error|failed|Failed|invalid|Invalid)\b/;

export function ToastProvider({ children }) {
  const t = useTranslations('toast');
  const [toasts, setToasts] = useState([]);

  /**
   * Tambah toast. Untuk loading (no auto-dismiss), pakai type='loading'.
   * Return id supaya bisa di-update / di-dismiss manual.
   *
   * THE TRAP IN THAT DEFAULT: `type` defaults to 'success', so `addToast('Gagal menyimpan')` renders a
   * GREEN SUCCESS toast for a failure — the user is told the opposite of what happened, and nothing in
   * the code looks wrong. The default is not changed (751 of 778 call sites already pass a type
   * explicitly, and the 27 that do not are all genuine successes), but a message that reads like a
   * failure with no type is almost certainly a mistake, so say so loudly in development.
   */
  const addToast = useCallback((message, type) => {
    if (process.env.NODE_ENV !== 'production' && type === undefined && LOOKS_LIKE_FAILURE.test(String(message || ''))) {
      // Dev-only. Not thrown and not shown to users — a wrong colour must never become a crash.
      console.warn(`[Toast] "${String(message).slice(0, 70)}" terbaca seperti KEGAGALAN tapi dikirim `
        + "tanpa type, jadi akan tampil HIJAU sebagai sukses. Tambahkan , 'error'.");
    }
    const resolved = type === undefined ? 'success' : type;
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type: resolved }]);
    if (resolved !== 'loading') {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, AUTO_DISMISS_MS);
    }
    return id;
  }, []);

  /**
   * Update toast existing (mis. loading → success/error).
   * Auto-dismiss kalau type bukan loading.
   */
  const updateToast = useCallback((id, message, type = 'success') => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, message, type } : t)));
    if (type !== 'loading') {
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, AUTO_DISMISS_MS);
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /**
   * Pattern paling sering dipakai: jalankan async function, tampilkan
   * loading toast, lalu auto-flip ke success/error.
   *
   * Usage:
   *   await toastPromise(api.post('/x'), {
   *     loading: 'Sync sedang berjalan…',
   *     success: (r) => `Sukses (${r.count} items)`,
   *     error: (e) => `Gagal: ${e.message}`,
   *   });
   */
  /**
   * Pattern paling sering dipakai: jalankan async, tampilkan loading toast,
   * auto-flip ke success/error.
   *
   * Soft error support: kalau `success` callback return null/false, toast
   * di-flip jadi error pakai `error` callback (atau pesan default).
   *
   * Usage:
   *   await toastPromise(api.post('/x'), {
   *     loading: 'Sync sedang berjalan…',
   *     success: (r) => r.ok ? `Sukses (${r.count} items)` : null,  // null → error
   *     error: (e, r) => r?.error || e?.message || 'Gagal',
   *   });
   */
  const toastPromise = useCallback(async (promise, msgs = {}) => {
    const id = addToast(msgs.loading || t('processing'), 'loading');
    try {
      const result = await promise;
      const successMsg = typeof msgs.success === 'function' ? msgs.success(result) : (msgs.success || t('success'));
      if (successMsg === null || successMsg === false) {
        // Soft error: backend return ok=false
        const errMsg = typeof msgs.error === 'function'
          ? msgs.error(null, result)
          : (msgs.error || result?.error || t('opFailed'));
        updateToast(id, errMsg, 'error');
      } else {
        updateToast(id, successMsg, 'success');
      }
      return result;
    } catch (e) {
      const errorMsg = typeof msgs.error === 'function' ? msgs.error(e) : (msgs.error || e.message || t('failed'));
      updateToast(id, errorMsg, 'error');
      throw e;
    }
  }, [addToast, updateToast, t]);

  return (
    <ToastContext.Provider value={{ addToast, updateToast, removeToast, toastPromise }}>
      {children}
      <div className={styles.toastContainer}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onClose }) {
  const isLoading = toast.type === 'loading';
  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';
  const isInfo = toast.type === 'info';

  const cls = [
    styles.toast,
    isError && styles.toastError,
    isSuccess && styles.toastSuccess,
    isLoading && styles.toastLoading,
    isInfo && styles.toastInfo,
  ].filter(Boolean).join(' ');

  return (
    <div className={cls}>
      <span>
        {isLoading ? <Spinner /> : isError ? '❌' : isInfo ? 'ℹ️' : '✅'}
      </span>
      <span className={styles.toastMessage}>{toast.message}</span>
      {!isLoading && (
        <button className={styles.toastClose} onClick={onClose}>✕</button>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span style={{
      display: 'inline-block',
      width: 14, height: 14,
      border: '2px solid var(--border-color-hover)',
      borderTopColor: '#0d9488',
      borderRadius: '50%',
      animation: 'nktSpin 0.8s linear infinite',
      verticalAlign: 'middle',
    }}>
      <style>{`@keyframes nktSpin { to { transform: rotate(360deg); } }`}</style>
    </span>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}
