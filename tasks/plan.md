# Rencana Integrasi: Opsi Proxy Katalog & Perbandingan

Tanggal: 7 November 2026 (Asia/Bangkok).
Status: **Rencana dan rincian tugas disetujui pengguna; implementasi kandidat dan preview dimulai.**
Persetujuan: “Setuju, implementasikan kandidat dan preview”. Deployment/aktivasi publik tetap di luar cakupan.
Spec: `frontend/docs/specs/proxy-marketplace-redesign/SPEC.md` — arah desain disetujui pengguna; pengguna meminta opsi ditambahkan ke `/admin/site-design`.

## Overview

Tambahkan opsi `catalog_compare` dengan label **Katalog & Perbandingan** pada pengaturan model proxy. Opsi merender katalog lebih dulu, lalu grafik harga per IP sebagai pembanding tambahan. Pemilihan mengikuti draf dan iframe preview yang sudah ada; halaman publik tetap memakai konfigurasi yang sudah dipublikasikan.

Daftar tugas kanonis: claude-mem `proxy-marketplace-redesign-20261107-01a1b3e8`. Tidak membuat `tasks/todo.md` kedua. Rencana Mobile Shell pada root proyek dan semua perubahan sebelumnya dipertahankan.

## Temuan dan Keputusan Teknis

1. `backend/src/services/siteDesign.js` menyediakan `OPTIONS.proxyCardStyle` dan normalisasi, tanpa kolom database atau migrasi baru. Tambahkan satu nilai; jangan mengubah default `inherit`.
2. Editor `frontend/src/app/admin/site-design/page.js` membangun dropdown dari opsi backend dan label `siteDesign.option_proxyCardStyle_*`. Pemilihan model sudah mengganti surface iframe menjadi `proxy`; gunakan mekanisme tersebut.
3. `/design-preview?surface=proxy` sudah merender halaman proxy dalam konteks draf terautentikasi, dengan bridge same-origin, revisi, dan receipt. Tidak menambah endpoint, mengendurkan guard, atau menerbitkan konfigurasi.
4. `RepositoryProxy` merutekan model lama hanya untuk template Studio. Beri jalur eksplisit untuk `catalog_compare` sebelum gate model lama agar opsi baru bekerja pada Classic maupun Studio tanpa memengaruhi bagian situs lain.
5. Gunakan kembali normalisasi paket, kalkulasi grafik, seleksi, pesan promo, dan fungsi pembelian yang sudah ada dalam `ProxyCurve`. Tambahkan mode presentasi katalog dan komponen kartu terpisah; jangan menyalin aturan transaksi ke renderer baru.
6. `DesignEditorContext` sudah menandai preview. Dalam mode katalog baru, konteks tersebut mengubah aksi beli menjadi penjelasan simulasi sebelum pemanggilan tracking/order atau navigasi ke pembelian. Tampilan publik kelak tetap memakai jalur transaksi yang ada.
7. Teks baru masuk ke namespace ID/EN yang sesuai. Styling baru memakai CSS Modules dan token tema; `showOrderButton` tetap dihormati. Preview dapat memilih tema tanpa mengubah preferensi pengunjung di luar iframe.
8. Pengujian development memakai fixture sintetis, sedangkan preview editor pada integrasi normal memakai feed katalog publik yang sudah ada. Tidak memerlukan kredensial atau query database produksi.

## Dependency Graph dan Urutan

```text
Snapshot source aktual + checkout terisolasi
  → opsi konfigurasi dan label ID/EN
  → renderer katalog memakai logic ProxyCurve yang ada
  → integrasi dropdown → iframe + simulasi pembelian
  → verifikasi browser, regresi opsi lama, dan build
  → screenshot desktop/ponsel + paket review
```

Pekerjaan dilakukan berurutan karena opsi, renderer, dan preview memakai state yang sama. Tidak ada kebutuhan delegasi paralel. Pengguna meninjau preview sebelum publikasi/aktivasi desain publik.

## Tugas yang Ditinjau

### P0 — Siapkan Kandidat dari Source Aktual

- Hasil: source frontend/backend yang relevan tersalin ke checkout kandidat terisolasi; hash baseline dicatat. `.env`, upload privat, kredensial, log, dan `.next` aktif tidak disalin.
- Acceptance: sumber kerja mewakili file aktual, bukan hanya HEAD lama; perubahan existing tetap utuh; dependency yang tersedia dapat digunakan tanpa instalasi baru.
- Verify: manifest hash source dan perbandingan target; periksa identitas Git/working tree dan uji dasar terarah sebelum edit.
- Files: manifest baseline kandidat dan dokumentasi. Tidak mengedit runtime produksi.
- Depends: persetujuan rencana/tugas.

### P1 — Daftarkan Opsi Baru

- Hasil: `catalog_compare` diterima kontrak backend/frontend dan memiliki label ID/EN.
- Acceptance: satu opsi tambahan; semua opsi lama/default/payload lama tetap diterima; nilai tidak dikenal tetap ditolak.
- Verify: dari kandidat `backend/`, `npm test -- test/repositoryUpdate.test.js`; tambahkan pemeriksaan bermakna bagi nilai baru dan kompatibilitas, bukan test styling.
- Files maksimal lima: `backend/src/services/siteDesign.js`, `frontend/src/app/lib/repositoryUpdate.js`, `frontend/messages/id.json`, `frontend/messages/en.json`, `backend/test/repositoryUpdate.test.js`.
- Depends: P0.

### P2 — Render Katalog dan Grafik Tambahan

- Hasil: kartu kuota/harga/provider, pencarian, filter provider, sort, reset, serta grafik tambahan dapat dipakai dalam mode baru.
- Acceptance: satuan IP/GB, promo, stok, dan harga mengikuti model yang ada; pemilihan grafik menunjuk paket terkait; mode lama tetap merender susunan sebelumnya.
- Verify: browser fixture pada 390/768/1440 px; hasil filter/sort, stok habis, error feed, kuota besar, dan paket GB. Jalankan lint untuk file yang berubah.
- Files maksimal lima: `frontend/src/app/marketplace/proxy/ProxyCurve.js`, `frontend/src/app/marketplace/proxy/ProxyCatalog.js` (baru), `frontend/src/app/marketplace/proxy/proxyCatalog.module.css` (baru), `frontend/src/app/components/design/RepositoryProxy.js`. Kelompok teks baru ditambahkan pada tahap ini bila diperlukan, dalam slice terpisah bila lebih dari lima file.
- Depends: P1.

### Checkpoint — Kontrak dan Renderer

Pastikan pilihan lama/default tidak berubah, opsi baru bekerja pada Classic/Studio, dan katalog dapat digunakan tanpa koneksi transaksi. Selesaikan kegagalan terarah sebelum memperluas verifikasi.

### P3 — Buktikan Integrasi Site Design dan Preview Aman

- Hasil: memilih label baru pada dropdown membuka surface proxy dan menampilkan desain baru dalam iframe; desktop/ponsel dapat ditinjau tanpa mengubah konfigurasi publik.
- Acceptance: ID/EN terbaca, `settings.write` tetap mengontrol edit, state draf/receipt tidak dilewati, aksi beli preview tidak mengirim POST order atau tracking checkout; nama baru tidak memaksa penggantian template situs.
- Verify: browser dengan auth/API fixture khusus pengujian; pilih model, ubah viewport/tema, simpan draf sintetis dan muat ulang, bandingkan publik sebelum/sesudah. Larang request transaksi pada harness.
- Files maksimal lima: renderer/handler dari P2 bila perlu, label/help editor, serta harness browser kandidat. Jangan mengubah alur publish/receipt kecuali ditemukan regresi yang disebabkan perubahan ini.
- Depends: P2.

### P4 — Verifikasi dan Serahkan Preview

- Hasil: screenshot desktop dan ponsel, akses preview kandidat yang dapat ditinjau melalui host/app bila tersedia, serta laporan ringkas dan patch.
- Acceptance: seluruh success criteria spec diperiksa; batas simulasi jelas; source produksi dan konfigurasi aktif tidak berubah; hasil baru tidak diklaim tersedia di URL admin produksi sebelum deployment.
- Verify: viewport 375/390/768/1024/1440, landscape, zoom200%, keyboard, reduced motion, light/dark, no overflow, contrast4.5:1, kontrol44px, no pageerror baru. Jalankan build penuh hanya di kandidat.
- Files: screenshot/laporan/patch/harness di kandidat; perbaikan runtime bila diperlukan kembali ke slice terkait.
- Depends: P3.

### Checkpoint — Preview Siap untuk Review Manusia

Berikan cara memilih opsi, screenshot, hasil uji, dan status deployment secara jujur. Pengujian yang lulus tidak mengaktifkan desain publik. Publikasi membutuhkan persetujuan terpisah setelah preview ditinjau.

## Commands dan Verifikasi

Perintah dijalankan dari subdirektori kandidat yang sesuai, bukan checkout produksi:

```bash
# backend/
npm test -- test/repositoryUpdate.test.js

# frontend/; tambahkan file baru ke argumen setelah dibuat
npm run lint -- src/app/marketplace/proxy/ProxyCurve.js src/app/components/design/RepositoryProxy.js
npm run dev -- --hostname 127.0.0.1 --port 4367
npm run build

# root kandidat
git diff --check
git diff --stat
```

Harness browser menggunakan Chromium/Playwright yang sudah tersedia di host. Tidak menambah dependency frontend, tidak menjalankan migrasi, dan tidak menjalankan integration test yang membutuhkan database nyata. Uji kontrak menggunakan konfigurasi unit-test yang mengarahkan database ke alamat test yang tidak aktif.

## Risks dan Mitigasi

| Risiko | Mitigasi |
| --- | --- |
| HEAD frontend tidak memuat seluruh source yang sedang dipakai | Snapshot aktual; manifest; isolasi sebelum edit. |
| Opsi baru diterima backend tetapi tidak memiliki renderer | Jalur eksplisit `catalog_compare`; uji kontrak dan iframe. |
| Pemilihan proxy memaksa template seluruh situs | Opsi khusus proxy bekerja di Classic dan Studio; tidak mengubah `config.template`. |
| Preview membuat pesanan nyata | Gunakan konteks editor; intercept sebelum side effect; browser mencatat nol request order. |
| Data harga/satuan/promo berbeda antara dua renderer | Gunakan normalisasi dan handler aktif; fixture IP/GB/promo/stock. |
| Mode lama atau homepage ikut berubah karena CSS | CSS Modules scoped; uji pilihan inherit dan model lama; hash source di luar delta. |
| Preview aman tetapi belum terpasang di admin produksi | Nyatakan status kandidat dengan jelas; jangan mengklaim deployment atau melakukan publish otomatis. |

## Open Questions / Gate

Tidak ada detail produk yang masih menghalangi rencana. **Yang menunggu review adalah rencana dan rincian tugas di atas**, sesuai fase Plan/Tasks pada skill Spec-Driven Development yang diminta pengguna. Persetujuan mengizinkan implementasi kandidat dan penyiapan preview; belum mengizinkan deployment atau aktivasi desain publik.
