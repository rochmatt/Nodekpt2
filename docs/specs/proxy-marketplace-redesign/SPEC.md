# Spesifikasi: Desain Ulang Marketplace Proxy NodeKPT

Tanggal: 7 November 2026 (Asia/Bangkok). Status: **Spesifikasi, rencana, dan rincian tugas disetujui; kandidat dan preview sedang dikerjakan.**

Persetujuan pengguna: “setuju, masukkan ke opsi proxy di https://nodekpt.com/admin/site-design”. Permintaan ini menambahkan integrasi sebagai opsi Site Design; tidak mengaktifkan desain pada halaman publik.

## Objective

Membantu pembeli membandingkan dan memilih paket residential proxy di `/marketplace/proxy`, terutama melalui ponsel. Desain ditambahkan sebagai opsi **Katalog & Perbandingan** (`catalog_compare`) pada `proxyCardStyle` di `/admin/site-design`, dengan preview melalui alur draf yang sudah tersedia sebelum publikasi.

Asumsi yang diajukan:

1. Perubahan berfokus pada tampilan katalog proxy, dengan identitas visual NodeKPT tetap dikenali.
2. Produk, harga, promo, stok, aturan penggunaan, dan mekanisme pembelian yang sudah ada dipertahankan.
3. Bahasa Indonesia dan Inggris serta tema terang dan gelap tetap didukung.
4. Bukti pengujian development memakai data contoh yang diberi label. Preview Site Design tetap mengikuti feed katalog publik yang sudah digunakan aplikasi; tindakan beli pada desain baru hanya menampilkan simulasi dan tidak dapat membuat pesanan atau melakukan pembayaran.
5. Publikasi membutuhkan persetujuan terpisah setelah preview ditinjau.

## Kondisi Saat Ini dan Arah Desain

Pemeriksaan Chromium langsung terhadap [halaman aktif](https://nodekpt.com/marketplace/proxy) pada 7 November 2026 menunjukkan tampilan `ProxyCurve`: judul, grafik harga per IP, ringkasan paket terpilih, daftar paket, panduan penerimaan, dan FAQ. Ringkasan halaman menyebut 18 paket dari dua provider pada saat pemeriksaan. Angka ini adalah pengamatan sesaat, bukan angka tetap untuk desain.

Pada viewport ponsel 390 × 844, grafik memenuhi sebagian besar area awal setelah judul; daftar paket dan tindakan pembelian berada lebih jauh di bawah. Kedua viewport yang diperiksa memuat HTTP 200 tanpa `pageerror` dan tanpa overflow horizontal halaman.

Kode juga menyediakan tampilan alternatif `RepositoryProxy`, yang aktif bergantung pada konfigurasi desain. Hasil crawl web yang semula terbaca menampilkan alternatif tersebut. Untuk rancangan ini, screenshot browser langsung menjadi acuan tampilan aktif; kedua jalur render perlu diperhatikan saat integrasi nanti.

**Arah yang disetujui:** utamakan katalog paket, kemudian sediakan grafik sebagai pembanding tambahan. Mempertahankan grafik sebagai bagian utama akan lebih sedikit mengubah susunan, tetapi tetap menunda akses ke pilihan paket pada layar kecil.

Opsi baru bekerja khusus pada halaman proxy untuk template Classic maupun Studio. Pilihan lama dan nilai default `inherit` dipertahankan. Memilih opsi di editor mengikuti preview draf; tidak mengubah konfigurasi publik secara otomatis. Tidak perlu mengubah halaman homepage atau membeli produk untuk meninjau hasilnya.

### Susunan yang Diusulkan

1. Navigasi situs dan tab kategori yang sudah ada.
2. Header ringkas: judul, penjelasan sekali bayar, dan ringkasan jumlah paket/provider/harga awal dari data yang tersedia.
3. Pencarian paket, filter provider `Semua / 9proxy / 711Proxy`, serta urutan harga terendah/tertinggi. Jumlah hasil berubah mengikuti filter; tersedia tindakan untuk menghapus filter.
4. Katalog kartu: tiga kolom desktop, dua kolom tablet, satu kolom ponsel. Setiap kartu menonjolkan provider, kuota dan satuan, harga paket sekali bayar, harga per IP bila berlaku, metode penerimaan, serta tindakan pembelian/detail yang sesuai provider.
5. Pembanding harga per IP di bawah katalog, melalui bagian yang dapat dibuka/tutup dengan keyboard. Pemilihan titik tetap dapat menunjukkan paket terkait; daftar/kartu menyediakan alternatif terhadap titik grafik yang rapat.
6. Penjelasan ringkas perbedaan share code dan CDKey, panduan penerimaan, dan FAQ yang sudah ada.

Harga per IP hanya ditampilkan bila kuota IP positif tersedia. Paket GB tetap menggunakan satuan aslinya dan tidak dimasukkan ke grafik harga per IP. Paket habis, gagal dimuat, dan hasil filter kosong memiliki pesan berbeda.

### Arah Visual

- Latar terang lembut, permukaan kartu putih, judul navy, dan aksi utama teal; tema gelap menggunakan padanan token yang terbaca jelas.
- Provider dibedakan dengan nama serta aksen biru untuk 9proxy dan teal untuk 711Proxy, mengikuti grafik aktif. Warna bukan satu-satunya pembeda.
- Gunakan font yang sudah tersedia: Inter untuk teks dan JetBrains Mono seperlunya untuk angka. Tidak menambah permintaan font eksternal.
- Spasi konsisten 8/16/24/32, sudut kartu sekitar 16 px, batas tipis, serta hover/focus yang tidak menggeser isi.
- Harga dan kuota menjadi hierarki visual utama. Tidak menambahkan rating, testimoni, diskon, statistik jaringan, atau janji waktu kirim yang tidak didukung data.
- Gunakan ikon Lucide yang sudah tersedia; elemen dekoratif tidak menambah gangguan pada pembaca layar.

Pencarian UI/UX Pro Max telah dijalankan untuk design system dan stack Next.js. Hasil pertama mengarah ke landing page/testimoni, dan percobaan yang dipersempit masih menghasilkan palet farmasi; keduanya tidak sesuai produk dan tidak diadopsi sebagai design system. Arah warna di atas merupakan usulan berdasarkan identitas situs yang diamati dan aturan umum skill. Hasil UX `filter` yang relevan menekankan label chip tetap terlihat ketika ruang atau ukuran teks berubah; filter harus membungkus baris, bukan terpotong.

## Tech Stack

- Next.js **16.4.3**, React **19.2.4**, JavaScript/JSX.
- `next-intl` **^4.13.0**, `lucide-react` **^1.17.0**, CSS Modules dan token global yang sudah ada.
- Tidak memerlukan dependency baru atau perubahan backend/database.
- Sebelum kode ditulis, baca panduan versi lokal di `frontend/node_modules/next/dist/docs/` sesuai `frontend/AGENTS.md`.

## Commands

Perintah berikut dijalankan dari checkout frontend **yang terisolasi**, setelah persetujuan dan tahap perencanaan. Belum dijalankan untuk membangun desain baru.

```bash
# Preview lokal; hanya bila port tersedia, tanpa listener publik.
npm run dev -- --hostname 127.0.0.1 --port 4367

# Build kandidat terisolasi.
npm run build

# Pemeriksaan file yang ada pada area perubahan.
npm run lint -- src/app/marketplace/proxy/ProxyCurve.js src/app/components/design/RepositoryProxy.js

# Tinjau diff kandidat.
git diff --check
git diff --stat
```

`package.json` frontend tidak menyediakan skrip `test`. Verifikasi interaksi memakai Chromium/Playwright yang telah tersedia di host; tidak mengklaim `npm test` telah lulus. Perintah harness preview akan ditetapkan di tahap perencanaan setelah format preview disetujui.

## Project Structure

```text
frontend/src/app/marketplace/proxy/page.js          → fetch katalog, JSON-LD
frontend/src/app/marketplace/proxy/ProxyCurve.js    → grafik, seleksi, aksi beli saat ini
frontend/src/app/marketplace/proxy/proxy.module.css → styling jalur aktif
frontend/src/app/marketplace/proxy/layout.js        → metadata/canonical
frontend/src/app/components/design/RepositoryProxy.js → alternatif menurut konfigurasi
frontend/src/app/admin/site-design/page.js            → pemilih model dan iframe preview
frontend/src/app/design-preview/preview.js             → batas draf/preview yang sudah ada
frontend/src/app/lib/repositoryUpdate.js           → adapter alternatif; bukan aturan baru
backend/src/services/siteDesign.js                    → allowlist opsi konfigurasi
frontend/messages/{id,en}.json                    → terjemahan
frontend/docs/specs/proxy-marketplace-redesign/    → spesifikasi dan bukti tampilan awal
```

Gunakan preview yang sudah ada di `/design-preview?surface=proxy`, tanpa endpoint publik baru. Checkout frontend saat ini memiliki perubahan sebelumnya yang harus dipertahankan. Kandidat implementasi harus berasal dari salinan source yang relevan dan terisolasi, bukan mengembalikan working tree ke Git HEAD yang lebih lama. Rencana integrasi disimpan di `frontend/tasks/plan.md`; daftar tugas kanonis berada di claude-mem `proxy-marketplace-redesign-20261107-01a1b3e8`.

## Code Style

Ikuti JavaScript/JSX, nama komponen PascalCase, helper camelCase, CSS Modules, dan `next-intl`. Contoh nyata pola navigasi yang sudah digunakan:

```jsx
<Link href={sel.href} className={s.ghost}>
  {t('details')}
</Link>
```

Gunakan link untuk navigasi dan button untuk memilih/filter. Label terlihat, focus terlihat, dan kontrol tidak bersarang secara interaktif. Teks baru diterjemahkan melalui namespace yang sesuai. CSS baru dibatasi pada area proxy agar tidak memengaruhi katalog lain.

## Testing Strategy

Preview diuji di browser pada lebar 375, 390, 768, 1024, dan 1440 px, termasuk orientasi landscape, zoom 200%, tema terang/gelap, serta reduced motion. Periksa pencarian, filter, sort, reset, grafik, fokus keyboard, dan pesan hasil kosong/gagal dimuat/stok habis.

Gunakan fixture publik/sintetis untuk paket kecil dan besar, nama panjang, promo aktif/berakhir, satuan IP/GB, satu feed gagal, dan seluruh feed kosong. Preview tidak mengirim POST pesanan, tidak memerlukan kredensial produksi, dan tidak berinteraksi dengan pembayaran. Bila aksi beli ditampilkan, klik hanya memperlihatkan simulasi yang dijelaskan sebagai preview.

Tidak menulis unit test yang sekadar meniru styling. Screenshot, pengukuran layout/kontras, console, dan pemeriksaan interaksi menjadi bukti utama. Jika kode perhitungan atau kontrak data perlu diubah, perlu perluasan spesifikasi dan pengujian yang sesuai sebelum perubahan tersebut.

## Boundaries

- **Always:** buat preview terpisah; labeli data contoh; pertahankan route detail, harga sekali bayar, satuan, stock/promo/error semantics; jaga ID/EN dan tema; periksa browser sebelum menyatakan preview selesai.
- **Ask first:** perubahan arah desain yang material, dependency baru, mekanisme pembelian, backend/API/schema, konfigurasi desain aktif, dan publikasi/deployment.
- **Never:** membuat pesanan nyata saat menguji, mengubah saldo/pembayaran, memakai kredensial/database produksi, membuat klaim produk baru, menimpa perubahan lain, mengaktifkan desain langsung di situs publik.

Pada integrasi mendatang, aksi 9proxy tetap menggunakan mekanisme order yang ada beserta pengecekan `expectedAmount`, pengalihan login, dan error promo. Aksi 711Proxy tetap menuju halaman detail yang sesuai dan mengikuti stok. Preview tidak mengeksekusi mekanisme transaksi tersebut.

## Success Criteria

1. Pengguna menerima preview yang dapat dibuka, screenshot desktop/ponsel, dan catatan singkat tentang bagian yang disimulasikan.
2. Kartu paket pertama terlihat sebelum grafik pada ponsel; target awal pada viewport 390 × 844 ialah kuota dan harga kartu pertama terlihat dalam area awal ketika notice cookie ditutup. Notice cookie dan navigasi bawah tidak menutup kontrol ketika halaman digulir.
3. Provider, kuota/satuan, total harga, harga per IP yang valid, metode penerimaan, dan sekali bayar mudah dibedakan.
4. Pencarian, filter, sort, reset, serta state kosong/gagal/stok habis berfungsi di preview tanpa transaksi nyata.
5. Grafik tetap tersedia sebagai pembanding tambahan dengan alternatif kartu/daftar untuk seleksi paket.
6. Tidak ada overflow horizontal seluruh halaman pada viewport uji. Target sentuh kontrol utama minimal 44 × 44 CSS px; fokus tidak tertutup elemen tetap; teks normal memiliki kontras minimal 4.5:1.
7. Tidak ada `pageerror` baru atau request transaksi ketika preview dibuka dan dicoba.
8. Halaman produksi, konfigurasi aktif, dan proses layanan tidak berubah selama pembuatan preview.
9. Opsi `catalog_compare` diterima allowlist backend, diberi label ID/EN pada editor, dan merender desain baru di preview proxy untuk Classic maupun Studio; tujuh opsi sebelumnya tetap tersedia.
10. Penyimpanan draf, receipt preview, pemeriksaan revisi, tombol Publish, dan hak `settings.read`/`settings.write` tetap mengikuti mekanisme yang sudah ada.

## Open Questions / Approval

**Sudah disetujui:** katalog lebih dulu, grafik sebagai pembanding tambahan, warna biru–teal, dan kartu yang lebih jelas; masukkan ke opsi proxy Site Design.

**Berikutnya:** review rencana integrasi yang konkret, kemudian implementasi kandidat dan bukti preview. Publikasi ke halaman publik tetap memerlukan persetujuan terpisah.

Gate tahap Specify sudah dipenuhi: spesifikasi disimpan dan turn diakhiri sebelum pengguna menyetujuinya. Skill yang diminta pengguna juga menetapkan review manusia pada tahap Plan dan Tasks. Preview belum dibuat; persetujuan arah desain bukan persetujuan deployment atau aktivasi konfigurasi publik.

## Bukti Peninjauan

- `before-desktop.png`: screenshot halaman aktif, 1440 × 1000.
- `before-mobile.png`: screenshot halaman aktif, 390 × 844.
- `current-page-observations.json`: status HTTP, error browser, dan hash source awal.

Keduanya merupakan tampilan **sebelum** redesign, bukan preview desain baru.
