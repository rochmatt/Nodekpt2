# Perbaikan frontend NodeKPT

Verifikasi 3 Desember 2026, Asia/Bangkok. Perubahan diterapkan pada sumber workspace dan dibangun sebagai kandidat produksi terpisah. Build tersebut kemudian dipublikasikan pada 3 Desember 2026 pukul 07:31 UTC+7 setelah instruksi pengguna. Lihat [catatan publikasi dan verifikasi produksi](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/DEPLOYMENT.md).

Pekerjaan mengikuti Modern Web Guidance, ui-ux-pro-max, ui-styling, dan frontend-ui-engineering. Desain, CSS Modules, dua bahasa, dan tema yang tersedia dipertahankan. Tidak ada migrasi pustaka UI atau perubahan backend, database, akun, maupun VM.

## Perubahan dan status temuan

| Audit | Hasil implementasi | Status |
| --- | --- | --- |
| F01, P1 | Menu tertutup memakai inert; fokus masuk saat dibuka dan kembali ke hamburger setelah Escape. Dropdown desktop mendukung focus-within. | Terverifikasi pada kandidat |
| F02, P1 | Dialog instal ulang native showModal, penutupan sebelum unmount, fokus kembali ke pemicu aksi server yang tetap ada. | Terverifikasi dengan fixture; operasi instal ulang tidak dijalankan |
| F03, P1 | Pesan publik dipisah dari portal, gambar lokal responsif dengan next/image, gambar desktop tersembunyi lazy, dua gambar awal Bento eager, hanya pertama high. Timer katalog hanya aktif bila ada promo. | Payload membaik; eksekusi JavaScript masih memerlukan tindak lanjut |
| F04, P1 | Grid dan visibilitas filter mobile tersedia pada CSS awal, status menyediakan ruang loading/hasil. | Verifikasi pengulangan tercantum di bawah |
| F05, P1 | Label programatis untuk urutan, batas CPU/RAM, RAM/disk bare metal, serta seluruh kontrol helper Field kontak. | Terverifikasi |
| F06, P2 | Token teks, tautan, badge, stok, dan harga diperbaiki untuk latar light/dark yang diuji. | Tidak ada pelanggaran contrast yang dipastikan axe dalam sampel; sebagian hasil tetap perlu penilaian manual |
| F07, P2 | Satu main per halaman auth/cart/status, skip link ke konten publik, hierarchy heading disesuaikan. | Terverifikasi pada halaman sampel |
| F08, P2 | Kartu katalog menggunakan link href native; link toko dan tombol order tetap dapat disentuh sendiri. Prefetch detail produk dinonaktifkan. | Terverifikasi pada presentasi katalog aktif |
| F09, P3 | Target toko, order, Ingat saya, dan tutup dialog diperbesar; dialog menyediakan tombol tutup 44×44 px. | Terverifikasi |
| F10, P3 | CSS import Google Fonts dihapus, font global dilayani next/font; mono tidak dipreload. | Terverifikasi pada build dan request browser |

Pesan JSON publik UTF-8 sebelum serialisasi Flight turun dari 518.649 menjadi 202.267 byte untuk Indonesia dan 511.920 menjadi 201.072 byte untuk Inggris (sekitar 61%). Ini ukuran objek, bukan transfer jaringan. Layout buyer/seller/admin menyediakan pesan portal lewat provider server tersendiri. Navigasi client dari halaman publik menuju buyer juga diuji.

## Metode dan batas penerapan

Kandidat di `/root/nodekpt-releases/20261203-frontend-audit-fixes/frontend` dibuat dari sumber release aktif ditambah patch khusus pekerjaan ini. Workspace sudah memiliki perubahan lain sebelum audit; perubahan tersebut tidak dikembalikan, di-stage, atau di-commit. Empat file kandidat berbeda byte dari workspace karena baseline release aktif berbeda: dua berkas pesan mempunyai isi JSON setara tetapi urutan berbeda; globals.css dan mobile-catalog.module.css mempertahankan perubahan baseline masing-masing. Hash sumber dan patch disimpan sebagai bukti.

Build menggunakan Next.js 16.4.6/Turbopack dengan worker terbatas karena memori host. Pada fase uji kandidat, build tidak mengganti `.next` produksi; pergantian atomik dan penyesuaian Nginx berikutnya dicatat pada catatan publikasi. Semua request browser selain GET/HEAD/OPTIONS dicegat. Pengujian portal menggunakan data BUYER dan satu VPS fixture; CAPTCHA lokal dinonaktifkan melalui fixture karena domain-bound challenge bukan bagian uji UI ini. Tidak ada pengujian operasi VM, pembayaran, pengiriman kontak, atau autentikasi sungguhan.

Regresi UI berulang menggunakan salinan respons JSON publik HTTP 200 yang ditangkap sebelumnya untuk menghindari kuota API bersama. Audit publik dan Lighthouse memakai endpoint baca langsung. Status gagal memakai respons 503 fixture. Angka lab bukan data pengguna nyata, TBT bukan INP, dan skor tidak menyatakan kepatuhan aksesibilitas menyeluruh.

## Validasi

- Build kandidat produksi berhasil.
- 124 pemeriksaan browser pada build final lulus: 31 untuk masing-masing Indonesia/light, Indonesia/dark, Inggris/light, dan Inggris/dark. Mencakup reflow 320/390/768/1024/1440 px, filter sebelum hydration, fokus menu/dialog, navigasi client menuju portal, tap toko/order, label dan landmark. Tidak ada uncaught exception dalam matrix fixture ini. Keempat pemindaian WCAG dialog tidak menemukan pelanggaran atau hasil incomplete.
- 32 unit test terkait namespace pesan, shell mobile, instal ulang, dan kontak lulus.
- Lint diferensial: 0 error baru; 6 error baseline masih ada pada sumber yang sudah bermasalah sebelum pekerjaan ini.
- Audit publik axe-core 4.14.1 mencakup 12 halaman × 390/1440 px × pasangan Indonesia/light dan Inggris/dark: 48 pemindaian. Pemindaian publik dan uji varian tombol order berasal dari kandidat sebelum penyesuaian terakhir CSS awal, eager gambar kedua, prefetch, dan guard timer. Aturan warna/label/landmark/role yang diperiksa tidak diubah oleh penyesuaian tersebut; matrix browser 124 pemeriksaan memakai build final. Tidak ada pelanggaran label, landmark, role kartu, atau contrast yang dipastikan dalam hasil tersebut. Ada hasil incomplete, sehingga bukan klaim seluruh kontras lulus.
- Peringatan target-size pada titik grafik proxy tetap merupakan false positive ukuran visual: pseudo-element area klik sudah 44×44 px, seperti divalidasi audit awal. Tumpang tindih titik belum diuji sebagai evaluasi UX tersendiri.
- Empat peringatan best-practice image-redundant-alt pada bare metal desktop Inggris/dark tersisa: alt gambar bendera mengulang label negara di sampingnya. Tinjau apakah bendera dapat diberi alt kosong pada konteks tersebut. Ini tidak diperlakukan sebagai pelanggaran WCAG AA.
- Review independen sumber menutup temuan overlay klik dan lifecycle dialog; review delta terakhir tidak menemukan regresi correctness.

## Performa lab pada build final

Lighthouse 13.6.0, Chromium 156, mobile 412×823, DPR 1,75, simulasi RTT 150 ms, throughput 1.638,4 Kbps dan CPU 4×. Setiap navigasi memakai browser baru; urutannya sebelum/sesudah bergantian. Endpoint baca sama, request tulis dicegat. Pengujian berjalan pada host bersama dengan memori terbatas; variasi antar-run tetap perlu dilihat.

| Beranda, median tiga run per versi | Sebelum | Kandidat |
| --- | ---: | ---: |
| Skor performa | 38 | 49 |
| FCP | 2,95 dtk | 2,21 dtk |
| LCP | 7,49 dtk | 4,96 dtk |
| TBT | 10.694 ms | 6.742 ms |
| CLS | 0,0012 | 0 |
| Total transfer | 2.483 KiB | 1.198 KiB |

Transfer beranda berkurang sekitar 52%, LCP sekitar 34%. TBT sebelum berkisar 4.117–10.915 ms dan kandidat 5.784–9.701 ms; median membaik tetapi rentang saling bertumpang tindih. Ini tidak membuktikan efek setiap perubahan secara terpisah. LCP dan TBT tetap memerlukan optimasi, sehingga F03 tidak dinyatakan selesai seluruhnya.

| Katalog, median tiga run per versi | Sebelum | Kandidat |
| --- | ---: | ---: |
| Skor performa | 20 | 39 |
| FCP | 2,67 dtk | 1,73 dtk |
| LCP | 12,90 dtk | 12,05 dtk |
| TBT | 7.066 ms | 7.958 ms |
| CLS | 0,2913 | 0,0026 |
| Total transfer | 1.606 KiB | 1.109 KiB |

Transfer katalog turun sekitar 31%, dan CLS konsisten di bawah 0,003. Median TBT katalog justru meningkat sekitar 13%: 7.066 → 7.958 ms. Rentang sebelum 5.681–10.649 ms dan kandidat 6.792–8.169 ms masih bertumpang tindih. Hasil ini tidak membuktikan regresi CPU yang konsisten, tetapi juga belum membuktikan perbaikan waktu eksekusi katalog. Biaya mount/hydration dan scheduling perlu diprofilkan lagi; jangan mengatribusikan selisih secara pasti ke analytics atau komponen gambar tanpa trace yang sesuai.

Dua belas laporan lengkap tersimpan dalam gzip, beserta [median metrik](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/performance/medians.json) dan [hasil tiap run](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/performance/performance-results.json). Kuota API bersama sempat habis menjelang run terakhir; runner menunggu reset otomatis tanpa mengubah batas API.

## Stabilitas tampilan

| Pengujian berulang (median tiga navigasi) | Sebelum | Kandidat |
| --- | ---: | ---: |
| Katalog, viewport 412×823, CPU 4×, seluruh JavaScript ditunda 600 ms | CLS 0,300776 | CLS 0,002507 |
| Status, viewport 390×844, respons status ditunda 500 ms | CLS 0,044333 | CLS 0,001079 |

CLS dihitung sebagai jendela sesi terburuk (maksimal 5 detik, jeda maksimal 1 detik), tanpa pergeseran setelah input. Pengujian katalog memakai respons JSON publik tersimpan agar pengulangan menerima data identik; stylesheet tidak ditunda. Ini pengujian regresi geometri, terpisah dari Lighthouse. Tanpa JavaScript, mobile 390 px menampilkan tombol filter dan menyembunyikan sidebar; desktop 1440 px menampilkan sidebar. Perbaikan ini menutup flash filter desktop yang sempat muncul pada build antara.

Tangkapan layar akhir Lighthouse memperlihatkan tata letak yang diuji: [beranda sebelum](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/home-before.jpeg), [beranda kandidat](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/home-after.jpeg), [katalog sebelum](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/catalog-before.jpeg), dan [katalog kandidat](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/catalog-after.jpeg). Screenshot akhir memperlihatkan tampilan setelah stabil; metrik CLS tetap diperlukan untuk menilai proses pemuatannya.

## Prioritas tersisa

1. **P1 — biaya JavaScript awal:** profil hydration dan pohon desktop/mobile yang dirender bersamaan, lalu pisahkan komponen berat bila terbukti menghemat CPU. Gambar LCP katalog baru ditemukan setelah feed dimuat oleh client; evaluasi menyajikan batch awal dari server. Evaluasi penjadwalan analytics berdasarkan trace dan persetujuan produk; jangan menganggap pengurangan byte otomatis memperbaiki TBT.
2. **P2 — cakupan perangkat nyata:** uji Safari/iOS, Firefox, screen reader, zoom serta tabel dashboard dengan data representatif. Chromium dan fixture tidak membuktikan seluruh jalur pengguna.
3. **P3 — konten dan titik grafik:** tinjau alt bendera yang mengulang label negara serta kenyamanan titik grafik rapat. Bereskan 6 error lint lama sebagai pekerjaan terpisah agar batas verifikasi lebih jelas.

## Reproduksi dan bukti

Dari direktori frontend, unit test dijalankan dengan:

```sh
node --test tests/client-message-scopes.test.mjs tests/mobile-shell.test.cjs tests/reinstall-form.test.mjs tests/site-contact.test.mjs
```

Regresi browser dijalankan pada server kandidat lokal port 3259; ulangi untuk pasangan id/light, id/dark, en/light, en/dark:

```sh
QA_BASE_URL=http://127.0.0.1:3259 QA_LOCALE=id QA_THEME=light node tests/frontend-audit-fixes.browser.cjs
```

Runner menolak host nonlokal dan mencegat request tulis. Playwright dan axe berada dalam tooling audit sementara; QA_PLAYWRIGHT_MODULE dan QA_AXE_SCRIPT dapat menunjuk instalasi penguji. QA_PUBLIC_CACHE dapat menunjuk salinan respons publik HTTP 200; tanpa cache, runner menangkap respons baca baru. Kuota API produksi tetap berlaku dan tidak diubah untuk pengujian.

Bukti mencakup log build/unit/lint, empat hasil regresi browser, 48 hasil axe publik, pengamatan CLS beserta sumber pergeseran, patch khusus pekerjaan, identitas build, hash sumber, dan checksum artefak. Dependensi penguji tidak ditambahkan ke package aplikasi.

Tautan bukti: [build](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/build.log), [unit test](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/unit-tests.log), [lint](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/lint-results.json), [regresi Indonesia/light](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/browser/regressions-id-light.json), [regresi Inggris/dark](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/browser/regressions-en-dark.json), [CLS katalog](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/catalog-stability.json), [patch](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/task.patch), [hash sumber](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/source-hashes.json), dan [checksum bukti](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/SHA256.json).


## Panduan yang digunakan

Native dialog, CSS awal yang stabil, dan prioritas gambar mengikuti Modern Web Guidance. Rujukan pendukung: [pola dialog W3C](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), [label kontrol W3C](https://www.w3.org/WAI/tutorials/forms/labels/), [ukuran target W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), [kontras minimum W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), serta [provider pesan server/client next-intl](https://next-intl.dev/docs/environments/server-client-components). Implementasi Next.js juga dicocokkan dengan dokumentasi bundel versi terpasang untuk Image, Font, Link dan batas server/client.
