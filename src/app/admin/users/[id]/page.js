'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Shield, Wallet, Store, Activity, User as UserIcon, Mail, Calendar,
  LogOut, KeyRound, ShieldOff, ShieldCheck, UserX, UserCheck, Trash2, Lock, Eye, EyeOff, Dice5,
  RefreshCw, AlertTriangle, Monitor, MapPin, Server, FileCheck, Copy, MessageSquare, Receipt,
  Phone, Home, Printer,
} from 'lucide-react';
import HoldCasePanel from '../../../components/HoldCasePanel';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/Toast';
import { useAuth } from '../../../components/AuthProvider';
import styles from '../../../components/dashboard.module.css';
import EscapeToClose from '../../../components/EscapeToClose';
import { PageSkeleton } from '../../../components/Skeleton';

const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

// ============================================================================
// Confirmation modal
// ============================================================================
function ConfirmModal({ open, title, message, danger = false, confirmLabel = 'Konfirmasi', onConfirm, onCancel, loading }) {
  if (!open) return null;
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 9000, backdropFilter: 'blur(2px)',
    }} onClick={onCancel}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 14, padding: 24, maxWidth: 440, width: '90%',
          boxShadow: '0 24px 48px rgba(15,23,42,0.2)',
        }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: danger ? '#fee2e2' : '#fef3c7',
            color: danger ? '#b91c1c' : '#92400e',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <AlertTriangle size={22} strokeWidth={2} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h3>
            <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{message}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
          <button className="btn btn-secondary btn-sm" onClick={onCancel} disabled={loading}>Batal</button>
          <button
            className="btn btn-sm"
            onClick={onConfirm}
            disabled={loading}
            style={{
              background: danger ? '#ef4444' : 'var(--accent-primary)',
              color: '#fff', borderColor: 'transparent',
            }}
          >
            {loading ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// User header card
// ============================================================================
function UserHeader({ user, financial }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [messaging, setMessaging] = useState(false);
  const initials = (user.name || '?').charAt(0).toUpperCase();
  // Open (or reuse) a chat thread with this user, then jump to the admin inbox
  // with it pre-selected (SellerInbox reads ?c=<id>). Admin can message anyone.
  const messageUser = async () => {
    setMessaging(true);
    try {
      const r = await api.post('/api/seller/conversations/open', { buyerId: user.id });
      router.push(`/admin/messages?c=${r.conversation.id}`);
    } catch (e) {
      addToast(e.message || 'Gagal membuka pesan', 'error');
      setMessaging(false);
    }
  };
  return (
    <>
      {/* Identity card */}
      <div className={styles.card} style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{
          width: 72, height: 72, borderRadius: '50%',
          background: 'linear-gradient(135deg, #0d9488, #0ea5e9)',
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 800, fontSize: 28, flexShrink: 0, boxShadow: 'var(--shadow-sm)',
        }}>{initials}</div>

        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>{user.name}</h1>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginTop: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Mail size={14} /> {user.email}</span>
            <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}><Calendar size={14} /> Daftar {new Date(user.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <Pill text={user.role} bg={{ ADMIN: '#fef3c7', SELLER: '#e0f2fe', BUYER: '#ccfbf1' }[user.role]} fg={{ ADMIN: '#92400e', SELLER: '#075985', BUYER: '#115e59' }[user.role]} />
            {user.isBanned ? <Pill text="Banned" bg="#fee2e2" fg="#991b1b" />
              : user.isVerified ? <Pill text="Verified" bg="#d1fae5" fg="#065f46" />
              : <Pill text="Unverified" bg="#fef3c7" fg="#92400e" />}
            {user.is2faEnabled && <Pill text="2FA Aktif" bg="#e0e7ff" fg="#3730a3" />}
          </div>
        </div>
        <button className="btn btn-primary btn-sm" onClick={messageUser} disabled={messaging}
          style={{ gap: 6, whiteSpace: 'nowrap', alignSelf: 'flex-start' }}>
          <MessageSquare size={15} /> {messaging ? 'Membuka…' : 'Kirim Pesan'}
        </button>
      </div>

      {/* Stat strip — 4 metrics with dividers */}
      <div className={styles.card} style={{ padding: 0, marginTop: 12, overflow: 'hidden' }}>
        <div className={styles.statStripGrid}>
          <StatStripItem Icon={Wallet}  label="Total Spent" value={rupiah(financial?.totalSpent)} color="#10b981" />
          <StatStripItem Icon={Server}  label="VPS Aktif"   value={financial?.activeVps ?? 0}     color="#0ea5e9" />
          <StatStripItem Icon={Calendar} label="Orders"     value={user._count?.orders ?? 0}      color="#f59e0b" />
          <StatStripItem Icon={Monitor} label="Sessions"    value={user._count?.sessions ?? 0}    color="#8b5cf6" />
        </div>
      </div>
    </>
  );
}

function Pill({ text, bg, fg }) {
  return <span style={{ padding: '3px 10px', fontSize: 11, fontWeight: 700, borderRadius: 999, background: bg, color: fg }}>{text}</span>;
}

function StatStripItem({ Icon, label, value, color }) {
  return (
    <div className={styles.statStripItem}>
      <div style={{
        width: 38, height: 38, borderRadius: 10, flexShrink: 0,
        background: `${color}18`, color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={18} strokeWidth={1.9} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{
          fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
          letterSpacing: 0.06, color: 'var(--text-tertiary)',
          marginBottom: 2, whiteSpace: 'nowrap',
        }}>{label}</div>
        <div style={{
          fontSize: 18, fontWeight: 700, color: 'var(--text-primary)',
          lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{value}</div>
      </div>
    </div>
  );
}

// ============================================================================
// Tabs nav
// ============================================================================
function TabsNav({ tabs, active, onChange }) {
  return (
    <div style={{
      display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid var(--border-color)',
      overflowX: 'auto', whiteSpace: 'nowrap',
    }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '12px 16px', border: 'none', background: 'transparent',
            color: active === t.id ? 'var(--accent-primary-dark)' : 'var(--text-secondary)',
            fontWeight: active === t.id ? 600 : 500, fontSize: 14, cursor: 'pointer',
            borderBottom: active === t.id ? '2px solid var(--accent-primary)' : '2px solid transparent',
            marginBottom: -1,
          }}
        >
          <t.Icon size={16} strokeWidth={1.9} /> {t.label}
        </button>
      ))}
    </div>
  );
}

// ============================================================================
// Tab A: Profil & Keamanan
// ============================================================================
const ADMIN_SUBROLES = [
  { key: 'SUPER',     label: 'Super Admin',     desc: 'Kontrol penuh seluruh platform.' },
  { key: 'FINANCE',   label: 'Finance Admin',   desc: 'Kelola transaksi, payout, keuangan.' },
  { key: 'CS',        label: 'Customer Service', desc: 'Tangani support ticket & sengketa.' },
  { key: 'MODERATOR', label: 'Moderator',       desc: 'Review KYC seller & moderasi konten.' },
  { key: 'STAFF',     label: 'Staff Admin',     desc: 'Akses dasar (read + verify + balas tiket).' },
];

function TabSecurity({ user, onChanged }) {
  const { addToast } = useToast();
  const { hasPermission } = useAuth();
  const [confirm, setConfirm] = useState(null); // { title, message, danger, confirmLabel, onConfirm }
  const [working, setWorking] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [setPasswordOpen, setSetPasswordOpen] = useState(false);
  const [walletDebitOpen, setWalletDebitOpen] = useState(false);
  const [walletCreditOpen, setWalletCreditOpen] = useState(false);
  const canEditAdminRole = hasPermission('users.adminRole');
  const canSetPassword = hasPermission('users.password_set');
  const isSuper = hasPermission('*'); // only SUPER holds the wildcard

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const data = await api.get(`/api/admin/users/${user.id}/sessions`);
      setSessions(data.sessions || []);
    } catch { /* ignore */ }
    finally { setSessionsLoading(false); }
  }, [user.id]);

  useEffect(() => { loadSessions(); }, [loadSessions]);

  function ask(opts) { setConfirm(opts); }

  async function runUpdate(body, msg) {
    setWorking(true);
    try {
      await api.put(`/api/admin/users/${user.id}`, body);
      addToast(msg || 'Berhasil disimpan', 'success');
      setConfirm(null);
      onChanged?.();
      loadSessions();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setWorking(false); }
  }

  async function runPost(path, msg) {
    setWorking(true);
    try {
      const data = await api.post(`/api/admin/users/${user.id}${path}`);
      addToast(msg || data?.message || 'OK', 'success');
      setConfirm(null);
      loadSessions();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setWorking(false); }
  }

  async function revokeSession(id) {
    try {
      await api.delete(`/api/admin/users/${user.id}/sessions/${id}`);
      addToast('Session dicabut', 'success');
      loadSessions();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
  }

  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16 }}>
        {/* Role panel */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Role</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 12px' }}>
            Role saat ini: <strong>{user.role}</strong>
            {user.role === 'ADMIN' && user.adminRole && (
              <> · Sub-role: <strong>{user.adminRole}</strong></>
            )}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['BUYER', 'SELLER', 'ADMIN'].filter((r) => r !== user.role).map((r) => (
              <button
                key={r}
                className="btn btn-secondary btn-sm"
                onClick={() => ask({
                  title: `Ubah role ke ${r}?`,
                  message: r === 'ADMIN'
                    ? `User akan masuk ke dashboard admin. Default sub-role: STAFF (akses terbatas). Ubah sub-role di panel di bawah untuk berikan akses lebih.`
                    : r === 'SELLER'
                    ? `User akan bisa membuka toko dan menjual VPS. Seller profile akan otomatis dibuat.`
                    : `User akan menjadi buyer biasa.`,
                  danger: r === 'ADMIN',
                  confirmLabel: `Ubah ke ${r}`,
                  onConfirm: () => runUpdate({ role: r }, `Role diubah ke ${r}`),
                })}
              >Jadikan {r}</button>
            ))}
          </div>
        </div>

        {/* Admin sub-role panel — only shown when user is ADMIN */}
        {user.role === 'ADMIN' && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Admin Sub-Role</h3>
            {!canEditAdminRole ? (
              <>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '0 0 8px' }}>
                  Sub-role saat ini: <strong>{user.adminRole || '—'}</strong>
                </p>
                <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: 0 }}>
                  Hanya Super Admin yang dapat mengubah sub-role.
                </p>
              </>
            ) : (
              <>
                <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '0 0 12px' }}>
                  Pilih level akses untuk admin ini. Permission akan menyesuaikan otomatis.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {ADMIN_SUBROLES.map((sr) => (
                    <button
                      key={sr.key}
                      onClick={() => {
                        if (sr.key === user.adminRole) return;
                        ask({
                          title: `Set sub-role ke ${sr.label}?`,
                          message: `${sr.desc}\n\nPerubahan ini akan langsung berlaku.`,
                          danger: sr.key === 'SUPER',
                          confirmLabel: `Set ${sr.label}`,
                          onConfirm: () => runUpdate({ adminRole: sr.key }, `Sub-role diset ke ${sr.label}`),
                        });
                      }}
                      disabled={sr.key === user.adminRole}
                      style={{
                        textAlign: 'left',
                        padding: '8px 12px',
                        border: '1px solid',
                        borderColor: sr.key === user.adminRole ? 'var(--accent-primary)' : 'var(--border-color)',
                        borderRadius: 10,
                        background: sr.key === user.adminRole ? '#f0fdfa' : '#fff',
                        cursor: sr.key === user.adminRole ? 'default' : 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 13, color: 'var(--text-primary)' }}>{sr.label}</strong>
                        {sr.key === user.adminRole && (
                          <span style={{ fontSize: 11, color: 'var(--accent-primary-dark)', fontWeight: 700 }}>● Aktif</span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{sr.desc}</div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Status panel */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Status Akun</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {user.isBanned ? (
              <button className="btn btn-primary btn-sm" style={{ gap: 6 }}
                onClick={() => ask({
                  title: 'Unban user ini?',
                  message: `${user.name} akan bisa login kembali.`,
                  confirmLabel: 'Unban',
                  onConfirm: () => runUpdate({ isBanned: false }, 'User di-unban'),
                })}>
                <UserCheck size={14} /> Unban
              </button>
            ) : (
              <button className="btn btn-sm" style={{ background: '#ef4444', color: '#fff', gap: 6 }}
                onClick={() => ask({
                  title: 'Ban user ini?',
                  message: `${user.name} tidak akan bisa login. Semua session aktif akan dicabut. Data tetap ada — bisa di-unban kapan saja.`,
                  danger: true, confirmLabel: 'Ban User',
                  onConfirm: () => runUpdate({ isBanned: true }, 'User di-ban'),
                })}>
                <UserX size={14} /> Ban User
              </button>
            )}

            {!user.isVerified && (
              <button className="btn btn-secondary btn-sm" style={{ gap: 6 }}
                onClick={() => ask({
                  title: 'Verify user ini?',
                  message: 'User akan ditandai sebagai verified.',
                  confirmLabel: 'Verify', onConfirm: () => runUpdate({ isVerified: true }, 'User di-verify'),
                })}>
                <ShieldCheck size={14} /> Verify
              </button>
            )}
          </div>
        </div>

        {/* Security panel */}
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Keamanan</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" style={{ gap: 6 }}
              onClick={() => ask({
                title: 'Force logout semua session?',
                message: 'Semua perangkat user akan dipaksa logout dan harus login ulang.',
                confirmLabel: 'Force Logout',
                onConfirm: () => runPost('/force-logout', 'Semua session dicabut'),
              })}>
              <LogOut size={14} /> Force Logout
            </button>

            <button className="btn btn-secondary btn-sm" style={{ gap: 6 }}
              onClick={() => ask({
                title: 'Kirim email reset password?',
                message: `Link reset akan dikirim ke ${user.email} (berlaku 30 menit).`,
                confirmLabel: 'Kirim',
                onConfirm: () => runPost('/reset-password', 'Email reset password dikirim'),
              })}>
              <KeyRound size={14} /> Reset via Email
            </button>

            {canSetPassword && (
              <button
                className="btn btn-sm"
                style={{ background: '#fef3c7', color: '#92400e', gap: 6 }}
                onClick={() => setSetPasswordOpen(true)}
                title="Set password langsung (gunakan jika email user hilang/rusak)"
              >
                <Lock size={14} /> Set Password Langsung
              </button>
            )}

            {user.is2faEnabled && (
              <button className="btn btn-secondary btn-sm" style={{ gap: 6, color: '#b91c1c' }}
                onClick={() => ask({
                  title: 'Reset 2FA?',
                  message: 'User akan kehilangan akses 2FA dan harus enroll ulang. Gunakan ini jika user kehilangan device authenticator.',
                  danger: true, confirmLabel: 'Reset 2FA',
                  onConfirm: () => runUpdate({ reset2fa: true }, '2FA di-reset'),
                })}>
                <ShieldOff size={14} /> Reset 2FA
              </button>
            )}
          </div>
        </div>

        {/* Wallet panel — deduct balance for a manual (off-platform) payout.
            SUPER admin only (a money operation). */}
        {isSuper && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle} style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 7 }}>
            <Wallet size={16} /> Wallet balance
          </h3>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', marginBottom: 4 }}>
            Rp {Number(user.walletBalance || 0).toLocaleString('id-ID')}
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.5 }}>
            Buyers cannot withdraw balance (e-money rules). For a manual payout: transfer to the buyer&apos;s bank yourself, then <strong>deduct the balance</strong> here so it cannot be spent twice.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', gap: 6 }}
              disabled={Number(user.walletBalance || 0) <= 0}
              onClick={() => setWalletDebitOpen(true)}
              title={Number(user.walletBalance || 0) <= 0 ? 'Balance is 0 — nothing to deduct' : 'Deduct balance after a manual transfer'}>
              <Wallet size={14} /> Deduct balance (manual payout)
            </button>
            {/* Credit — the escape valve for a buyer the payment gateway refuses
                outright (iPaymu 406 "Suspicious buyer" is a risk flag on their
                phone, so it repeats on every channel and they can never fund the
                wallet themselves). Mints balance, so SUPER-only like the debit. */}
            <button className="btn btn-sm" style={{ background: '#f0fdfa', color: '#0f766e', border: '1px solid #99f6e4', gap: 6 }}
              onClick={() => setWalletCreditOpen(true)}
              title="Add balance manually when the payment gateway refuses this buyer">
              <Wallet size={14} /> Add balance (manual credit)
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Active sessions */}
      <div className={styles.card} style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 className={styles.cardTitle}>Session Aktif</h3>
          <button className="btn btn-secondary btn-sm" onClick={loadSessions} style={{ gap: 4 }}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
        {sessionsLoading ? <div className="spinner" /> : sessions.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)', fontSize: 13, margin: 0 }}>Tidak ada session aktif.</p>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Perangkat</th><th>IP</th><th>Mulai</th><th>Berakhir</th><th></th></tr></thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontSize: 12 }}>
                      <Monitor size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {(s.userAgent || 'Unknown').slice(0, 80)}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                      <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {s.ipAddress || '—'}
                    </td>
                    <td style={{ fontSize: 12 }}>{new Date(s.createdAt).toLocaleString('id-ID')}</td>
                    <td style={{ fontSize: 12 }}>{new Date(s.expiresAt).toLocaleString('id-ID')}</td>
                    <td style={{ textAlign: 'right' }}>
                      <button className="btn btn-sm" style={{ color: '#b91c1c' }} onClick={() => revokeSession(s.id)}>Revoke</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        danger={confirm?.danger}
        confirmLabel={confirm?.confirmLabel}
        loading={working}
        onConfirm={confirm?.onConfirm}
        onCancel={() => setConfirm(null)}
      />

      <SetPasswordModal
        open={setPasswordOpen}
        user={user}
        onClose={() => setSetPasswordOpen(false)}
        onDone={() => { setSetPasswordOpen(false); loadSessions(); }}
      />

      <WalletDebitModal
        open={walletDebitOpen}
        user={user}
        onClose={() => setWalletDebitOpen(false)}
        onDone={() => { setWalletDebitOpen(false); onChanged?.(); }}
      />

      {/* `key` flips with `open` so each opening REMOUNTS the modal with pristine
          state. The sibling debit modal clears its fields from inside an effect,
          which is what trips react-hooks/set-state-in-effect — remounting gets the
          same reset without the cascading render. */}
      <WalletCreditModal
        key={walletCreditOpen ? 'credit-open' : 'credit-closed'}
        open={walletCreditOpen}
        user={user}
        onClose={() => setWalletCreditOpen(false)}
        onDone={() => { setWalletCreditOpen(false); onChanged?.(); }}
      />
    </>
  );
}

/**
 * WalletCreditModal — manually add balance to a user's wallet.
 *
 * The escape valve for a buyer the payment gateway refuses outright: iPaymu
 * answers 406 "Suspicious buyer" on a risk flag tied to the payer's phone, so it
 * repeats on QRIS, VA, every channel — that buyer cannot fund their own wallet no
 * matter what they click.
 *
 * This MINTS balance out of nothing, so it mirrors the debit modal's safeguards:
 * a reason that reaches the buyer and lands in the audit log, and a two-stage
 * confirm. The server caps the amount (wallet.maxManualCreditIdr); the cap is NOT
 * duplicated here on purpose — a hardcoded copy would drift from the setting, so
 * we let the server reject and show its message, which names the live cap.
 */
function WalletCreditModal({ open, user, onClose, onDone }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  const balance = Number(user?.walletBalance || 0);

  // Escape-to-close only. Field resetting is handled by the `key` remount in the
  // parent, so this effect never touches state.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;
  const amt = Math.round(Number(amount));
  // Mirrors the server's own guards so the buyer-facing error is a last resort,
  // not the first thing the admin sees.
  const reasonShort = reason.trim().length > 0 && reason.trim().length < 10;
  const invalid = !(amt > 0) || reason.trim().length < 10 || !acknowledged;
  const disarm = () => setArmed(false);

  function handleClick() {
    if (invalid || busy) return;
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    submit();
  }

  async function submit() {
    if (invalid) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/users/${user.id}/wallet-credit`, { amount: amt, reason: reason.trim() });
      addToast(`Credited Rp ${Number(r.credited).toLocaleString('id-ID')}. New balance: Rp ${Number(r.balanceAfter).toLocaleString('id-ID')}.`, 'success');
      onDone?.();
    } catch (e) { addToast(e.message || 'Failed to credit the wallet.', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={() => !busy && onClose()} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: '#f0fdfa', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Wallet size={22} color="#0d9488" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>Manual credit</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>Add wallet balance</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" disabled={busy}
            style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>✕</button>
        </div>

        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            For a buyer the payment gateway refuses outright. This <strong>creates balance</strong> for <strong>{user?.email}</strong> without any money arriving — use it only when you have settled with them another way.
          </p>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '9px 12px' }}>
            <span style={{ color: '#94a3b8' }}>Current balance</span>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>Rp {balance.toLocaleString('id-ID')}</span>
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>Amount (Rp)</label>
            <input type="number" min="0" step="1" value={amount} onChange={(e) => { setAmount(e.target.value); disarm(); }} disabled={busy}
              placeholder="e.g. 100000"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: 14, border: '1px solid #cbd5e1', borderRadius: 10, color: '#0f172a', outline: 'none' }} />
            {amt > 0 && (
              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
                New balance would be <strong>Rp {(balance + amt).toLocaleString('id-ID')}</strong>
              </div>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>
              Reason <span style={{ color: '#dc2626' }}>*</span>
              <span style={{ fontWeight: 400, color: '#94a3b8' }}> — shown to the buyer and kept in the audit log</span>
            </label>
            <textarea value={reason} onChange={(e) => { setReason(e.target.value); disarm(); }} disabled={busy}
              rows={2} maxLength={300} placeholder="e.g. iPaymu declined this buyer (406 Suspicious buyer); paid by bank transfer ref …"
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 56, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: `1px solid ${reasonShort ? '#fca5a5' : '#cbd5e1'}`, borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }} />
            {reasonShort && <div style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>At least 10 characters — this is the only record of where the money came from.</div>}
          </div>

          <label style={{ marginTop: 14, display: 'flex', gap: 9, alignItems: 'flex-start', cursor: busy ? 'default' : 'pointer', background: acknowledged ? '#f0fdf4' : '#fffbeb', border: `1px solid ${acknowledged ? '#bbf7d0' : '#fde68a'}`, borderRadius: 10, padding: '10px 12px' }}>
            <input type="checkbox" checked={acknowledged} onChange={(e) => { setAcknowledged(e.target.checked); disarm(); }} disabled={busy} style={{ marginTop: 2, flexShrink: 0 }} />
            <span style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.45 }}>I understand this <strong>creates balance out of nothing</strong> and cannot be undone from this screen. It is not a refund — refunds must go through the order.</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>Cancel</button>
          <button type="button" onClick={handleClick} disabled={busy || invalid}
            style={{ flex: 1.7, padding: '10px 14px', borderRadius: 10, border: 'none', background: invalid ? '#99f6e4' : (armed ? '#115e59' : '#0d9488'), color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: busy || invalid ? 'not-allowed' : 'pointer', opacity: busy ? 0.7 : 1 }}>
            {busy ? 'Processing…' : armed ? `Click again: add Rp ${amt.toLocaleString('id-ID')}` : 'Add balance'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SetPasswordModal — direct password set (SUPER only)
// ============================================================================
function SetPasswordModal({ open, user, onClose, onDone }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedPassword, setSavedPassword] = useState(null); // shown post-save for admin to copy
  const { addToast } = useToast();

  function generate() {
    // 16 chars: letters + digits + a few symbols, no ambiguous (0Ol1I)
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const digit = '23456789';
    const sym = '!@#$%&*-_';
    const all = upper + lower + digit + sym;
    let p = '';
    // ensure at least one of each
    p += upper[Math.floor(Math.random() * upper.length)];
    p += lower[Math.floor(Math.random() * lower.length)];
    p += digit[Math.floor(Math.random() * digit.length)];
    p += sym[Math.floor(Math.random() * sym.length)];
    while (p.length < 16) p += all[Math.floor(Math.random() * all.length)];
    // shuffle
    p = p.split('').sort(() => Math.random() - 0.5).join('');
    setPassword(p);
    setConfirm(p);
    setShow(true);
  }

  async function submit(e) {
    e.preventDefault();
    if (password.length < 8) return addToast('Password minimal 8 karakter', 'error');
    if (password !== confirm) return addToast('Konfirmasi password tidak cocok', 'error');
    if (!window.confirm(`Yakin set password ${user.email}? Semua session aktif user akan dicabut.`)) return;

    setBusy(true);
    try {
      const r = await api.post(`/api/admin/users/${user.id}/set-password`, { newPassword: password });
      addToast(`✓ Password diubah. ${r.sessionsRevoked || 0} session dicabut.`, 'success');
      // Show the password one more time so admin can copy + share to user via secure channel
      setSavedPassword(password);
    } catch (e) {
      addToast(e.message || 'Gagal set password', 'error');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setPassword(''); setConfirm(''); setShow(false); setSavedPassword(null);
    onClose?.();
    if (savedPassword) onDone?.();
  }

  if (!open) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)',
      display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      paddingTop: 80, zIndex: 9000, backdropFilter: 'blur(2px)', overflowY: 'auto',
    }} onClick={close}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 14, padding: 24, maxHeight: '90vh', overflowY: 'auto',
        maxWidth: 480, width: '95%', boxShadow: '0 24px 48px rgba(15,23,42,0.2)',
      }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 12 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: '#fef3c7', color: '#92400e',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Lock size={20} strokeWidth={2} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Set Password Langsung</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Untuk: <strong>{user.email}</strong>
            </p>
          </div>
        </div>

        {!savedPassword ? (
          <>
            <div style={{
              background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 10,
              padding: 10, fontSize: 12, color: '#78350f', marginBottom: 16, lineHeight: 1.5,
            }}>
              <strong>⚠ Mode Emergency.</strong> Gunakan saat email user hilang/rusak.
              Semua session aktif akan dicabut. Sampaikan password baru ke user via channel aman.
            </div>

            <form onSubmit={submit}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label" style={{ margin: 0 }}>Password Baru</label>
                  <button type="button" onClick={generate}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontSize: 12, color: 'var(--accent-primary)', fontWeight: 600,
                    }}>
                    <Dice5 size={12} /> Generate Random
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={show ? 'text' : 'password'}
                    className="form-input"
                    autoComplete="new-password"
                    minLength={8} maxLength={128}
                    style={{ fontFamily: show ? 'var(--font-mono)' : 'inherit', paddingRight: 40 }}
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button type="button" onClick={() => setShow((v) => !v)}
                    style={{
                      position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer', padding: 4,
                      color: 'var(--text-tertiary)',
                    }}>
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <p style={{ fontSize: 11, color: 'var(--text-tertiary)', margin: '4px 0 0' }}>
                  Minimal 8 karakter. Generator menghasilkan 16 char mix dengan simbol.
                </p>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Konfirmasi Password</label>
                <input
                  type={show ? 'text' : 'password'}
                  className="form-input"
                  autoComplete="new-password"
                  style={{ fontFamily: show ? 'var(--font-mono)' : 'inherit' }}
                  value={confirm} onChange={(e) => setConfirm(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={close}>Batal</button>
                <button type="submit" className="btn btn-sm" disabled={busy}
                  style={{ background: '#dc2626', color: '#fff', gap: 4 }}>
                  <Lock size={13} /> {busy ? 'Menyimpan…' : 'Set Password & Cabut Session'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <div style={{
              background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: 10,
              padding: 12, marginBottom: 16,
            }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#065f46', marginBottom: 8 }}>
                ✓ Password berhasil diubah
              </div>
              <p style={{ fontSize: 12, color: '#065f46', margin: 0, lineHeight: 1.5 }}>
                Salin password di bawah dan kirim ke user via channel aman (WhatsApp pribadi, telepon, dll).
                <strong> Password tidak akan ditampilkan lagi setelah modal ditutup.</strong>
              </p>
            </div>

            <div style={{
              padding: 14, background: '#0f172a', borderRadius: 10,
              fontFamily: 'var(--font-mono)', color: '#10b981', fontSize: 15,
              wordBreak: 'break-all', textAlign: 'center', userSelect: 'all',
              marginBottom: 16,
            }}>
              {savedPassword}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary btn-sm"
                onClick={() => {
                  navigator.clipboard.writeText(savedPassword);
                  addToast('Password disalin ke clipboard', 'success');
                }}>
                📋 Salin
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={close}>
                Tutup
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * WalletDebitModal — deduct a user's wallet balance for a manual (off-platform)
 * payout. Amount + reason; backend guards amount ≤ balance and records a PAYOUT
 * transaction. Reason reaches the user via a SYSTEM notification.
 */
function WalletDebitModal({ open, user, onClose, onDone }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [transferRef, setTransferRef] = useState(''); // proof/audit of the manual transfer
  const [confirmed, setConfirmed] = useState(false);   // attestation the transfer already happened
  const [armed, setArmed] = useState(false);           // two-stage confirm
  const [busy, setBusy] = useState(false);
  const { addToast } = useToast();
  const balance = Number(user?.walletBalance || 0);

  useEffect(() => {
    if (!open) return;
    setAmount(''); setReason(''); setTransferRef(''); setConfirmed(false); setArmed(false);
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const amt = Math.round(Number(amount) * 100) / 100;
  const invalid = !(amt > 0) || amt > balance || !reason.trim() || !transferRef.trim() || !confirmed;
  // Any edit disarms the two-stage confirm so a stale arm can't fire.
  const disarm = () => setArmed(false);

  function handleClick() {
    if (invalid || busy) return;
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    submit();
  }

  async function submit() {
    if (invalid) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/admin/users/${user.id}/wallet-debit`, { amount: amt, reason: reason.trim(), transferRef: transferRef.trim(), confirmed: true });
      addToast(`Saldo dipotong Rp ${Number(r.debited).toLocaleString('id-ID')}. Sisa: Rp ${Number(r.newBalance).toLocaleString('id-ID')}.`, 'success');
      onDone?.();
    } catch (e) { addToast(e.message || 'Gagal memotong saldo.', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <EscapeToClose onClose={() => !busy && onClose()} />
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        style={{ width: '100%', maxWidth: 430, background: '#fff', borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px -20px rgba(15,23,42,0.35), 0 6px 16px rgba(15,23,42,0.12)' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '18px 18px 0' }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, flexShrink: 0, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Wallet size={22} color="#dc2626" strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', color: '#64748b', textTransform: 'uppercase' }}>Payout Manual</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 1 }}>Deduct wallet balance</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" disabled={busy}
            style={{ border: 'none', background: '#f1f5f9', color: '#475569', cursor: busy ? 'not-allowed' : 'pointer', display: 'inline-flex', padding: 6, borderRadius: 8, flexShrink: 0 }}>✕</button>
        </div>

        <div style={{ padding: '14px 18px 0' }}>
          <p style={{ fontSize: 13, color: '#475569', lineHeight: 1.55, margin: 0 }}>
            Gunakan setelah kamu transfer manual ke bank buyer. Saldo dipotong dari wallet <strong>{user?.email}</strong> agar tidak dobel-pakai. <strong style={{ color: '#0f172a' }}>Tidak bisa dibatalkan.</strong>
          </p>
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10, padding: '9px 12px' }}>
            <span style={{ color: '#94a3b8' }}>Saldo saat ini</span>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>Rp {balance.toLocaleString('id-ID')}</span>
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>Nominal (Rp)</label>
            <input type="number" min="0" max={balance} value={amount} onChange={(e) => { setAmount(e.target.value); disarm(); }} disabled={busy}
              placeholder={`Maks ${balance.toLocaleString('id-ID')}`}
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: 14, border: '1px solid #cbd5e1', borderRadius: 10, color: '#0f172a', outline: 'none' }} />
            {amount !== '' && amt > balance && <div style={{ fontSize: 11.5, color: '#dc2626', marginTop: 4 }}>Melebihi saldo tersedia.</div>}
            <button type="button" onClick={() => { setAmount(String(balance)); disarm(); }} disabled={busy}
              style={{ marginTop: 6, fontSize: 11.5, fontWeight: 600, color: '#0d9488', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Potong semua (Rp {balance.toLocaleString('id-ID')})</button>
          </div>

          {/* Safeguard 2 — proof/reference of the manual bank transfer (audit). */}
          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>No. referensi / bukti transfer <span style={{ color: '#dc2626' }}>*</span></label>
            <input value={transferRef} onChange={(e) => { setTransferRef(e.target.value); disarm(); }} disabled={busy}
              maxLength={200} placeholder="mis. TRX BCA 20250719-… / bukti f2f"
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: 13, border: '1px solid #cbd5e1', borderRadius: 10, color: '#0f172a', outline: 'none' }} />
          </div>

          <div style={{ marginTop: 14 }}>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 6 }}>Alasan / catatan (dikirim ke buyer)</label>
            <textarea value={reason} onChange={(e) => { setReason(e.target.value); disarm(); }} disabled={busy}
              rows={2} maxLength={300} placeholder="mis. Payout refund ke rekening BCA a/n …"
              style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 56, padding: '9px 11px', fontSize: 13, lineHeight: 1.5, border: '1px solid #cbd5e1', borderRadius: 10, fontFamily: 'inherit', color: '#0f172a', outline: 'none' }} />
          </div>

          {/* Safeguard 2 — attestation the transfer already happened. */}
          <label style={{ marginTop: 14, display: 'flex', gap: 9, alignItems: 'flex-start', cursor: busy ? 'default' : 'pointer', background: confirmed ? '#f0fdf4' : '#fef2f2', border: `1px solid ${confirmed ? '#bbf7d0' : '#fecaca'}`, borderRadius: 10, padding: '10px 12px' }}>
            <input type="checkbox" checked={confirmed} onChange={(e) => { setConfirmed(e.target.checked); disarm(); }} disabled={busy} style={{ marginTop: 2, flexShrink: 0 }} />
            <span style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.45 }}>Saya sudah <strong>transfer manual</strong> ke rekening buyer sejumlah ini. Saya paham saldo dipotong permanen dan tidak bisa dibatalkan.</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, padding: '16px 18px 18px' }}>
          <button type="button" onClick={onClose} disabled={busy}
            style={{ flex: 1, padding: '10px 14px', borderRadius: 10, border: '1px solid #e2e8f0', background: '#fff', color: '#475569', fontSize: 14, fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer' }}>Batal</button>
          <button type="button" onClick={handleClick} disabled={busy || invalid}
            style={{ flex: 1.7, padding: '10px 14px', borderRadius: 10, border: 'none', background: invalid ? '#fca5a5' : (armed ? '#991b1b' : '#dc2626'), color: '#fff', fontSize: 13.5, fontWeight: 700, cursor: busy || invalid ? 'not-allowed' : 'pointer', opacity: busy ? 0.7 : 1 }}>
            {busy ? 'Processing…' : armed ? `Click again: deduct Rp ${amt.toLocaleString('id-ID')}` : 'Deduct balance'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Tab B: Finansial & Transaksi
// ============================================================================
const ORDER_STATUS_BADGE = {
  ACTIVE: { bg: '#dcfce7', fg: '#15803d' }, COMPLETED: { bg: '#dcfce7', fg: '#15803d' },
  PAID: { bg: '#dbeafe', fg: '#1d4ed8' }, PROVISIONING: { bg: '#dbeafe', fg: '#1d4ed8' }, SELLER_REVIEW: { bg: '#dbeafe', fg: '#1d4ed8' },
  PENDING_PAYMENT: { bg: '#fef3c7', fg: '#b45309' }, SUSPENDED: { bg: '#fee2e2', fg: '#b91c1c' },
  CANCELLED: { bg: '#f1f5f9', fg: '#64748b' }, EXPIRED: { bg: '#f1f5f9', fg: '#64748b' },
};

function TabFinancial({ user, financial }) {
  const [orders, setOrders] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [o, t] = await Promise.all([
          api.get(`/api/admin/users/${user.id}/orders?limit=50`),
          api.get(`/api/admin/users/${user.id}/transactions?limit=50`),
        ]);
        setOrders(o.orders || []);
        setTransactions(t.transactions || []);
      } catch { /* ignore */ }
      finally { setLoading(false); }
    })();
  }, [user.id]);

  return (
    <>
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fce7f3', color: '#be185d' }}><Wallet size={20} /></div>
          <div className={styles.statValue}>{rupiah(financial?.totalSpent)}</div>
          <div className={styles.statLabel}>Total Spent (Buyer)</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#065f46' }}><Wallet size={20} /></div>
          <div className={styles.statValue}>{rupiah(financial?.totalReceived)}</div>
          <div className={styles.statLabel}>Total Diterima (Payout)</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><Server size={20} /></div>
          <div className={styles.statValue}>{financial?.activeVps ?? 0}</div>
          <div className={styles.statLabel}>VPS Aktif</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}><Calendar size={20} /></div>
          <div className={styles.statValue}>{financial?.paidOrders ?? 0}</div>
          <div className={styles.statLabel}>Order Paid Aktif</div>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Riwayat Pembelian ({orders.length})</h3>
        {loading ? <div className="spinner" /> : orders.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada order.</p>
        ) : (
          <>
            <style>{`.ord-row:hover{border-color:#c7d2fe !important;box-shadow:0 3px 10px rgba(2,6,23,0.06);background:#fbfdff !important}`}</style>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {orders.map((o) => {
                const ip = o.vpsInstance?.ipAddress || o.hetznerServer?.ip;
                const cpu = o.specSnapshot?.cpu;
                const b = ORDER_STATUS_BADGE[o.status] || { bg: '#f1f5f9', fg: '#475569' };
                const cycle = o.billingMode === 'HOURLY' ? 'Per jam' : (o.billingCycle || o.billingMode);
                return (
                  <Link key={o.id} href={`/admin/orders/${o.id}`} className="ord-row"
                    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', border: '1px solid #eef2f7', borderRadius: 11, background: '#fff', textDecoration: 'none', color: 'inherit', transition: 'box-shadow .15s, border-color .15s, background .15s' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: 13.5, color: '#0f172a' }}>{o.orderNumber || o.id.slice(0, 8)}</span>
                        <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: b.bg, color: b.fg, letterSpacing: '0.02em' }}>{o.status.replace(/_/g, ' ')}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: '#334155', marginTop: 4, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {o.package?.name}{cpu ? <span style={{ color: '#94a3b8', fontWeight: 500 }}> · {cpu}</span> : null}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                        {ip && <span style={{ fontFamily: 'var(--font-mono)', color: '#64748b' }}>{ip}</span>}
                        <span>{new Date(o.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        <span>{cycle}</span>
                        {o.seller?.storeName && <span>{o.seller.storeName}</span>}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0f172a' }}>{rupiah(o.amount)}</div>
                      <div style={{ fontSize: 11, color: '#2563eb', fontWeight: 700, marginTop: 2 }}>Detail →</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Riwayat Transaksi ({transactions.length})</h3>
        {loading ? <div className="spinner" /> : transactions.length === 0 ? (
          <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada transaksi.</p>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Tanggal</th><th>Tipe</th><th>Amount</th><th>Fee</th><th>Gateway</th><th>Status</th></tr></thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td style={{ fontSize: 12 }}>{new Date(t.createdAt).toLocaleString('id-ID')}</td>
                    <td>{t.type}</td>
                    <td>{rupiah(t.amount)}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{rupiah(t.platformFee)}</td>
                    <td style={{ fontSize: 12 }}>{t.gateway || '—'}</td>
                    <td>
                      <span style={{
                        fontSize: 11, padding: '2px 8px', borderRadius: 999,
                        background: t.status === 'SUCCESS' ? '#d1fae5' : t.status === 'FAILED' ? '#fee2e2' : '#fef3c7',
                        color:      t.status === 'SUCCESS' ? '#065f46' : t.status === 'FAILED' ? '#991b1b' : '#92400e',
                      }}>{t.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// ============================================================================
/**
 * Canned hold reasons. {{order}} is replaced with whatever orders the admin ticked, so one click
 * produces a reason and a checklist that already name the specific orders.
 */
const HOLD_TEMPLATES = [
  { id: '', label: '— Tulis sendiri —', reason: '', reqs: [] },
  {
    id: 'dead',
    label: 'Layanan mati & seller tidak merespon',
    reason: 'Layanan pada {{order}} tidak bisa diakses buyer dan seller belum merespon.',
    reqs: [
      'Hidupkan kembali layanan pada {{order}}, atau jelaskan kendalanya.',
      'Balas tiket buyer terkait.',
      'Kalau tidak bisa dipulihkan, ajukan refund untuk sisa periode.',
    ],
  },
  {
    id: 'noreply',
    label: 'Tidak merespon tiket buyer',
    reason: 'Tiket buyer pada {{order}} tidak dibalas melewati batas SLA.',
    reqs: ['Balas tiket buyer terkait {{order}}.', 'Jelaskan penyebab keterlambatan respons.'],
  },
  {
    id: 'provfail',
    label: 'Provisioning gagal berulang',
    reason: 'Provisioning pada {{order}} gagal berulang kali.',
    reqs: ['Perbaiki penyebab kegagalan provisioning.', 'Konfirmasi layanan sudah terkirim ke buyer.'],
  },
  {
    id: 'refund',
    label: 'Permintaan refund tidak ditindaklanjuti',
    reason: 'Permintaan pembatalan/refund pada {{order}} tidak ditindaklanjuti.',
    reqs: ['Proses atau tolak permintaan refund {{order}} dengan alasan jelas.'],
  },
];

/**
 * Seller conduct HOLD.
 *
 * Blocks NEW SALES and PAYOUT only — the seller keeps login and keeps serving existing buyers. That
 * asymmetry is deliberate: a blanket suspension would stop them fixing the box their current customers
 * are sitting on, punishing exactly the buyers the hold protects. The copy below says so explicitly so
 * whoever clicks it knows what they are and are not doing.
 */
function SellerHoldCard({ user, profile, onChanged }) {
  const { addToast } = useToast();
  const [reason, setReason] = useState('');
  const [reqs, setReqs] = useState('');
  const [blockSales, setBlockSales] = useState(true);
  const [picked, setPicked] = useState([]);   // order numbers this hold is about
  const [tpl, setTpl] = useState('');
  const [busy, setBusy] = useState(false);
  const held = !!profile?.heldAt;
  const orders = profile?.orders || [];

  const toggleOrder = (n) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));

  /** Fill reason + checklist from a template, substituting the orders already ticked. */
  function applyTemplate(id) {
    setTpl(id);
    const t = HOLD_TEMPLATES.find((x) => x.id === id);
    if (!t || !t.id) { setReason(''); setReqs(''); return; }
    const label = picked.length ? picked.join(', ') : 'order terkait';
    const sub = (txt) => txt.replace(/\{\{\s*order\s*\}\}/g, label);
    setReason(sub(t.reason));
    setReqs(t.reqs.map(sub).join('\n'));
  }

  async function apply() {
    if (!held && !reason.trim()) { addToast('Alasan hold wajib diisi', 'error'); return; }
    if (!window.confirm(held
      ? 'Lepas hold? Seller bisa berjualan dan mencairkan dana lagi.'
      : 'HOLD seller ini? Penjualan baru dan pencairan dana dibekukan. Seller tetap bisa login dan melayani pelanggan lama.')) return;
    setBusy(true);
    try {
      if (held) {
        await api.post(`/api/admin/users/${user.id}/seller-hold/release`, { note: reason.trim() || undefined });
        addToast('Hold dilepas', 'success');
      } else {
        await api.post(`/api/admin/users/${user.id}/seller-hold`, {
          reason: reason.trim(),
          requirements: reqs.split('\n').map((x) => x.trim()).filter(Boolean),
          orderNumbers: picked,
          blockSales,
        });
        addToast('Seller di-HOLD', 'success');
      }
      setReason(''); setReqs(''); setPicked([]); setTpl(''); setBlockSales(true);
      onChanged?.();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  async function toggleSales(next) {
    setBusy(true);
    try {
      await api.post(`/api/admin/users/${user.id}/seller-hold/scope`, { blockSales: next });
      addToast(next ? 'Penjualan dibekukan kembali' : 'Penjualan dibuka kembali', 'success');
      onChanged?.();
    } catch (e) { addToast(e.message || 'Gagal', 'error'); }
    finally { setBusy(false); }
  }

  const salesBlocked = profile.holdBlocksSales !== false;

  return (
    <div className={styles.card} style={{ marginBottom: 16, borderLeft: `3px solid ${held ? '#dc2626' : '#e2e8f0'}` }}>
      <h3 className={styles.cardTitle} style={{ marginBottom: 8 }}>
        Status Seller {held && <span style={{ marginLeft: 8, fontSize: 12, fontWeight: 700, color: '#dc2626' }}>● SEDANG DI-HOLD</span>}
      </h3>
      <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.55, marginTop: 0 }}>
        Hold selalu membekukan <strong>pencairan dana</strong>. Memblokir <strong>penjualan baru</strong> opsional —
        dua pertanyaan yang berbeda: “seller ini aman jualan?” bisa dijawab cepat, “buyer dapat uang kembali?”
        butuh dua pihak dan bisa lama. Seller <strong>selalu tetap bisa login dan mengelola server pelanggan
        yang sudah aktif</strong>, supaya buyer yang sudah bayar tidak ikut jadi korban.
      </p>

      {held && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 12px', marginBottom: 12,
          borderRadius: 8, background: salesBlocked ? '#fef2f2' : '#fffbeb',
          border: `1px solid ${salesBlocked ? '#fecaca' : '#fde68a'}` }}>
          <span style={{ fontSize: 12.5, color: salesBlocked ? '#991b1b' : '#92400e' }}>
            Sekarang dibekukan: <strong>{salesBlocked ? 'penjualan baru + pencairan dana' : 'pencairan dana saja'}</strong>
            {!salesBlocked && ' — toko tetap tampil dan bisa dipesan.'}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
            onClick={() => toggleSales(!salesBlocked)} style={{ marginLeft: 'auto' }}>
            {salesBlocked ? 'Buka penjualan' : 'Blokir penjualan lagi'}
          </button>
        </div>
      )}

      {held && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 12, fontSize: 12.5, color: '#991b1b', marginBottom: 12 }}>
          <div><strong>Alasan:</strong> {profile.holdReason || '—'}</div>
          <div style={{ marginTop: 4 }}><strong>Sejak:</strong> {new Date(profile.heldAt).toLocaleString('id-ID')}</div>
          {(profile.holdOrderNumbers || []).length > 0 && (
            <div style={{ marginTop: 4 }}><strong>Order terkait:</strong> {profile.holdOrderNumbers.join(', ')}</div>
          )}
          {(profile.holdRequirements || []).length > 0 && (
            <div style={{ marginTop: 6 }}>
              <strong>Harus diselesaikan:</strong>
              <ol style={{ margin: '4px 0 0 18px', padding: 0 }}>
                {profile.holdRequirements.map((r, i) => <li key={i}>{r}</li>)}
              </ol>
            </div>
          )}
        </div>
      )}

      {!held && orders.length > 0 && (
        <>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
            Order terkait ({picked.length} dipilih)
          </label>
          <div style={{ maxHeight: 150, overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: 8, padding: 8, marginBottom: 10 }}>
            {orders.map((o) => (
              <label key={o.orderNumber} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px', fontSize: 12.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={picked.includes(o.orderNumber)} onChange={() => toggleOrder(o.orderNumber)} disabled={busy} />
                <span style={{ fontWeight: 600 }}>{o.orderNumber}</span>
                <span style={{ color: '#64748b' }}>{o.status}</span>
                <span style={{ color: '#94a3b8', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {o.buyer?.email} · {o.package?.name}
                </span>
              </label>
            ))}
          </div>

          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
            Template pesan
          </label>
          <select className="form-input" value={tpl} onChange={(e) => applyTemplate(e.target.value)} disabled={busy}
            style={{ width: '100%', marginBottom: 4 }}>
            {HOLD_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <p style={{ fontSize: 11.5, color: '#94a3b8', margin: '0 0 10px' }}>
            Pilih order dulu, baru template — nomor order otomatis masuk ke teksnya. Semua masih bisa diedit.
          </p>
        </>
      )}

      {held && (
        <div style={{ marginBottom: 14 }}>
          <HoldCasePanel source={{ kind: 'seller', sellerId: profile.id }} compact onChanged={onChanged} />
        </div>
      )}

      {!held && (
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, color: '#334155', marginBottom: 10 }}>
          <input type="checkbox" checked={blockSales} onChange={(e) => setBlockSales(e.target.checked)} style={{ marginTop: 2 }} />
          <span>
            Blokir juga <strong>penjualan baru</strong>.
            <span style={{ color: '#64748b' }}> Matikan kalau masalahnya sudah pulih dan kamu hanya perlu menahan dananya —
            menutup toko yang jalan sambil menunggu pihak lain menjawab itu tidak proporsional.</span>
          </span>
        </label>
      )}

      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
        {held ? 'Catatan pelepasan (opsional)' : 'Alasan hold (wajib)'}
      </label>
      <input className="form-input" value={reason} onChange={(e) => setReason(e.target.value)} disabled={busy}
        placeholder={held ? 'mis. klarifikasi sudah tuntas' : 'mis. layanan mati & tidak merespon tiket'} style={{ width: '100%', marginBottom: 10 }} />

      {!held && (
        <>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#475569', marginBottom: 4 }}>
            Yang harus diklarifikasi (satu per baris)
          </label>
          <textarea className="form-input" value={reqs} onChange={(e) => setReqs(e.target.value)} disabled={busy} rows={3}
            placeholder={'Hidupkan kembali VPS order KPT-0409\nJelaskan kenapa tiket tidak dibalas'} style={{ width: '100%', marginBottom: 10 }} />
        </>
      )}

      <button type="button" onClick={apply} disabled={busy}
        className={held ? 'btn btn-sm btn-secondary' : 'btn btn-sm'}
        style={held ? undefined : { background: '#dc2626', color: '#fff', border: 'none' }}>
        {busy ? 'Memproses…' : held ? 'Lepas hold' : 'HOLD seller ini'}
      </button>
    </div>
  );
}

// Tab C: Manajemen Seller (only for SELLER role)
// ============================================================================
function TabSeller({ user }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  // Extracted so the hold card can refresh the profile after holding/releasing.
  const load = useCallback(() => api.get(`/api/admin/users/${user.id}/seller`)
    .then((data) => setProfile(data.profile))
    .catch((e) => addToast(e.message || 'Gagal memuat seller', 'error'))
    .finally(() => setLoading(false)), [user.id, addToast]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <PageSkeleton />;
  if (!profile) return <div className={styles.card}>Seller profile tidak ditemukan.</div>;

  return (
    <>
      <div className={`${styles.statsGrid} ${styles.statsGridCompact}`} style={{ marginBottom: 16 }}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#d1fae5', color: '#065f46' }}><Wallet size={20} /></div>
          <div className={styles.statValue}>{rupiah(profile.balance)}</div>
          <div className={styles.statLabel}>Saldo</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#92400e' }}><Store size={20} /></div>
          <div className={styles.statValue}>{profile.totalSales}</div>
          <div className={styles.statLabel}>Total Sales</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dbeafe', color: '#1d4ed8' }}><Server size={20} /></div>
          <div className={styles.statValue}>{profile._count?.nodes ?? 0}</div>
          <div className={styles.statLabel}>Nodes</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fce7f3', color: '#be185d' }}><Store size={20} /></div>
          <div className={styles.statValue}>{profile._count?.packages ?? 0}</div>
          <div className={styles.statLabel}>Packages</div>
        </div>
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Profil Toko</h3>
        <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <tbody>
            <tr><td style={{ fontWeight: 600, width: 180 }}>Nama Toko</td><td>{profile.storeName}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Deskripsi</td><td>{profile.description || '—'}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Rating</td><td>{Number(profile.rating).toFixed(2)} / 5.00</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Payout Method</td><td>{profile.payoutMethod || '—'}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Payout Account</td><td>{profile.payoutAccount || '—'}</td></tr>
          </tbody>
        </table>
        </div>
      </div>

      <SellerHoldCard user={user} profile={profile} onChanged={load} />

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Nodes ({profile.nodes?.length || 0})</h3>
        {profile.nodes?.length === 0 ? <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada node.</p> : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Nama</th><th>Type</th><th>Hostname</th><th>Lokasi</th><th>Status</th></tr></thead>
              <tbody>
                {profile.nodes.map((n) => (
                  <tr key={n.id}>
                    <td style={{ fontWeight: 600 }}>{n.name}</td>
                    <td>{n.type}</td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{n.hostname}</td>
                    <td>{n.location || '—'}</td>
                    <td>{n.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Packages ({profile.packages?.length || 0})</h3>
        {profile.packages?.length === 0 ? <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada package.</p> : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Nama</th><th>Spec</th><th>Lokasi</th><th>Harga/bln</th><th>Stock</th><th>Aktif</th></tr></thead>
              <tbody>
                {profile.packages.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{p.name}</td>
                    <td style={{ fontSize: 12 }}>{
                      p.fulfillmentType === 'BAREMETAL'
                        ? (p.bareMetalSpec ? ([p.bareMetalSpec.cpu, p.bareMetalSpec.ramGb ? `${p.bareMetalSpec.ramGb} GB` : null, p.bareMetalSpec.disks].filter(Boolean).join(' · ') || '—') : '—')
                        : `${p.vcpu}vCPU · ${p.ramMb}MB · ${p.diskGb}GB`
                    }</td>
                    <td>{p.location}</td>
                    <td>{rupiah(p.priceMonthly)}</td>
                    <td>{p.stock}</td>
                    <td>{p.isActive ? '✓' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>Payout Terbaru ({profile.payoutRequests?.length || 0})</h3>
        {profile.payoutRequests?.length === 0 ? <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Belum ada payout.</p> : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead><tr><th>Tanggal</th><th>Jumlah</th><th>Metode</th><th>Akun</th><th>Status</th></tr></thead>
              <tbody>
                {profile.payoutRequests.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontSize: 12 }}>{new Date(p.requestedAt).toLocaleDateString('id-ID')}</td>
                    <td>{rupiah(p.amount)}</td>
                    <td>{p.method}</td>
                    <td style={{ fontSize: 12 }}>{p.accountInfo}</td>
                    <td>{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// ============================================================================
// Tab E: Bukti iPaymu — evidence bundle for payment-gateway dispute reviews.
//   Collects everything iPaymu (or any PG) usually asks for in one screen:
//   buyer profile, order trail with payment refs, transaction history, and
//   recent buyer↔seller conversations. Includes a "Copy as text" so admin can
//   paste straight into an email/ticket reply.
// ============================================================================

function TabEvidence({ user }) {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get(`/api/admin/users/${user.id}/evidence`)
      .then((d) => { if (active) setData(d); })
      .catch((e) => addToast(e.message || 'Gagal load evidence', 'error'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, addToast]);

  if (loading) return <div className={styles.card} style={{ padding: 24, textAlign: 'center' }}><div className="spinner" /></div>;
  if (!data) return null;
  const { user: u, orders, transactions, conversations } = data;

  const fmtIdr = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const fmtDT = (s) => s ? new Date(s).toLocaleString('id-ID') : '—';
  const addressLine = [u.city, u.province, u.zipCode, u.country].filter(Boolean).join(', ') || '—';

  async function copyAll() {
    const lines = [];
    lines.push(`BUKTI TRANSAKSI — ${u.name} (${u.email})`);
    lines.push(`Dihasilkan: ${new Date().toLocaleString('id-ID')}\n`);
    lines.push('=== DATA PEMBELI ===');
    lines.push(`Nama        : ${u.name}`);
    lines.push(`Email       : ${u.email}`);
    lines.push(`No. HP      : ${u.phone || '—'}`);
    lines.push(`Alamat      : ${addressLine}`);
    lines.push(`Terdaftar   : ${fmtDT(u.createdAt)}`);
    lines.push(`Verified    : ${u.isVerified ? 'Ya' : 'Tidak'}`);
    lines.push('');
    lines.push(`=== RIWAYAT ORDER (${orders.length}) ===`);
    for (const o of orders) {
      lines.push(`[${o.orderNumber}] ${fmtDT(o.createdAt)} · ${o.status} · ${fmtIdr(o.amount)} · ${o.paymentMethod || '—'}${o.paymentRef ? ' · ref=' + o.paymentRef : ''}`);
      lines.push(`  Produk: ${o.package?.name || '—'} (seller: ${o.seller?.storeName || '—'})`);
      if (o.paidAt) lines.push(`  Dibayar: ${fmtDT(o.paidAt)}`);
    }
    lines.push('');
    lines.push(`=== RIWAYAT TRANSAKSI (${transactions.length}) ===`);
    for (const t of transactions) {
      lines.push(`${fmtDT(t.createdAt)} · ${t.type} · ${fmtIdr(t.amount)} · ${t.status}${t.gateway ? ' · ' + t.gateway : ''}${t.gatewayRef ? ' · ref=' + t.gatewayRef : ''}`);
    }
    lines.push('');
    lines.push(`=== KOMUNIKASI BUYER↔SELLER (${conversations.length} percakapan) ===`);
    for (const c of conversations) {
      lines.push(`-- Dengan: ${c.seller?.storeName || 'Seller'}${c.package?.name ? ' · produk: ' + c.package.name : ''} --`);
      for (const m of c.messages) lines.push(`  [${fmtDT(m.createdAt)}] ${m.senderRole}: ${m.body || '(lampiran)'}`);
      lines.push('');
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      addToast('Bukti disalin — siap di-paste ke email/ticket', 'success');
    } catch { addToast('Gagal menyalin', 'error'); }
  }

  return (
    <>
      {/* Print-only CSS: when the user hits "Download PDF" we call window.print();
          this rule hides every chrome element except the #evidenceBundle wrapper
          so the print preview (and Save-as-PDF output) shows just the bundle. */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #evidenceBundle, #evidenceBundle * { visibility: visible !important; }
          #evidenceBundle { position: absolute; left: 0; top: 0; width: 100%; padding: 16px; }
          #evidenceBundle .ev-no-print { display: none !important; }
          #evidenceBundle .card, #evidenceBundle [class*="card"] { box-shadow: none !important; border: 1px solid #cbd5e1 !important; }
          @page { size: A4; margin: 12mm 10mm; }
        }
        #evidenceBundle .ev-print-header { display: none; }
        @media print {
          #evidenceBundle .ev-print-header { display: block !important; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px solid #0d9488; }
          #evidenceBundle .ev-print-header h1 { font-size: 18pt; margin: 0; color: #0f172a; }
          #evidenceBundle .ev-print-header .ev-print-meta { font-size: 9pt; color: #475569; margin-top: 4px; }
        }
      `}</style>

      <div id="evidenceBundle">
        {/* Print-only header (visible only when printing). */}
        <div className="ev-print-header">
          <h1>Bukti Transaksi — {u.name}</h1>
          <div className="ev-print-meta">{u.email}{u.phone ? ` · ${u.phone}` : ''} · Dihasilkan {new Date().toLocaleString('id-ID')}</div>
        </div>

        <div className={styles.card + ' ev-no-print'} style={{ background: '#fff7ed', border: '1px solid #fed7aa', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h3 className={styles.cardTitle} style={{ margin: 0, color: '#9a3412' }}>
                <FileCheck size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                Paket bukti transaksi user
              </h3>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#9a3412' }}>
                Berisi data pembeli, riwayat order + ref pembayaran, mutasi transaksi, dan percakapan buyer↔seller — siap dipakai untuk menjawab pertanyaan dispute payment gateway, KYC, atau investigasi internal. Salin sebagai teks atau download sebagai PDF.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={copyAll} className="btn btn-secondary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Copy size={14} /> Salin semua
              </button>
              <button onClick={() => window.print()} className="btn btn-primary btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} title="Buka dialog print — pilih 'Save as PDF' untuk simpan sebagai PDF">
                <Printer size={14} /> Download PDF
              </button>
            </div>
          </div>
        </div>

      {/* Data Pembeli */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          <UserIcon size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Data Pembeli
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, fontSize: 13 }}>
          <EvField icon={UserIcon} label="Nama lengkap" value={u.name} />
          <EvField icon={Mail} label="Email" value={u.email} />
          <EvField icon={Phone} label="No. HP" value={u.phone || '—'} muted={!u.phone} />
          <EvField icon={Home} label="Alamat" value={addressLine} muted={addressLine === '—'} />
          <EvField icon={Calendar} label="Tanggal daftar" value={fmtDT(u.createdAt)} />
          <EvField icon={ShieldCheck} label="Status verifikasi" value={u.isVerified ? 'Verified' : 'Belum verified'} muted={!u.isVerified} />
        </div>
      </div>

      {/* Orders */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          <Receipt size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Riwayat Order ({orders.length})
        </h3>
        {orders.length === 0 ? <div style={{ color: '#94a3b8', fontSize: 13 }}>Belum ada order.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead><tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                {['Order', 'Tanggal', 'Status', 'Produk', 'Seller', 'Amount', 'Method', 'Payment Ref'].map((h) => <th key={h} style={{ padding: '8px 6px', fontWeight: 600 }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{o.orderNumber}</td>
                    <td style={{ padding: '8px 6px', color: '#64748b' }}>{fmtDT(o.createdAt)}</td>
                    <td style={{ padding: '8px 6px' }}><span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: o.status === 'ACTIVE' ? '#dcfce7' : o.status === 'CANCELLED' ? '#fee2e2' : '#f1f5f9', color: o.status === 'ACTIVE' ? '#166534' : o.status === 'CANCELLED' ? '#991b1b' : '#475569' }}>{o.status}</span></td>
                    <td style={{ padding: '8px 6px' }}>{o.package?.name || '—'}</td>
                    <td style={{ padding: '8px 6px', color: '#64748b' }}>{o.seller?.storeName || '—'}</td>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{fmtIdr(o.amount)}</td>
                    <td style={{ padding: '8px 6px', color: '#64748b' }}>{o.paymentMethod || '—'}</td>
                    <td style={{ padding: '8px 6px', fontFamily: 'monospace', fontSize: 11, color: '#475569' }}>{o.paymentRef || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Transactions */}
      <div className={styles.card} style={{ marginBottom: 16 }}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          <Wallet size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Riwayat Transaksi ({transactions.length})
        </h3>
        {transactions.length === 0 ? <div style={{ color: '#94a3b8', fontSize: 13 }}>Belum ada transaksi.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
              <thead><tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '1px solid #e2e8f0' }}>
                {['Tanggal', 'Tipe', 'Amount', 'Status', 'Gateway', 'Ref'].map((h) => <th key={h} style={{ padding: '8px 6px', fontWeight: 600 }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 6px', color: '#64748b' }}>{fmtDT(t.createdAt)}</td>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{t.type}</td>
                    <td style={{ padding: '8px 6px', fontWeight: 600 }}>{fmtIdr(t.amount)}</td>
                    <td style={{ padding: '8px 6px', color: t.status === 'SUCCESS' ? '#166534' : '#991b1b' }}>{t.status}</td>
                    <td style={{ padding: '8px 6px', color: '#64748b' }}>{t.gateway || '—'}</td>
                    <td style={{ padding: '8px 6px', fontFamily: 'monospace', fontSize: 11, color: '#475569' }}>{t.gatewayRef || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Conversations */}
      <div className={styles.card}>
        <h3 className={styles.cardTitle} style={{ marginBottom: 12 }}>
          <MessageSquare size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} /> Komunikasi buyer ↔ seller ({conversations.length})
        </h3>
        {conversations.length === 0 ? <div style={{ color: '#94a3b8', fontSize: 13 }}>Belum ada percakapan.</div> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {conversations.map((c) => (
              <div key={c.id} style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 12, background: '#f8fafc' }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: '#475569', marginBottom: 8 }}>
                  Dengan <strong>{c.seller?.storeName || 'Seller'}</strong>
                  {c.package?.name && <span style={{ marginLeft: 6, color: '#94a3b8' }}>· produk: {c.package.name}</span>}
                  <span style={{ marginLeft: 8, fontSize: 11, color: '#94a3b8' }}>· terakhir: {fmtDT(c.lastMessageAt)}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {c.messages.length === 0 && <div style={{ fontSize: 12, color: '#94a3b8' }}>Tidak ada pesan dalam window.</div>}
                  {c.messages.map((m) => (
                    <div key={m.id} style={{ fontSize: 12.5, padding: '6px 10px', background: '#fff', borderRadius: 6, borderLeft: `3px solid ${m.senderRole === 'BUYER' ? '#0d9488' : '#7c3aed'}` }}>
                      <div style={{ fontSize: 10.5, color: '#94a3b8', marginBottom: 2 }}>
                        <strong style={{ color: m.senderRole === 'BUYER' ? '#0f766e' : '#5b21b6' }}>{m.senderRole}</strong> · {fmtDT(m.createdAt)}
                      </div>
                      <div style={{ color: '#0f172a', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body || <em style={{ color: '#94a3b8' }}>(lampiran)</em>}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>{/* /#evidenceBundle */}
    </>
  );
}

function EvField({ icon: Icon, label, value, muted }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 3, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3 }}>
        <Icon size={11} /> {label}
      </div>
      <div style={{ fontSize: 13.5, color: muted ? '#94a3b8' : '#0f172a', fontWeight: muted ? 400 : 600, wordBreak: 'break-word' }}>{value}</div>
    </div>
  );
}

// ============================================================================
// Tab D: Activity Log
// ============================================================================
function TabActivityLog({ user }) {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page, limit: 50 });
      if (category) qs.set('category', category);
      const data = await api.get(`/api/admin/users/${user.id}/activity-log?${qs.toString()}`);
      setLogs(data.logs || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [user.id, page, category]);

  useEffect(() => { load(); }, [load]);

  const categoryColor = {
    auth: '#0ea5e9', security: '#dc2626', kyc: '#f59e0b',
    transaction: '#10b981', admin: '#8b5cf6', other: '#94a3b8',
  };

  return (
    <>
      <div className={styles.card} style={{ padding: '0.85rem 1.25rem', marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className={styles.filterSelect} value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">Semua Kategori</option>
            <option value="auth">Auth</option>
            <option value="security">Security</option>
            <option value="kyc">KYC</option>
            <option value="transaction">Transaction</option>
            <option value="admin">Admin Action</option>
            <option value="other">Other</option>
          </select>
          <span style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--text-tertiary)' }}>
            {pagination.total} aktivitas
          </span>
        </div>
      </div>

      <div className={styles.card} style={{ padding: 0 }}>
        {loading ? <PageSkeleton />
          : logs.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}><Activity size={48} strokeWidth={1.5} color="#94a3b8" /></div>
              <div className={styles.emptyTitle}>Belum ada aktivitas</div>
            </div>
          ) : (
            <div style={{ padding: '1.25rem' }}>
              {logs.map((l) => (
                <div key={l.id} style={{
                  display: 'flex', gap: 12, padding: '12px 0',
                  borderBottom: '1px solid var(--border-color)',
                }}>
                  <div style={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: categoryColor[l.category] || '#94a3b8',
                    marginTop: 7, flexShrink: 0,
                  }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <code style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{l.action}</code>
                      <span style={{
                        fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                        padding: '1px 6px', borderRadius: 4,
                        background: `${categoryColor[l.category] || '#94a3b8'}22`,
                        color: categoryColor[l.category] || '#94a3b8',
                      }}>{l.category}</span>
                      {l.actor && (
                        <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          oleh admin <strong>{l.actor.name}</strong>
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 3 }}>
                      {new Date(l.createdAt).toLocaleString('id-ID')}
                      {l.ipAddress && <> · IP {l.ipAddress}</>}
                      {l.userAgent && <> · {l.userAgent.slice(0, 60)}</>}
                    </div>
                    {l.metadata && Object.keys(l.metadata).length > 0 && (
                      <details style={{ marginTop: 4 }}>
                        <summary style={{ fontSize: 11, cursor: 'pointer', color: 'var(--text-tertiary)' }}>metadata</summary>
                        <pre style={{
                          fontSize: 11, background: 'var(--bg-secondary)', padding: 8,
                          borderRadius: 6, marginTop: 4, overflow: 'auto',
                        }}>{JSON.stringify(l.metadata, null, 2)}</pre>
                      </details>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

        {pagination.totalPages > 1 && (
          <div className={styles.pagination} style={{ padding: '1rem' }}>
            <button className={styles.pageBtn} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
            <span style={{ fontSize: 13, padding: '0 12px', color: 'var(--text-secondary)' }}>
              Halaman {pagination.page} dari {pagination.totalPages}
            </span>
            <button className={styles.pageBtn} disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
          </div>
        )}
      </div>
    </>
  );
}

// ============================================================================
// Main page
// ============================================================================
export default function AdminUserDetailPage({ params }) {
  const { id } = use(params);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState('security');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [working, setWorking] = useState(false);
  const { addToast } = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get(`/api/admin/users/${id}`);
      setData(d);
    } catch (e) {
      addToast(e.message || 'Gagal memuat user', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => { load(); }, [load]);

  // Deep-link support: open a specific tab when linked with ?tab=… (e.g. the
  // order-detail page's "Lihat profil buyer" → ?tab=financial = daftar pembelian).
  // Read from window (not useSearchParams) to avoid a Suspense boundary; runs
  // while the skeleton is up, so there's no visible tab flash.
  useEffect(() => {
    try {
      const t = new URLSearchParams(window.location.search).get('tab');
      if (t && ['security', 'financial', 'seller', 'activity', 'evidence'].includes(t)) setActive(t);
    } catch { /* ignore */ }
  }, []);

  async function handleDelete() {
    setWorking(true);
    try {
      await api.delete(`/api/admin/users/${id}`);
      addToast('User dihapus permanen', 'success');
      setDeleteConfirm(false);
      // Redirect back to list
      window.location.href = '/admin/users';
    } catch (e) { addToast(e.message || 'Gagal menghapus', 'error'); setWorking(false); }
  }

  if (loading) return <PageSkeleton />;
  if (!data) return (
    <div className={styles.card}>
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>❌</div>
        <div className={styles.emptyTitle}>User tidak ditemukan</div>
        <Link href="/admin/users" className="btn btn-primary btn-sm">← Kembali</Link>
      </div>
    </div>
  );

  const { user, financial } = data;
  const isSeller = user.role === 'SELLER';

  const tabs = [
    { id: 'security',  Icon: Shield,    label: 'Profil & Keamanan' },
    { id: 'financial', Icon: Wallet,    label: 'Finansial & Transaksi' },
    ...(isSeller ? [{ id: 'seller', Icon: Store, label: 'Manajemen Seller' }] : []),
    { id: 'activity',  Icon: Activity,  label: 'Activity Log' },
    { id: 'evidence',  Icon: FileCheck, label: 'Bukti Transaksi' },
  ];

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Link href="/admin/users" style={{ display: 'inline-flex', gap: 4, alignItems: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
          <ArrowLeft size={14} /> Semua Users
        </Link>
      </div>

      <UserHeader user={user} financial={financial} />

      <div style={{ marginTop: 24 }}>
        <TabsNav tabs={tabs} active={active} onChange={setActive} />

        {active === 'security'  && <TabSecurity  user={user} onChanged={load} />}
        {active === 'financial' && <TabFinancial user={user} financial={financial} />}
        {active === 'seller'    && isSeller && <TabSeller user={user} />}
        {active === 'activity'  && <TabActivityLog user={user} />}
        {active === 'evidence'  && <TabEvidence user={user} />}
      </div>

      {/* Danger zone */}
      <div className={styles.card} style={{ marginTop: 24, border: '1px solid #fecaca', background: '#fef2f2' }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} /> Danger Zone
        </h3>
        <p style={{ fontSize: 13, color: '#7f1d1d', margin: '8px 0 14px' }}>
          Aksi ini permanen dan tidak bisa dibatalkan. Pertimbangkan ban sebagai alternatif yang reversible.
        </p>
        <button
          className="btn btn-sm"
          onClick={() => setDeleteConfirm(true)}
          style={{ background: '#dc2626', color: '#fff', gap: 6 }}
        >
          <Trash2 size={14} /> Hapus User Permanen
        </button>
      </div>

      <ConfirmModal
        open={deleteConfirm}
        title="Hapus user permanen?"
        message={`${user.name} (${user.email}) akan dihapus selamanya beserta seluruh data terkait: orders, transaksi, sessions, activity log. Tindakan ini TIDAK BISA dibatalkan.`}
        danger
        confirmLabel="Ya, Hapus Permanen"
        loading={working}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(false)}
      />
    </>
  );
}
