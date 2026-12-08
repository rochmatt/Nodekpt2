'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ShoppingCart, Store, ArrowLeft, Code2 } from 'lucide-react';

export default function DocsShell({ children }) {
  const pathname = usePathname();

  const navItems = [
    { href: '/docs', label: 'Beranda Docs', icon: BookOpen },
    { href: '/docs/buyer', label: 'Panduan Buyer', icon: ShoppingCart },
    { href: '/docs/seller', label: 'Panduan Seller', icon: Store },
    { href: '/docs/api', label: 'API', icon: Code2 },
  ];

  return (
    <div style={{
      minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--tw-slate-900)',
      display: 'flex', flexDirection: 'column',
    }}>
      <header style={{
        background: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)',
        padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 12,
      }}>
        <Link href="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          color: 'var(--text-muted-strong)', fontSize: 13, textDecoration: 'none',
        }}>
          <ArrowLeft size={14} /> NodeKPT
        </Link>
        <div style={{ fontWeight: 700, fontSize: 16 }}>📚 Dokumentasi</div>
      </header>

      <style>{`
        .docs-grid {
          flex: 1;
          display: grid;
          grid-template-columns: 240px 1fr;
          gap: 0;
          max-width: 1280px;
          margin: 0 auto;
          width: 100%;
        }
        .docs-aside {
          background: var(--bg-card);
          border-right: 1px solid var(--border-color);
          padding: 16px;
          position: sticky;
          top: 60px;
          height: calc(100vh - 60px);
          overflow-y: auto;
        }
        .docs-main {
          padding: 24px 32px;
          max-width: 880px;
          width: 100%;
          min-width: 0;
        }
        /* Wide reference tables scroll inside their own box instead of
           pushing the page past the screen edge on phones/tablets. */
        .docs-main table { display: block; max-width: 100%; overflow-x: auto; }
        /* Mobile: stack sidebar on top, scroll horizontally for nav links so the
           content gets the full viewport width. */
        @media (max-width: 768px) {
          .docs-grid { grid-template-columns: 1fr; }
          .docs-aside {
            position: static;
            height: auto;
            border-right: none;
            border-bottom: 1px solid var(--border-color);
            padding: 12px 16px;
          }
          .docs-aside nav {
            flex-direction: row !important;
            overflow-x: auto;
            gap: 6px !important;
          }
          .docs-aside nav a { flex-shrink: 0; }
          .docs-main { padding: 16px; }
        }
      `}</style>
      <div className="docs-grid">
        {/* Sidebar */}
        <aside className="docs-aside">
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + '/');
              return (
                <Link key={item.href} href={item.href}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 12px', borderRadius: 8,
                    background: active ? 'var(--tint-accent-bg)' : 'transparent',
                    color: active ? 'var(--accent-link)' : 'var(--tw-slate-600)',
                    fontWeight: active ? 600 : 500, fontSize: 13,
                    textDecoration: 'none',
                  }}>
                  <Icon size={14} /> {item.label}
                </Link>
              );
            })}
          </nav>

          <div style={{
            marginTop: 24, padding: 12, background: 'var(--tint-accent-bg)',
            borderRadius: 8, fontSize: 11, color: 'var(--tint-accent-fg)',
          }}>
            💡 Butuh bantuan lebih?<br/>
            <Link href="/buyer/support" style={{ color: 'var(--accent-link)', textDecoration: 'underline' }}>
              Buka Support Ticket
            </Link>
          </div>
        </aside>

        {/* Main content */}
        <main className="docs-main">
          {children}
        </main>
      </div>
    </div>
  );
}
