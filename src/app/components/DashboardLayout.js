'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useToast } from './Toast';
import { getPortalPref, setPortalPref } from '../lib/portalPref';
import { api } from '../lib/api';
import {
  LayoutDashboard, Store, Server, Package, Boxes, ShoppingCart, Wallet, WalletCards,
  Users, ShieldCheck, Ticket, Settings, UserCircle, LifeBuoy, LogOut,
  Menu, X, ChevronDown, ChevronRight, Plus, PanelLeftClose, PanelLeftOpen, Activity, HardDriveDownload, HardDrive, Zap, Shield, Network, Disc, BookOpen,
  Scale, RefreshCcw, Star, FileText, Gift, Code2, ShieldAlert, MessageSquare, Globe, Heart, Clock, Mail, Crown, MonitorDown, BarChart3, Layout, Megaphone, Cloud, TrendingUp, ListOrdered,
  Handshake, ArrowRight, Search, Sparkles, Share2, Landmark,
} from 'lucide-react';
import { useMessages } from 'next-intl';
import { useAuth } from './AuthProvider';
import LogoutDialog from './LogoutDialog';
import { useBranding } from './BrandingContext';
import BrandLogo from './BrandLogo';
import TwoFactorBanner from './TwoFactorBanner';
import ProfileCompletionBanner from './ProfileCompletionBanner';
import EmailVerificationBanner from './EmailVerificationBanner';
import PushNotificationBanner from './PushNotificationBanner';
import AnnouncementBanner from './AnnouncementBanner';
import NotificationBell from './NotificationBell';
import ChatBell from './ChatBell';
import HeaderCart from './HeaderCart';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import ContextSwitch from './ContextSwitch';
import styles from './DashboardLayout.module.css';
import { useMobileLayer } from '../lib/mobileLayers';

/**
 * Menu structure grouped by category.
 * Each item uses a Lucide stroke icon (consistent line style).
 */
const MENU_GROUPS = {
  BUYER: [
    {
      label: 'Utama', labelKey: 'groupMain',
      items: [
        { href: '/buyer/become-seller', Icon: Handshake, label: 'Jadi Seller', labelKey: 'becomeSeller', subtitleKey: 'becomeSellerSub', highlight: true },
        { href: '/buyer',         Icon: LayoutDashboard, label: 'Dashboard', labelKey: 'dashboard' },
        { href: '/marketplace',   Icon: Store,           label: 'Marketplace', labelKey: 'marketplace' },
        { href: '/marketplace/proxy', Icon: Globe,       label: 'Proxy', labelKey: 'proxy' },
        { href: '/marketplace/bare-metal', Icon: Server, label: 'Bare Metal', labelKey: 'bareMetal' },
        { href: '/marketplace/dedicated', Icon: HardDrive, label: 'Dedicated Server', labelKey: 'dedicatedServer' },
      ],
    },
    {
      label: 'Layanan', labelKey: 'groupServices',
      items: [
        { href: '/buyer/vps',     Icon: Server,          label: 'VPS Saya', labelKey: 'myVps' },
        { href: '/winstaller',    Icon: MonitorDown,     label: 'Winstaller', labelKey: 'winstaller' },
        { href: '/buyer/bare-metal', Icon: Server,       label: 'Bare Metal Saya', labelKey: 'myBareMetal' },
        { href: '/buyer/baremetal', Icon: HardDrive,     label: 'My Dedicated Servers', labelKey: 'myDedicated' },
        { href: '/buyer/cloud',   Icon: Cloud,           label: 'Cloud VPS Saya', labelKey: 'myCloudVps' },
        { href: '/buyer/orders',  Icon: Package,         label: 'Pesanan', labelKey: 'orders' },
        { href: '/buyer/wallet',  Icon: Wallet,          label: 'Saldo & Wallet', labelKey: 'wallet' },
        { href: '/buyer/invoices', Icon: FileText,       label: 'Invoices', labelKey: 'invoices' },
        { href: '/buyer/wishlist', Icon: Heart,          label: 'Wishlist', labelKey: 'wishlist' },
        { href: '/marketplace/recently-viewed', Icon: Clock, label: 'Baru Dilihat', labelKey: 'recentlyViewed' },
        { href: '/buyer/messages', Icon: MessageSquare,  label: 'Pesan', labelKey: 'messages' },
        { href: '/buyer/subscriptions', Icon: RefreshCcw, label: 'Langganan', labelKey: 'subscriptions' },
        { href: '/buyer/referrals', Icon: Gift,           label: 'Referral', labelKey: 'referrals' },
        { href: '/buyer/affiliate', Icon: Share2,         label: 'Afiliasi', labelKey: 'affiliate' },
        { href: '/buyer/disputes', Icon: Scale,          label: 'Sengketa', labelKey: 'disputes' },
      ],
    },
    {
      label: 'Akun', labelKey: 'groupAccount',
      items: [
        { href: '/buyer/nodekpt-plus', Icon: Crown, label: 'NodeKPT+', featureFlag: 'nodekptPlus' },
        { href: '/docs/buyer',    Icon: BookOpen,        label: 'Panduan', labelKey: 'guide' },
        { href: '/buyer/support', Icon: LifeBuoy,        label: 'Support', labelKey: 'support' },
        { href: '/contact',       Icon: Mail,            label: 'Contact', labelKey: 'contact' },
        { href: '/buyer/profile', Icon: UserCircle,      label: 'Profil', labelKey: 'profile' },
      ],
    },
  ],
  SELLER: [
    {
      label: 'Utama', labelKey: 'groupMain',
      items: [
        { href: '/seller',          Icon: LayoutDashboard, label: 'Dashboard', labelKey: 'dashboard' },
        { href: '/seller/analytics', Icon: BarChart3,      label: 'Analytics', labelKey: 'analytics' },
        // Seller-scoped mirror of the buyer marketplace: same catalog, but rendered
        // INSIDE Seller Centre (path stays /seller/* → portal stays SELLER, layout
        // never remounts → smooth same-tab nav, no mode flip). Product/checkout links
        // inside still go to /marketplace/* (buyer) — so browsing is Seller, buying is
        // Buyer, exactly as the owner wants. See src/app/seller/marketplace/*.
        { href: '/seller/marketplace',     Icon: Store,           label: 'Marketplace', labelKey: 'marketplace' },
        { href: '/seller/marketplace/proxy', Icon: Globe,         label: 'Proxy', labelKey: 'proxy' },
        { href: '/seller/marketplace/bare-metal', Icon: Server,   label: 'Bare Metal', labelKey: 'bareMetal' },
      ],
    },
    {
      label: 'Toko', labelKey: 'groupStore',
      items: [
        { href: '/seller/nodes',    Icon: Server,          label: 'Kelola Node', labelKey: 'manageNodes' },
        { href: '/seller/nodes/install', Icon: HardDriveDownload, label: 'Install Hypervisor', labelKey: 'installHypervisor' },
        { href: '/winstaller',      Icon: MonitorDown,     label: 'Winstaller', labelKey: 'winstaller' },
        { href: '/seller/nat-routers', Icon: Network, label: 'NAT Routers', labelKey: 'natRouters' },
        { href: '/seller/packages', Icon: Boxes,           label: 'Kelola Paket', labelKey: 'managePackages' },
        { href: '/seller/orders',   Icon: ShoppingCart,    label: 'Pesanan Masuk', labelKey: 'incomingOrders' },
        { href: '/seller/promotions', Icon: Megaphone,     label: 'Pusat Promosi', labelKey: 'promotionCenter' },
        { href: '/seller/customer-vps', Icon: Users,        label: 'VPS Pelanggan', labelKey: 'customerVps' },
        // "My Bare Metal", not "Bare Metal": the seller sidebar already has a "Bare Metal" entry
        // pointing at /marketplace/bare-metal (the Hetzner/Kimsufi reseller feed). Two identical
        // labels going to different places is the kind of thing you only notice after clicking both.
        { href: '/seller/baremetal', Icon: Server,          label: 'My Bare Metal', labelKey: 'myBareMetalInventory' },
        { href: '/seller/invoices', Icon: FileText,        label: 'Invoices', labelKey: 'invoices' },
        { href: '/seller/messages', Icon: MessageSquare,   label: 'Pesan', labelKey: 'messages' },
        { href: '/seller/reviews',  Icon: Star,            label: 'Ulasan Toko', labelKey: 'storeReviews' },
        { href: '/seller/disputes', Icon: Scale,           label: 'Sengketa', labelKey: 'disputes' },
        { href: '/seller/earnings', Icon: TrendingUp, label: 'My earnings', labelKey: 'sellerEarnings' },
        { href: '/seller/finance', Icon: Wallet, label: 'Store balance', labelKey: 'storeBalance' },
        { href: '/seller/wallet',   Icon: WalletCards,     label: 'Saldo & Wallet', labelKey: 'wallet' },
        { href: '/seller/topup-packages', Icon: Zap,       label: 'Top-up Bandwidth', labelKey: 'topupBandwidth' },
        { href: '/seller/developers', Icon: Code2,         label: 'API & Webhooks', labelKey: 'apiWebhooks' },
      ],
    },
    {
      // A seller's own buyer-side purchases (orders, VPS, bare-metal, cloud)
      // live in the Client Area — reachable via the header "Buyer Mode" context
      // switch, so the Seller Centre stays focused on operations.
      label: 'Akun', labelKey: 'groupAccount',
      items: [
        { href: '/buyer/nodekpt-plus', Icon: Crown, label: 'NodeKPT+', featureFlag: 'nodekptPlus' },
        { href: '/docs/seller',     Icon: BookOpen,        label: 'Panduan', labelKey: 'guide' },
        { href: '/seller/profile',  Icon: Store,           label: 'Profil Toko', labelKey: 'storeProfile' },
        { href: '/buyer/support',   Icon: LifeBuoy,        label: 'Support', labelKey: 'support' },
        { href: '/contact',         Icon: Mail,            label: 'Contact', labelKey: 'contact' },
      ],
    },
  ],
  ADMIN: [
    {
      label: 'Utama',
      items: [
        { href: '/admin',           Icon: LayoutDashboard, label: 'Dashboard' },
        { href: '/marketplace',     Icon: Store,           label: 'Marketplace' },
      ],
    },
    {
      label: 'Operasional',
      items: [
        { href: '/admin/orders',    Icon: Package,         label: 'Semua Order',  permission: 'orders.read' },
        { href: '/admin/finance',   Icon: Wallet,          label: 'Keuangan',     permission: 'finance.read' },
        { href: '/admin/finance-center', Icon: Landmark, label: 'Finance Center', permission: 'finance.read', featureFlag: 'financeCenter' },
        { href: '/admin/sales',     Icon: TrendingUp,      label: 'Sales Stats',  permission: 'finance.read' },
        { href: '/admin/invoices',  Icon: FileText,        label: 'Invoice Manual', permission: 'invoices.manage' },
        { href: '/admin/disputes',  Icon: Scale,           label: 'Sengketa',     permission: 'orders.read' },
        { href: '/admin/queue',     Icon: Server,          label: 'Provisioning', permission: 'stats.read' },
        { href: '/admin/usage',     Icon: Activity,        label: 'Usage & BW',   permission: 'vps.read' },
      ],
    },
    {
      label: 'Pengguna & Support',
      items: [
        { href: '/admin/messages',  Icon: MessageSquare,   label: 'Pesan' },
        { href: '/admin/users',     Icon: Users,           label: 'Users',        permission: 'users.read' },
        { href: '/admin/tickets',   Icon: Ticket,          label: 'Tickets',      permission: 'tickets.read' },
        { href: '/admin/macros',    Icon: BookOpen,        label: 'Macros',       permission: 'macros.read' },
        { href: '/admin/ai',        Icon: Sparkles,        label: 'AI Assistant', permission: 'settings.read' },
        { href: '/admin/reviews',   Icon: Star,            label: 'Review Moderation', permission: 'reviews.read' },
      ],
    },
    {
      label: 'Katalog & Supply',
      items: [
        { href: '/admin/marketplace-ranking', Icon: ListOrdered, label: 'Marketplace Ranking', permission: 'packages.read' },
        { href: '/admin/hetzner',   Icon: Server,          label: 'Hetzner Servers', permission: 'hetzner.manage' },
        { href: '/admin/hetzner-cloud', Icon: Cloud,       label: 'Hetzner Cloud',   permission: 'hetzner.manage' },
        { href: '/admin/kimsufi',   Icon: Server,          label: 'Kimsufi (OVH)',   permission: 'kimsufi.manage' },
        { href: '/admin/webhorizon', Icon: Cloud,          label: 'WebHorizon VPS',  permission: 'webhorizon.manage' },
        { href: '/admin/hosthatch', Icon: Cloud,           label: 'HostHatch VPS',   permission: 'hosthatch.manage' },
        { href: '/admin/vpsttt',    Icon: Cloud,           label: 'VPSTTT VPS',      permission: 'vpsttt.manage' },
        { href: '/admin/vultr',     Icon: Cloud,           label: 'Vultr VPS',       permission: 'vultr.manage' },
        { href: '/admin/datalix',   Icon: Cloud,           label: 'Datalix VPS',     permission: 'datalix.manage' },
        { href: '/admin/proxy',     Icon: Globe,           label: 'Proxy (9proxy)',  permission: 'proxy.manage' },
        { href: '/admin/proxy711',  Icon: Globe,           label: '711Proxy',        permission: 'proxy.manage' },
        { href: '/admin/topup-packages', Icon: Zap,        label: 'Top-up Packages', permission: 'topup.read' },
        { href: '/admin/os-images',  Icon: Disc,           label: 'OS Catalog', permission: 'os.read' },
        { href: '/admin/drivers',   Icon: HardDriveDownload, label: 'Driver Downloads', permission: 'os.write' },
        { href: '/admin/coupons',   Icon: Ticket,          label: 'Kupon Promo', permission: 'coupons.read' },
        { href: '/admin/promotions', Icon: Megaphone,      label: 'Promosi Seller & Afiliasi', permission: 'promotions.read' },
      ],
    },
    {
      label: 'Konten & Situs',
      items: [
        { href: '/admin/blog',       Icon: BookOpen,       label: 'Blog',       permission: 'blog.read' },
        { href: '/admin/pages',      Icon: FileText,       label: 'Halaman',    permission: 'pages.read' },
        { href: '/admin/site-content', Icon: Layout,       label: 'Header & Footer', permission: 'settings.read' },
        { href: '/admin/site-design', Icon: Layout,        label: 'Desain Situs', permission: 'settings.read' },
        { href: '/admin/seo',       Icon: Search,          label: 'SEO',             permission: 'settings.read' },
        { href: '/admin/hero-slides', Icon: Megaphone,     label: 'Hero / Iklan', permission: 'hero.read' },
      ],
    },
    {
      label: 'Keamanan & Kepatuhan',
      items: [
        { href: '/admin/fraud',      Icon: Shield,         label: 'Fraud Detection', permission: 'fraud.read' },
        { href: '/admin/abuse',      Icon: ShieldAlert,    label: 'Abuse / DMCA', permission: 'abuse.read' },
        { href: '/admin/moderation', Icon: Shield,         label: 'Moderation',   permission: 'moderation.read' },
        { href: '/admin/anti-spoof', Icon: ShieldCheck,    label: 'Anti-Spoof', permission: 'security.read' },
        { href: '/admin/compliance', Icon: ShieldCheck,    label: 'Compliance', permission: 'policy.read' },
        { href: '/admin/legal',      Icon: Scale,          label: 'Legal Docs', permission: 'legal.read' },
        { href: '/admin/tax',       Icon: FileText,        label: 'Laporan Pajak', permission: 'tax.read' },
      ],
    },
    {
      label: 'Infrastruktur',
      items: [
        { href: '/admin/backups',   Icon: HardDriveDownload, label: 'VPS Backups', permission: 'backups.read' },
        { href: '/admin/platform-backups', Icon: HardDriveDownload, label: 'Platform Backup', permission: 'backups.read' },
        { href: '/admin/backup-policies', Icon: Shield,   label: 'Backup Policy', permission: 'policy.read' },
        { href: '/admin/clusters',   Icon: Network,        label: 'HA Clusters', permission: 'stats.read' },
      ],
    },
    {
      label: 'Sistem',
      items: [
        { href: '/admin/settings',  Icon: Settings,        label: 'Pengaturan',   permission: 'settings.read' },
        { href: '/admin/observability', Icon: Activity,    label: 'Observability', permission: 'obs.read' },
        { href: '/contact',         Icon: Mail,            label: 'Contact' },
        { href: '/admin/profile',   Icon: UserCircle,      label: 'Profil & 2FA' },
      ],
    },
  ],
};

function getInitial(name) {
  return (name || '?').trim().charAt(0).toUpperCase();
}

// Two-letter initials + deterministic colour, matching the landing ProfileMenu
// so the header pill looks the same on every page.
const AVATAR_PALETTE = ['#0d9488', '#ef4444', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ec4899', '#6366f1'];
function avatarFor(user) {
  const initials = String(user?.name || user?.email || 'A')
    .split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'A';
  const seed = String(user?.name || user?.email || user?.id || 'A');
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const bg = AVATAR_PALETTE[h % AVATAR_PALETTE.length];
  return { initials, bg };
}

function roleBadge(role) {
  switch (role) {
    case 'ADMIN':  return { label: 'Admin', cls: 'badgeAdmin' };
    case 'SELLER': return { label: 'Seller', cls: 'badgeSeller' };
    default:       return { label: 'Buyer', cls: 'badgeBuyer' };
  }
}

export default function DashboardLayout({ children }) {
  const { user, logout, hasPermission } = useAuth();
  const [logoutOpen, setLogoutOpen] = useState(false);
  // Lookup helper that gracefully falls back to the static `label` when a
  // sidebar entry doesn't have a translation key yet (admin nav, etc.).
  const messages = useMessages();
  const navMessages = messages?.nav || {};
  const translateNav = (key) => (key && navMessages[key]) || null;
  const branding = useBranding();
  // Master toggle for NodeKPT+ — when admin disables it the sidebar
  // entry disappears for every role. Setting is public via /api/public/branding.
  const nodekptPlusOn = Boolean(branding?.['nodekpt_plus.enabled']);
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarRef = useRef(null), menuRef = useRef(null);
  const [drawerViewport, setDrawerViewport] = useState(false);
  useEffect(() => {
    const media = matchMedia('(max-width:1023px)');
    const sync = () => { setDrawerViewport(media.matches); if (!media.matches) setSidebarOpen(false); };
    sync(); media.addEventListener('change', sync); return () => media.removeEventListener('change', sync);
  }, []);
  const buyerShell = pathname === '/buyer' || pathname.startsWith('/buyer/');
  const vpsObsidian = pathname === '/buyer/vps' || pathname.startsWith('/buyer/vps/');
  useMobileLayer({ open: buyerShell && drawerViewport && sidebarOpen, panelRef: sidebarRef, triggerRef: menuRef, onClose: () => setSidebarOpen(false) });
  // Desktop collapse / icon-only mode. Independent from `sidebarOpen` which
  // only drives the mobile drawer. Persisted in localStorage so a buyer (or
  // admin who lives in dense data screens) doesn't have to re-collapse every
  // session. Applies to all roles uniformly.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { addToast } = useToast();

  // Hover-to-open for the profile pill on desktop (mirrors the landing
  // ProfileMenu behaviour so pointing at the avatar opens the dropdown). Small
  // open + close delays absorb accidental jitter across the ~8px gap. Touch
  // devices don't fire hover events, so click-to-toggle remains the fallback.
  const userMenuHoverRef = useRef({ open: null, close: null });
  const canHover = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    canHover.current = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  }, []);
  const userMenuHoverOpen = () => {
    if (!canHover.current) return;
    if (userMenuHoverRef.current.close) { clearTimeout(userMenuHoverRef.current.close); userMenuHoverRef.current.close = null; }
    if (!userMenuOpen) {
      userMenuHoverRef.current.open = setTimeout(() => setUserMenuOpen(true), 120);
    }
  };
  const userMenuHoverClose = () => {
    if (!canHover.current) return;
    if (userMenuHoverRef.current.open) { clearTimeout(userMenuHoverRef.current.open); userMenuHoverRef.current.open = null; }
    userMenuHoverRef.current.close = setTimeout(() => setUserMenuOpen(false), 400);
  };
  useEffect(() => () => {
    if (userMenuHoverRef.current.open) clearTimeout(userMenuHoverRef.current.open);
    if (userMenuHoverRef.current.close) clearTimeout(userMenuHoverRef.current.close);
  }, []);

  // Hydrate collapsed state from localStorage on mount. We don't read on every
  // render — that would mismatch SSR and trigger a hydration warning.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem('nodekpt:sidebarCollapsed');
        if (saved === '1') setSidebarCollapsed(true);
      } catch { /* private mode */ }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  function toggleCollapsed() {
    setSidebarCollapsed((c) => {
      const next = !c;
      try { localStorage.setItem('nodekpt:sidebarCollapsed', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }

  // Surface "access denied" flash if AuthGuard set it on a previous redirect
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = sessionStorage.getItem('_accessFlash');
      if (!raw) return;
      sessionStorage.removeItem('_accessFlash');
      const flash = JSON.parse(raw);
      // Ignore stale flashes (>10s old)
      if (Date.now() - (flash.at || 0) > 10_000) return;
      addToast(`🚫 ${flash.message}: ${flash.detail || ''}`, 'error');
    } catch { /* ignore malformed */ }
  }, [addToast]);

  // Last pathname this layout rendered, for the cross-tab mode follow below (declared before the
  // early return so the hook order stays fixed).
  const lastPath = useRef(null);

  // Which PORTAL the user is currently viewing — derived from the URL, NOT the
  // account role. A SELLER browsing /buyer/* sees the Client Area shell; the
  // same SELLER at /seller/* sees the Seller Centre. This is what makes the
  // "1 account, 2 contexts" switch work without changing the role model.
  const portal = pathname.startsWith('/seller') ? 'SELLER'
    : pathname.startsWith('/admin') ? 'ADMIN'
    : 'BUYER';
  const canSell = user?.role === 'SELLER' || user?.role === 'ADMIN';
  const router = useRouter();

  // "Finance Center" is shown only while the SERVER says it is switched on
  // (FINANCE_CENTER_ENABLED, off by default). Only an admin who can read finance asks; the answer is one boolean and
  // touches no finance data. Anything but a clear `enabled: true` (not asked yet, request failed, no permission) keeps it hidden:
  // a finance entry is never shown on a guess.
  const asksFinanceAvailability = portal === 'ADMIN' && Boolean(user) && hasPermission('finance.read');
  const [financeAvailable, setFinanceAvailable] = useState(false);
  useEffect(() => {
    if (!asksFinanceAvailability) return undefined;
    let alive = true;
    api.get('/api/admin/finance-center/availability')
      .then((data) => { if (alive) setFinanceAvailable(data?.enabled === true); })
      .catch(() => { if (alive) setFinanceAvailable(false); });
    return () => { alive = false; };
  }, [asksFinanceAvailability]);
  const financeCenterOn = asksFinanceAvailability && financeAvailable;

  // Cross-tab context follow: once the operator explicitly picks a mode (the
  // header ContextSwitch stores it), every tab in this browser trails it. On a
  // fresh load / new tab / reload we jump to the stored mode; an already-open tab
  // catches up the moment it regains focus. Opt-in — does nothing until a mode is
  // stored, never applies to admins or to a pure buyer (who can't enter /seller).
  useEffect(() => {
    if (!user || user.role === 'ADMIN') return;
    // Reconcile this tab with the browser-wide mode. Only a portal ROOT (/buyer, /seller)
    // ever FOLLOWS a different stored mode — the landing after login, a bare stale tab.
    // A deeper page is never sent away: it may hold work in progress, and on 2026-10-07 a
    // Seller Centre install form was bounced to /buyer the moment the window regained focus
    // (the owner came back from copying the server password and clicked Install). A deep
    // cross-portal link (a notification → /buyer/orders/123) likewise opens where it points.
    // Navigating inside this tab IS choosing the mode, so it is recorded; otherwise the next
    // in-app click on the portal root would bounce to the stale mode's home.
    const isRoot = pathname === '/buyer' || pathname === '/seller';
    const differs = (pref) => Boolean(pref && pref !== portal && !(pref === 'SELLER' && !canSell)); // a pure buyer can't enter /seller
    const sync = () => {
      const pref = getPortalPref();
      if (!differs(pref)) setPortalPref(portal);                         // this tab defines the active mode
      else if (isRoot) router.replace(pref === 'SELLER' ? '/seller' : '/buyer');
    };
    const navigated = lastPath.current !== null && lastPath.current !== pathname;
    lastPath.current = pathname;
    if (document.visibilityState === 'visible') {
      if (navigated) setPortalPref(portal);
      else sync();
    }
    const onFocus = () => sync();
    const onVisible = () => { if (document.visibilityState === 'visible') sync(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [portal, canSell, user, router, pathname]);

  if (!user) return null;

  // Filter menu items by permission (admin sub-role aware) AND by per-item
  // feature flags (e.g. NodeKPT+ is hidden globally when the master toggle
  // is off, no matter the user's role).
  const rawGroups = MENU_GROUPS[portal] || MENU_GROUPS.BUYER;
  const groups = rawGroups
    .map((g) => ({
      ...g,
      items: g.items
        .filter((it) => !it.permission || hasPermission(it.permission))
        // Hide the "Become a seller" CTA for users who can already sell.
        .filter((it) => !(it.href === '/buyer/become-seller' && canSell))
        .filter((it) => {
          if (it.featureFlag === 'nodekptPlus') return nodekptPlusOn;
          if (it.featureFlag === 'financeCenter') return financeCenterOn;
          return true;
        }),
    }))
    .filter((g) => g.items.length > 0);

  const badge = roleBadge(user.role);

  const isActive = (href) => {
    if (pathname === href) return true;
    if (href === '/buyer' || href === '/seller' || href === '/admin') return false;
    if (href === '/marketplace') return pathname === '/marketplace' || pathname.startsWith('/marketplace/');
    // '/admin/finance' is a plain prefix of '/admin/finance-center': without this, "Keuangan" would light up there too.
    if (href === '/admin/finance') return pathname.startsWith('/admin/finance/');
    return pathname.startsWith(href);
  };

  const vpsSegment = vpsObsidian && pathname !== '/buyer/vps'
    ? decodeURIComponent(pathname.replace(/^\/buyer\/vps\//, '').split('/')[0] || '')
    : null;

  return (
    <div
      data-ui-refresh="dashboard"
      data-buyer-shell={buyerShell || undefined}
      data-vps-obsidian={vpsObsidian ? 'true' : undefined}
      className={`${styles.layout} ${sidebarCollapsed ? styles.collapsed : ''}`}
    >
      {sidebarOpen && (
        <div data-shell-backdrop className={styles.overlay} onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside ref={sidebarRef} data-shell-overlay={buyerShell && drawerViewport ? true : undefined} role={buyerShell && drawerViewport && sidebarOpen ? "dialog" : undefined} aria-modal={buyerShell && drawerViewport && sidebarOpen ? true : undefined} aria-label={translateNav("groupMain") || "Menu"} tabIndex={-1} inert={buyerShell && drawerViewport && !sidebarOpen ? true : undefined} className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''} ${sidebarCollapsed ? styles.sidebarCollapsedDesktop : ''}`}>
        <div className={styles.sidebarHeader}>
          <Link href="/" className={styles.logo} title={sidebarCollapsed ? (translateNav('expandSidebar') || 'Expand sidebar') : undefined}>
            <BrandLogo size={52} />
          </Link>
          {/* Desktop collapse toggle — chevron rotates to point in the
              direction the next click would move the sidebar. Hidden on
              mobile (the X close button takes over there). */}
          <button
            className={styles.collapseToggle}
            onClick={toggleCollapsed}
            aria-label={sidebarCollapsed ? (translateNav('expandSidebar') || 'Expand sidebar') : (translateNav('collapseSidebar') || 'Collapse sidebar')}
            title={sidebarCollapsed ? (translateNav('expandSidebar') || 'Expand sidebar') : (translateNav('collapseSidebar') || 'Collapse sidebar')}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={22} strokeWidth={2} /> : <PanelLeftClose size={22} strokeWidth={2} />}
          </button>
          <button
            className={styles.closeSidebar}
            onClick={() => setSidebarOpen(false)}
            aria-label={translateNav('closeSidebar') || 'Close sidebar'}
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav}>
          {vpsObsidian && !sidebarCollapsed && (
            <Link href="/marketplace" className={styles.deployServerCta} onClick={() => setSidebarOpen(false)}>
              <Plus size={16} strokeWidth={2.4} />
              <span>{translateNav('deployServer') || 'Deploy Server'}</span>
            </Link>
          )}
          {groups.map((group, i) => {
            // Falls back to the static `label` so admin (which we haven't
            // translated yet) keeps rendering. Once a group/item has a
            // `labelKey`, the translated version takes over.
            const groupLabel = translateNav(group.labelKey) || group.label;
            return (
              <div key={i} className={styles.navGroup}>
                <div className={styles.navGroupLabel}>{groupLabel}</div>
                {group.items.map(({ href, Icon, label, labelKey, subtitleKey, highlight }) => {
                  const itemLabel = translateNav(labelKey) || label;
                  const itemSubtitle = subtitleKey ? (translateNav(subtitleKey) || '') : '';
                  const active = isActive(href);
                  // "Become a Seller" CTA card — Lovable-style: teal-tint bg,
                  // teal icon box, title + subtitle, arrow-right hint.
                  if (highlight && !sidebarCollapsed) {
                    return (
                      <Link
                        key={href}
                        href={href}
                        className={styles.ctaCard}
                        onClick={() => setSidebarOpen(false)}
                      >
                        <span className={styles.ctaIcon}>
                          <Icon size={16} strokeWidth={1.9} />
                        </span>
                        <span className={styles.ctaText}>
                          <span className={styles.ctaTitle}>{itemLabel}</span>
                          {itemSubtitle && <span className={styles.ctaSub}>{itemSubtitle}</span>}
                        </span>
                        <ArrowRight size={14} strokeWidth={2} className={styles.ctaArrow} />
                      </Link>
                    );
                  }
                  return (
                    <Link
                      key={href}
                      href={href}
                      className={`${styles.navItem} ${active ? styles.navItemActive : ''} ${highlight ? styles.navItemHighlight : ''}`}
                      onClick={() => setSidebarOpen(false)}
                      title={sidebarCollapsed ? itemLabel : undefined}
                    >
                      <Icon className={styles.navIcon} size={18} strokeWidth={1.8} />
                      <span className={styles.navLabel}>{itemLabel}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          {vpsObsidian && !sidebarCollapsed ? (
            <div className={styles.obsidianProfileCard}>
              {(() => { const _avf = avatarFor(user); return (
                <div className={styles.obsidianProfileAvatar} style={{ background: _avf.bg }}>{_avf.initials}</div>
              ); })()}
              <div className={styles.obsidianProfileMeta}>
                <div className={styles.obsidianProfileName}>{user.name}</div>
                <div className={styles.obsidianProfileEmail}>{user.email}</div>
              </div>
              <button
                onClick={() => setLogoutOpen(true)}
                className={styles.obsidianFooterLogout}
                title={translateNav('logout') || 'Logout'}
                aria-label={translateNav('logout') || 'Logout'}
              >
                <LogOut size={16} strokeWidth={1.9} />
              </button>
            </div>
          ) : (
            <button onClick={() => setLogoutOpen(true)} className={styles.logoutBtn} title={sidebarCollapsed ? (translateNav('logout') || 'Logout') : undefined}>
              <LogOut className={styles.navIcon} size={18} strokeWidth={1.8} />
              <span className={styles.navLabel}>{translateNav('logout') || 'Logout'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main content */}
      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              className={styles.menuToggle}
              ref={menuRef}
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
              aria-label={translateNav("openSidebar") || translateNav("groupMain") || "Menu"}
            >
              <Menu size={20} />
            </button>
            {vpsObsidian && (
              <nav className={styles.obsidianBreadcrumb} aria-label="Breadcrumb">
                <Link href="/buyer" className={styles.crumbLink}>Home</Link>
                <ChevronRight size={13} className={styles.crumbSep} />
                <span className={styles.crumbMuted}>{translateNav('groupServices') || 'Services'}</span>
                <ChevronRight size={13} className={styles.crumbSep} />
                {vpsSegment ? (
                  <>
                    <Link href="/buyer/vps" className={styles.crumbLink}>{translateNav('myVps') || 'My VPS'}</Link>
                    <ChevronRight size={13} className={styles.crumbSep} />
                    <span className={styles.crumbCurrent}>{vpsSegment}</span>
                  </>
                ) : (
                  <span className={styles.crumbCurrent}>{translateNav('myVps') || 'My VPS'}</span>
                )}
              </nav>
            )}
          </div>

          <div className={styles.topbarRight}>
            {/* Context switch (Client Area ⇄ Seller Centre) — stays visible on
                mobile too so a seller can flip portals from a phone. A super
                admin (role ADMIN) is not a buyer/seller "mode", so it gets NO
                switch, in any portal — matches the pre-context-split admin UX. */}
            {user.role !== 'ADMIN' && <ContextSwitch portal={portal} canSell={canSell} />}
            {/* Cart + chat are hidden on mobile (bottom bar carries them);
                only notifications, language, and the avatar remain there.
                They follow the current PORTAL, not the account role. */}
            {portal === 'BUYER' && <span className={styles.deskAction}><HeaderCart /></span>}
            {/* ChatBell shows in every portal INCLUDING admin: the owner signs in
                as ADMIN but holds the SellerProfile, so their customer inbox is the
                seller inbox — routed to /admin/messages so they never leave admin.
                ChatBell self-hides for a role that truly has no inbox. */}
            <span className={styles.deskAction}><ChatBell user={user} portal={portal} /></span>
            <NotificationBell />
            <ThemeToggle />
            <LanguageSwitcher />
            <div
              className={styles.userMenu}
              onMouseEnter={userMenuHoverOpen}
              onMouseLeave={userMenuHoverClose}
            >
              {(() => { const _av = avatarFor(user); return (
              <button
                className={styles.userMenuTrigger}
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
              >
                <div className={styles.userAvatar} style={{ background: _av.bg }}>{_av.initials}</div>
                <div className={styles.userMeta}>
                  <span className={styles.userName}>{user.name}</span>
                </div>
                <ChevronDown size={14} className={styles.userChev} />
              </button>
              ); })()}

              {userMenuOpen && (
                <>
                  <div className={styles.userMenuOverlay} onClick={() => setUserMenuOpen(false)} />
                  <div className={styles.userMenuPanel} role="menu">
                    <div className={styles.userMenuHeader}>
                      {(() => { const _av2 = avatarFor(user); return (
                      <div className={styles.userAvatar} style={{ background: _av2.bg }}>{_av2.initials}</div>
                      ); })()}
                      <div>
                        <div className={styles.userName}>{user.name}</div>
                        <div className={styles.userEmail}>{user.email}</div>
                        <span className={`${styles.roleBadge} ${styles[badge.cls]}`}>{badge.label}</span>
                      </div>
                    </div>
                    <Link
                      href={portal === 'ADMIN' ? '/admin/orders' : portal === 'SELLER' ? '/seller/orders' : '/buyer/orders'}
                      className={styles.userMenuItem}
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <Package size={16} strokeWidth={1.8} /><span>{translateNav('myOrders') || 'My Orders'}</span>
                    </Link>
                    <Link
                      href={portal === 'ADMIN' ? '/admin/profile' : portal === 'SELLER' ? '/seller/profile' : '/buyer/profile'}
                      className={styles.userMenuItem}
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <UserCircle size={16} strokeWidth={1.8} /><span>{translateNav('myProfile') || 'My Profile'}</span>
                    </Link>
                    <div className={styles.userMenuDivider} />
                    <button
                      className={`${styles.userMenuItem} ${styles.userMenuItemDanger}`}
                      onClick={() => { setUserMenuOpen(false); setLogoutOpen(true); }}
                    >
                      <LogOut size={16} strokeWidth={1.8} /><span>{translateNav('logout') || 'Logout'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          {buyerShell && <div className={styles.mobileShortcuts}>
            <Link href="/marketplace"><Store size={18} aria-hidden="true" />{messages.mobileNavigation.catalog}</Link>
            <Link href="/cart"><ShoppingCart size={18} aria-hidden="true" />{messages.mobileNavigation.cart}</Link>
          </div>}
        </header>

        <main className={styles.content}>
          {/* Admin-configured site announcement — shown to logged-in users. */}
          <AnnouncementBanner surface="dashboard" />
          {/* Email verification reminder — soft mode. Highest priority banner
              because unverified users are gated from checkout/seller/top-up,
              and an unverified inbox means email can't reach them either. */}
          <EmailVerificationBanner />
          {/* Soft 2FA enforcement banner — hidden for buyers and for users
              who already enabled 2FA. Admin variant is non-dismissable. */}
          <TwoFactorBanner />
          {/* Profile completion nudge — shown when phone is missing. Hidden
              once dismissed for the session or after the user fills it in. */}
          <ProfileCompletionBanner />
          {/* Push notification opt-in — lowest priority banner: hidden on
              unsupported browsers, when already subscribed, blocked previously,
              or dismissed this session. */}
          <PushNotificationBanner />
          {children}
        </main>
      </div>

      {/* Root-level on purpose: mounted inside the user-menu dropdown it would unmount the instant the
          menu closed, taking the open dialog with it. */}
      <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} />
    </div>
  );
}
