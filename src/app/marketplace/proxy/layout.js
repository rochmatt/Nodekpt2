/**
 * Proxy catalogue server layout — metadata only. Both proxy lines (9proxy share codes,
 * 711Proxy CDKeys) are listed on the one page; each pack has its own detail route.
 */
export const metadata = {
  title: 'Proxy Residential — Paket IP 9proxy & 711Proxy, Bayar Rupiah',
  description: 'Beli paket IP residential 9proxy (kode share) dan 711Proxy (CDKey) sekali bayar dalam Rupiah. Bandingkan harga per IP; kodenya dikirim otomatis setelah pembayaran.',
  alternates: { canonical: '/marketplace/proxy' },
  openGraph: {
    title: 'Proxy Residential — NodeKPT',
    description: 'Paket IP residential 9proxy dan 711Proxy, sekali bayar dalam Rupiah, dikirim otomatis setelah pembayaran.',
    url: '/marketplace/proxy',
    type: 'website',
  },
};

export default function ProxyCatalogLayout({ children }) {
  return children;
}
