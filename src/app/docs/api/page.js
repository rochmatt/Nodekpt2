'use client';

/**
 * Public API documentation — the NodeKPT Seller API (/api/v1). Mirrors the
 * inline docs on /seller/developers but as a full, browsable reference page in
 * the docs site. Indonesian prose + English technical terms, matching the rest
 * of /docs.
 */

export default function ApiDocsPage() {
  return (
    <div style={{ lineHeight: 1.7, color: 'var(--tw-slate-800)' }}>
      <h1 style={{ margin: '0 0 8px 0', fontSize: 28 }}>🔌 API NodeKPT</h1>
      <p style={{ color: 'var(--text-muted-strong)', fontSize: 14, marginTop: 0 }}>
        REST API resmi untuk mengelola toko + VPS Anda secara terprogram — baca pesanan, kelola VPS,
        start/stop/restart, dan install ulang OS + set password langsung dari kode Anda.
      </p>

      {/* TOC */}
      <nav style={{ padding: 16, background: 'var(--bg-primary)', borderRadius: 10, border: '1px solid var(--border-color)', margin: '20px 0' }}>
        <strong style={{ fontSize: 13 }}>📑 Daftar Isi</strong>
        <ol style={{ fontSize: 13, paddingLeft: 20, marginTop: 8, marginBottom: 0 }}>
          <li><a href="#mulai" style={S.toc}>Mulai Cepat (API Key + Auth)</a></li>
          <li><a href="#scopes" style={S.toc}>Scopes (izin key)</a></li>
          <li><a href="#endpoints" style={S.toc}>Daftar Endpoint</a></li>
          <li><a href="#install" style={S.toc}>Contoh: Install VPS + Set Password</a></li>
          <li><a href="#webhook" style={S.toc}>Verifikasi Signature Webhook</a></li>
        </ol>
      </nav>

      <Section id="mulai" title="1. Mulai Cepat" emoji="🚀">
        <ol style={S.list}>
          <li>Buka <a href="/seller/developers" style={S.link}>Dashboard → Developers</a>.</li>
          <li>Buat <strong>API Key</strong> baru, centang <strong>scope</strong> yang dibutuhkan (mis. <Code>vps:read</Code>, <Code>vps:action</Code>).</li>
          <li>Salin key <Code>nkpt_live_…</Code> yang tampil <strong>satu kali</strong> — simpan baik-baik.</li>
        </ol>
        <p style={{ marginBottom: 6 }}>Autentikasi: kirim key di header <Code>Authorization</Code> pada setiap request.</p>
        <table style={S.table}>
          <tbody>
            <tr><td style={S.tdKey}>Base URL</td><td style={S.td}><Code>https://nodekpt.com/api/v1</Code></td></tr>
            <tr><td style={S.tdKey}>Auth header</td><td style={S.td}><Code>Authorization: Bearer nkpt_live_…</Code></td></tr>
            <tr><td style={S.tdKey}>Format</td><td style={S.td}>JSON. Response sukses berbentuk <Code>{'{ "data": … }'}</Code>; error <Code>{'{ "error": "…", "message": "…" }'}</Code>.</td></tr>
          </tbody>
        </table>
        <CodeBlock>{`curl https://nodekpt.com/api/v1/me \\
  -H "Authorization: Bearer nkpt_live_xxxxx"`}</CodeBlock>
      </Section>

      <Section id="scopes" title="2. Scopes" emoji="🔑">
        <p>Tiap API key hanya bisa memanggil endpoint sesuai scope yang Anda centang. Beri scope seperlunya.</p>
        <table style={S.table}>
          <thead><tr><th style={S.th}>Scope</th><th style={S.th}>Untuk</th></tr></thead>
          <tbody>
            <tr><td style={S.td}><Code>orders:read</Code></td><td style={S.td}>Baca daftar & detail pesanan toko.</td></tr>
            <tr><td style={S.td}><Code>vps:read</Code></td><td style={S.td}>Baca daftar & status VPS.</td></tr>
            <tr><td style={S.td}><Code>vps:action</Code></td><td style={S.td}>Start / stop / restart VPS.</td></tr>
            <tr><td style={S.td}><Code>vps:reinstall</Code></td><td style={S.td}><strong>Destruktif</strong> — install ulang OS + set password (hapus semua data).</td></tr>
            <tr><td style={S.td}><Code>packages:read</Code></td><td style={S.td}>Baca katalog paket toko.</td></tr>
            <tr><td style={S.td}><Code>webhooks:read</Code></td><td style={S.td}>Baca konfigurasi webhook.</td></tr>
          </tbody>
        </table>
      </Section>

      <Section id="endpoints" title="3. Daftar Endpoint" emoji="📚">
        <table style={S.table}>
          <thead><tr><th style={S.th}>Method</th><th style={S.th}>Path</th><th style={S.th}>Scope</th><th style={S.th}>Keterangan</th></tr></thead>
          <tbody>
            {[
              ['GET', '/me', '—', 'Info toko + scope key ini.'],
              ['GET', '/orders', 'orders:read', 'Daftar pesanan. Query: ?limit&offset&status.'],
              ['GET', '/orders/:id', 'orders:read', 'Detail satu pesanan.'],
              ['GET', '/vps', 'vps:read', 'Daftar VPS. Query: ?limit&offset&status.'],
              ['GET', '/vps/:id', 'vps:read', 'Detail satu VPS.'],
              ['POST', '/vps/:id/actions', 'vps:action', 'Body {"action":"start|stop|restart"}.'],
              ['GET', '/vps/:id/os', 'vps:read', 'Daftar OS yang bisa dipakai install ulang.'],
              ['POST', '/vps/:id/reinstall', 'vps:reinstall', 'Body {"osSlug","password"?}. Install ulang + set password.'],
              ['GET', '/vps/:id/reinstall/:logId', 'vps:read', 'Progres install ulang (RUNNING/COMPLETED/FAILED).'],
              ['GET', '/packages', 'packages:read', 'Daftar paket toko.'],
              ['GET', '/webhooks', 'webhooks:read', 'Daftar webhook.'],
            ].map(([m, p, sc, d]) => (
              <tr key={m + p}>
                <td style={S.td}><Code>{m}</Code></td>
                <td style={S.td}><Code>{p}</Code></td>
                <td style={S.td}><span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>{sc}</span></td>
                <td style={S.td}>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="install" title="4. Contoh: Install VPS + Set Password" emoji="💿">
        <Callout type="danger">
          <strong>Destruktif.</strong> Install ulang <strong>menghapus SEMUA data</strong> di VPS. Butuh API key dengan scope <Code>vps:reinstall</Code>.
        </Callout>
        <ol style={S.list}>
          <li>Lihat pilihan OS yang tersedia untuk VPS itu.</li>
          <li>Mulai install dengan password Anda (kosongkan <Code>password</Code> untuk dibuat otomatis).</li>
          <li>Poll status sampai <Code>COMPLETED</Code>.</li>
        </ol>
        <CodeBlock>{`# 1) daftar OS
curl https://nodekpt.com/api/v1/vps/<VPS_ID>/os \\
  -H "Authorization: Bearer nkpt_live_xxxxx"

# 2) install + set password (hapus data)
curl -X POST https://nodekpt.com/api/v1/vps/<VPS_ID>/reinstall \\
  -H "Authorization: Bearer nkpt_live_xxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"osSlug":"ubuntu-22.04","password":"PasswordKuatAnda!"}'
# → { "data": { "logId": "...", "status": "RUNNING" } }

# 3) cek progres sampai COMPLETED
curl https://nodekpt.com/api/v1/vps/<VPS_ID>/reinstall/<LOG_ID> \\
  -H "Authorization: Bearer nkpt_live_xxxxx"`}</CodeBlock>
      </Section>

      <Section id="webhook" title="5. Verifikasi Signature Webhook" emoji="🔐">
        <p>
          Setiap webhook POST membawa header <Code>X-NodeKPT-Signature: t=&lt;ts&gt;,v1=&lt;hmac&gt;</Code>.
          Hitung HMAC-SHA256 dari <Code>{'`${t}.${rawBody}`'}</Code> pakai signing secret webhook, lalu bandingkan.
          Tolak jika <Code>t</Code> berbeda &gt; 5 menit (anti-replay).
        </p>
        <CodeBlock>{`const crypto = require('crypto');
function verify(rawBody, header, secret) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  const expected = crypto.createHmac('sha256', secret)
    .update(\`\${parts.t}.\${rawBody}\`).digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expected, 'hex'), Buffer.from(parts.v1, 'hex'));
}`}</CodeBlock>
        <Callout type="tip">
          Kelola API key + webhook di <a href="/seller/developers" style={S.link}>Dashboard → Developers</a>.
        </Callout>
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------
const S = {
  toc: { color: 'var(--accent-primary)', textDecoration: 'none' },
  link: { color: 'var(--accent-primary)', textDecoration: 'underline' },
  list: { marginBottom: 12 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13, marginTop: 12, background: 'var(--bg-card)' },
  th: { textAlign: 'left', padding: '8px 10px', borderBottom: '2px solid var(--border-color)', color: 'var(--text-tertiary)', fontSize: 12 },
  td: { padding: '8px 10px', borderBottom: '1px solid var(--bg-secondary)', verticalAlign: 'top' },
  tdKey: { padding: '8px 10px', borderBottom: '1px solid var(--bg-secondary)', fontWeight: 700, color: 'var(--text-muted-strong)', whiteSpace: 'nowrap', width: 110 },
};

function Section({ id, title, emoji, children }) {
  return (
    <section id={id} style={{ marginTop: 32, padding: 20, background: 'var(--bg-card)', borderRadius: 12, border: '1px solid var(--border-color)', scrollMarginTop: 80 }}>
      <h2 style={{ margin: '0 0 12px 0', fontSize: 20, color: 'var(--text-primary)' }}>{emoji} {title}</h2>
      {children}
    </section>
  );
}

function Code({ children }) {
  return <code style={{ background: 'var(--bg-secondary)', padding: '1px 6px', borderRadius: 4, fontSize: '0.9em', fontFamily: 'var(--font-mono)' }}>{children}</code>;
}

function CodeBlock({ children }) {
  return (
    <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 12.5, marginTop: 12, lineHeight: 1.6 }}>
      {children}
    </pre>
  );
}

function Callout({ type = 'info', children }) {
  const cfg = {
    info: { bg: 'var(--tw-blue-50)', border: 'var(--tw-blue-200)', color: 'var(--tw-blue-800)' },
    tip: { bg: 'var(--tint-accent-bg)', border: 'var(--tint-accent-line)', color: 'var(--tint-accent-fg)' },
    warning: { bg: 'var(--tw-amber-50)', border: 'var(--tw-amber-200)', color: 'var(--tw-amber-800)' },
    danger: { bg: 'var(--tw-red-50)', border: 'var(--tw-red-200)', color: 'var(--tw-red-800)' },
  }[type];
  return (
    <div style={{ padding: 12, background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 8, color: cfg.color, fontSize: 13, marginTop: 12 }}>
      {children}
    </div>
  );
}
