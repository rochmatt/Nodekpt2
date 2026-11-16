/** Full document navigation refreshes the synthetic role when switching portals. */
export default function PreviewToolbar() {
  return (
    <nav aria-label="UI preview" data-preview-toolbar style={{ position: 'relative', zIndex: 9999, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', padding: '10px 16px', background: '#0f172a', color: '#fff', font: '13px system-ui' }}>
      <strong>Preview UI · data contoh</strong>
      {[['/', 'Home'], ['/marketplace', 'Katalog'], ['/buyer', 'Buyer'], ['/seller', 'Seller'], ['/admin', 'Admin'], ['/auth/login', 'Login']].map(([href, label]) => (
        <a key={href} href={href} style={{ color: '#fff', padding: '4px 0', textDecoration: 'underline', textUnderlineOffset: 3 }}>{label}</a>
      ))}
    </nav>
  );
}
