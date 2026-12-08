# Audit frontend NodeKPT dengan Modern Web Guidance

Audit 2 Desember 2026, waktu Asia/Bangkok. Prioritas tertinggi adalah navigasi keyboard yang masuk ke konten tersembunyi, pengelolaan fokus dialog, performa awal halaman mobile, pergeseran layout, dan pelabelan kontrol. Ada 10 kelompok temuan: 5 P1, 3 P2, dan 2 P3. Tidak ada masalah P0 yang terbukti dalam sampel ini.

Audit menggunakan Modern Web Guidance, lalu memeriksa kode, DOM dan accessibility tree, navigasi keyboard, tangkapan layar, axe-core, serta Lighthouse. Tidak ada perubahan aplikasi atau deployment dalam pekerjaan ini.

## Cakupan dan metode

| Pemeriksaan | Cakupan |
| --- | --- |
| Situs publik aktif | `https://nodekpt.com`: `/`, `/marketplace`, `/marketplace/proxy`, `/marketplace/bare-metal`, `/marketplace/dedicated`, `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/cart`, `/contact`, `/docs`, `/status` |
| Reflow | 12 halaman × lebar 320, 390, 768, 1440 CSS px; tinggi 844, atau 1000 pada 1440 px. Pemeriksaan landscape tambahan 844 × 390 pada katalog, status, login. |
| Bahasa | Audit utama bahasa Indonesia. Katalog dan register juga diperiksa pada bahasa Inggris di 320 px. |
| Aksesibilitas otomatis | 24 pemindaian axe-core 4.14.1, pada 390 dan 1440 px; aturan WCAG A/AA sampai 2.2 serta best practice. Setiap hasil tetap perlu ditafsirkan. |
| Keyboard | Tab pada katalog, status, login; accessibility tree menu tertutup; pembukaan dan penutupan dialog instal ulang dengan data uji. |
| Dashboard | `/buyer/vps`, `/seller/nodes`, `/admin/users` melalui frontend aktif di `http://127.0.0.1:3000`, masing-masing pada 320, 390, 768, 1024, 1440 px. Semua API browser memakai fixture; tidak memakai akun atau data pelanggan. |
| Performa | Lighthouse 13.6.0, Chromium 156.0.8078.4. Tiga navigasi beranda dengan browser baru, satu katalog, satu login. Emulasi mobile 412 × 823, DPR 1,75; throttling simulasi RTT 150 ms, throughput 1638,4 Kbps, CPU 4×. |
| Perlindungan pengujian | Semua request browser selain GET/HEAD/OPTIONS dicegat dan tidak diteruskan. Tidak ada pembelian, instal ulang, perubahan daya VM, perubahan akun, atau pengiriman formulir sungguhan. |

Semua 12 halaman publik memberi HTTP 200 dan tidak menghasilkan uncaught JavaScript exception dalam pengujian. Lebar halaman setelah stabil sesuai viewport pada semua 48 sampel publik dan 15 sampel dashboard. Pemeriksaan elemen publik juga tidak menemukan overflow keluar viewport yang tidak ditampung kontainer. Hasil ini tidak mencakup semua isi tabel, state kesalahan, atau kombinasi data dashboard.

Kode lokal memakai Next.js 16.4.6; BUILD_ID lokal `jurxNdhj-34ZKB5cpchSS`, Git HEAD `41d4574c5a5663fb6cf33e3319e36b8d1996268a`. Workspace memiliki banyak perubahan sebelum audit. Hasil browser menjadi bukti perilaku yang diamati; referensi kode menunjuk versi workspace saat audit dan tidak dianggap salinan pasti seluruh sumber build aktif.

## Prioritas perbaikan

P1 berarti hambatan penggunaan inti atau perlambatan besar yang layak didahulukan. P2 adalah masalah aksesibilitas dan semantik yang perlu masuk iterasi berikutnya. P3 adalah penyempurnaan terukur dengan dampak lebih kecil. Prioritas ini menilai dampak frontend, bukan tingkat kerentanan keamanan.

| ID | Prioritas | Masalah | Bukti utama |
| --- | --- | --- | --- |
| F01 | P1 | Menu mobile tertutup masih menerima fokus | Opacity 0, tanpa `inert`/`hidden`; Tab mencapai link Marketplace dan link lain yang tidak terlihat. |
| F02 | P1 | Fokus dialog instal ulang keluar ke halaman belakang | Saat dialog terbuka, fokus awal berada di body; 12 langkah Tab berikutnya seluruhnya di luar dialog. |
| F03 | P1 | Pemuatan dan eksekusi JavaScript mobile berat | Skor beranda 35–37; median LCP 6,4 detik, TBT 10,33 detik. Katalog skor 18 dan LCP 12,7 detik. |
| F04 | P1 | Layout mobile bergeser setelah render awal | CLS katalog 0,291 pada Lighthouse dan 0,284 pada pengulangan browser; status 0,332 dalam dua navigasi browser. |
| F05 | P1 | Kontrol filter dan kategori kontak tidak bernama | Empat slider CPU/RAM serta select urutan katalog tidak memiliki label programatis; select kategori kontak juga tidak bernama. |
| F06 | P2 | Kontras teks dan status belum memenuhi kebutuhan | Label login 4,34:1; stok tipis 3,55:1; badge Tersedia putih/oranye 2,85:1. |
| F07 | P2 | Landmark utama tidak konsisten | Tidak ada main pada login/register/forgot-password/cart; ada dua main bersarang pada status. |
| F08 | P2 | Kartu navigasi mengganti link native dengan article | `article role="link" tabindex="0"` tanpa href pada kartu mobile dan desktop; axe menandai role yang tidak diperbolehkan. |
| F09 | P3 | Sejumlah target mobile masih kurang nyaman | Link toko kartu sekitar 87 × 19,8 px; label Ingat saya sekitar 78 × 19,2 px. |
| F10 | P3 | Font global melalui CSS import lintas origin | Request fonts.googleapis.com diikuti font gstatic; homepage juga memakai font lokal next/font. |

### F01 Menu tertutup masih masuk urutan Tab

**Validasi:** buka `/marketplace` pada 390 px tanpa membuka hamburger, lalu tekan Tab. Fokus mencapai `.ps-panelLink` Marketplace dan berikutnya Proxy, Bare Metal, Dedicated Server, Winstalller, Install Hypervisor, dan seterusnya. Panel memiliki computed opacity `0`, `inert=false`, `hidden=false`, tanpa `aria-hidden`. Accessibility tree tetap menampilkan link-link panel. Perilaku yang sama teramati pada `/status`.

**Penyebab:** [PublicShell.js:182](/www/wwwroot/nodekpt.com/frontend/src/app/components/PublicShell.js:182) menyembunyikan panel dengan opacity dan pointer-events, sedangkan [PublicShell.js:315](/www/wwwroot/nodekpt.com/frontend/src/app/components/PublicShell.js:315) selalu merender kontennya. Pengguna keyboard kehilangan indikator posisi dan harus melewati kontrol tak terlihat. Pointer-events tidak mengeluarkan elemen dari urutan fokus.

**Perbaikan:** gunakan `hidden` atau `inert` saat panel tertutup; bila transisi diperlukan, sinkronkan state tertutup dan animasinya. Saat membuka, kelola fokus sesuai pola drawer; saat menutup, kembalikan ke pemicu. Menu dropdown desktop yang kini hanya memakai `:hover` juga perlu jalur keyboard saat komponen ini diperbaiki.

**Kriteria selesai:** tidak ada fokus atau node aksesibel dari panel tertutup; semua tujuan menu dapat dijangkau saat terbuka; Escape menutup dan memulihkan fokus. Bukti: [screenshot menu tertutup](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/closed-menu-keyboard.png), `focusDetails` dan `validation` pada results.json. Prinsip urutan fokus: [W3C Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html).

### F02 Dialog instal ulang tidak mengelola fokus

**Validasi dengan fixture:** `/buyer/vps` → Aksi server → Install ulang. Dialog terlihat dan memiliki `role=dialog` serta `aria-modal=true`, tetapi fokus berada di body. Dua belas Tab berikutnya mencapai Utama, logo, Notifikasi, Mode gelap, Bahasa, avatar, Katalog, Keranjang, pencarian, Deploy VPS, hostname, dan Salin IP di belakang dialog. Escape menutup dialog; fokus tidak kembali ke pemicu aksi server. Tidak ada operasi instal ulang dikirim.

**Penyebab:** [ReinstallModal.js:351](/www/wwwroot/nodekpt.com/frontend/src/app/components/ReinstallModal.js:351) memasang Escape dan semantik ARIA tanpa pemindahan fokus, pembatasan fokus, atau penonaktifan latar. `aria-modal` tidak menerapkan perilaku modal.

**Perbaikan:** gunakan dialog native yang dibuka dengan `showModal()`, atau sesuaikan helper modal proyek yang sudah dipakai komponen lain. Pertahankan kebijakan mencegah penutupan saat operasi berlangsung. [SellerVmDialog.js:8](/www/wwwroot/nodekpt.com/frontend/src/app/components/SellerVmDialog.js:8) sudah memakai showModal; [mobileLayers.js:37](/www/wwwroot/nodekpt.com/frontend/src/app/lib/mobileLayers.js:37) memiliki mekanisme pengelolaan fokus dan inert.

**Kriteria selesai:** fokus masuk ke dialog saat dibuka, Tab/Shift+Tab tetap di dalamnya, latar tidak dapat dioperasikan, dan fokus kembali ke kontrol yang masih ada setelah tutup. Sesuai [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Bukti: `modal` pada results.json dan [screenshot dialog](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/reinstall-modal.png).

### F03 Performa awal mobile terlalu berat

| Navigasi Lighthouse | Skor performa | LCP | TBT | CLS | Total transfer |
| --- | --- | --- | --- | --- | --- |
| Beranda 1 | 37 | 6,4 dtk | 9.430 ms | 0,001 | 2.483 KiB |
| Beranda 2 | 35 | 6,4 dtk | 15.410 ms | 0,001 | 2.483 KiB |
| Beranda 3 | 36 | 6,5 dtk | 10.330 ms | 0,001 | 2.484 KiB |
| Katalog | 18 | 12,7 dtk | 9.180 ms | 0,291 | 1.632 KiB |
| Login | 55 | 2,5 dtk | 12.290 ms | 0,041 | 716 KiB |

Angka adalah hasil lab dengan throttling yang tercantum di atas. TBT bukan INP dan tidak menyatakan latensi pengguna nyata. Beranda diuji berulang untuk memastikan masalah bukan hanya satu navigasi. Dua halaman lain baru memiliki satu sampel Lighthouse.

Ada beberapa sumber beban yang terverifikasi:

- **Payload terjemahan global besar.** Root layout mengambil seluruh pesan, hanya mengecualikan lima namespace, lalu mengirim sisanya melalui provider: [layout.js:163](/www/wwwroot/nodekpt.com/frontend/src/app/layout.js:163), [clientNamespaces.js:14](/www/wwwroot/nodekpt.com/frontend/src/app/lib/clientNamespaces.js:14). Objek hasil filter bahasa Indonesia berisi 151 namespace, sekitar 507 KiB sebelum serialisasi Flight, termasuk financeCenter dan sellerNodes. HTML login terdekompresi sekitar 586 KiB dengan 579 KiB inline script; beranda sekitar 1.245 KiB dengan 783 KiB inline script. Ini ukuran terdekompresi, bukan transfer jaringan.
- **Katalog desktop ikut dimuat pada mobile.** Saat 390 px, gambar Ryusan desktop yang tersembunyi sudah memiliki naturalWidth dan selesai diunduh. [RyusanCard.js:22](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/repository/cards/RyusanCard.js:22) tidak menetapkan lazy loading; markup katalog desktop dan mobile hadir bersamaan. Sebagian request gambar tercatat sebagai `link`, konsisten dengan preload yang terlihat di resource timing. Menyembunyikan dengan CSS tidak membatalkan unduhan.
- **Gambar terlalu besar untuk tampilannya.** Gambar pertama berukuran 1279 × 800, sekitar 135 KiB; gambar proxy 1280 × 800, sekitar 78 KiB, tanpa srcset. Lighthouse memperkirakan penghematan gambar sekitar 695 KiB pada beranda dan 434 KiB pada katalog. [MobileBentoCard.js:22](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/repository/mobile/MobileBentoCard.js:22) selalu memakai loading lazy, termasuk kartu di viewport awal. Kandidat LCP yang teramati adalah gambar kartu; prioritasnya belum high. CSS aspect-ratio sudah menyediakan ruang gambar, sehingga absennya atribut dimensi tidak dilaporkan sebagai penyebab CLS.
- **Eksekusi main thread dan pihak ketiga signifikan.** Run beranda ketiga mencatat sekitar 6,37 detik waktu CPU untuk chunk React utama, termasuk scripting 5,76 detik. Pada run pertama, dua script Meta mencatat sekitar 3,3 detik CPU gabungan. Keduanya menunjukkan area profiling; angka ini tidak membuktikan satu fungsi tertentu sebagai penyebab tunggal. `useNow` pada [PromoBits.js:23](/www/wwwroot/nodekpt.com/frontend/src/app/components/promo/PromoBits.js:23) memicu pembaruan setiap detik di katalog; biaya rerender-nya perlu diisolasi dengan profiler sebelum refactor.

**Urutan perbaikan:** batasi namespace client sesuai layout/route; hentikan eager loading gambar dari presentasi tersembunyi; sediakan ukuran gambar responsif dan prioritaskan hanya kandidat LCP; profilkan hydration, timer katalog, dan analytics sebelum menambah memoization atau code splitting. Pemisahan pesan adalah optimasi payload, bukan temuan kebocoran rahasia.

**Kriteria selesai:** ulangi sedikitnya tiga cold navigation dengan konfigurasi yang sama, bandingkan median LCP/TBT dan transfer; tetapkan target lab LCP ≤2,5 detik dan CLS ≤0,1 sebagai sasaran awal. Untuk penilaian pengguna nyata, ukur LCP/INP/CLS p75 melalui data lapangan. Ambang baik dan cara menilainya mengikuti [Web Vitals](https://web.dev/articles/vitals); strategi gambar mengikuti [Optimize LCP](https://web.dev/articles/optimize-lcp).

### F04 Layout mobile bergeser selama pemuatan

Katalog memiliki CLS 0,285 pada kunjungan awal dan 0,284 pada pengulangan dengan sumber pergeseran dicatat. Blok `.mp-results` berpindah dari x=301, lebar 89 px ke x=1, lebar 388 px sekitar 1,9 detik setelah navigasi. Lighthouse mengukur 0,291. Kode memulai grid dua kolom dengan inline style di [marketplace/page.js:625](/www/wwwroot/nodekpt.com/frontend/src/app/marketplace/page.js:625), lalu menimpanya menjadi satu kolom lewat style jsx di [marketplace/page.js:1056](/www/wwwroot/nodekpt.com/frontend/src/app/marketplace/page.js:1056). Pergantian dua kolom ke satu kolom teramati; waktu pemasangan CSS adalah diagnosis yang perlu diperiksa saat perbaikan.

`/status` konsisten menghasilkan CLS 0,332 ketika konten komponen hasil API menggantikan state awal. Daftar komponen dan konten di bawahnya berpindah. Login juga sempat menghasilkan CLS 0,261–0,280 pada navigasi browser biasa, tetapi hanya 0,041 di Lighthouse; nilainya bergantung waktu pemuatan, sehingga jangan mengklaim kegagalan konstan dari satu angka login.

**Perbaikan:** jadikan aturan layout mobile tersedia pada render pertama melalui stylesheet yang dikirim sejak awal; sediakan skeleton/ruang yang mendekati ukuran daftar status dan area login dinamis. Jangan menutupi masalah dengan overflow hidden.

**Kriteria selesai:** tidak ada render awal katalog dua kolom pada 320/390 px; ulangi pengamatan layout shift tanpa interaksi dengan CLS ≤0,1. Sumber pergeseran ada di `validation` pada results.json. Halaman yang sudah tidak melebar setelah stabil tetap dapat memiliki pergeseran layout saat memuat.

### F05 Label form belum terhubung

Axe dan DOM mengonfirmasi select urutan katalog tanpa label pada mobile/desktop, empat range input CPU minimum/maksimum dan RAM minimum/maksimum tanpa nama pada desktop, serta select kategori di halaman kontak tanpa nama pada kedua ukuran. Label visual pada kontak adalah saudara kontrol tanpa htmlFor/id; placeholder pada input lain bukan pengganti label persisten.

Lokasi: [marketplace/page.js:660](/www/wwwroot/nodekpt.com/frontend/src/app/marketplace/page.js:660), [MarketplaceFilters.js:736](/www/wwwroot/nodekpt.com/frontend/src/app/components/MarketplaceFilters.js:736), [contact/page.js:250](/www/wwwroot/nodekpt.com/frontend/src/app/contact/page.js:250), [contact/page.js:394](/www/wwwroot/nodekpt.com/frontend/src/app/contact/page.js:394).

**Perbaikan:** hubungkan label dan kontrol melalui id/htmlFor. Beri nama berbeda untuk tiap batas slider serta unitnya, misalnya CPU minimum dan RAM maksimum; tambahkan aria-valuetext bila nilai visual mengandung unit. Terapkan relasi label pada seluruh helper Field kontak.

**Kriteria selesai:** semua kontrol memiliki nama yang menjelaskan tujuannya di accessibility tree; label yang terlihat memfokuskan kontrol; axe label/select-name selesai pada bagian tersebut. Rujukan: [W3C Labeling Controls](https://www.w3.org/WAI/tutorials/forms/labels/).

### F06 Kontras teks dan status

Contoh terukur yang cocok dengan computed color dan kode:

| Elemen | Warna teks / latar | Rasio |
| --- | --- | --- |
| Label Email/Password dan teks bantuan login | `#64748b` / `#f1f5f9` | 4,34:1 |
| Stok tipis Sisa 4 pada kartu mobile | `#ea580c` / `#ffffff` | 3,55:1 |
| Harga sebelum diskon | `#94a3b8` / `#ffffff` | 2,56:1 |
| Badge Tersedia katalog desktop | `#ffffff` / `#ff6b00` | 2,85:1 |
| Info layanan pada kartu desktop | `#009966` / `#ffffff` | 3,65:1 |

Ini teks berukuran kecil dan tidak masuk pengecualian large text. Ambang teks normal adalah 4,5:1 menurut [W3C Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Raw scan juga memiliki contoh mendekati batas 4,49:1; prioritas tidak ditentukan oleh kasus batas itu saja.

**Perbaikan:** perbaiki token pada konteks latarnya, termasuk [auth.module.css:277](/www/wwwroot/nodekpt.com/frontend/src/app/auth/auth.module.css:277) dan [MobileBentoCard.module.css:5](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/repository/mobile/MobileBentoCard.module.css:5), lalu periksa badge/card theme yang aktif. Hindari penggantian satu token global tanpa memeriksa seluruh latar.

**Kriteria selesai:** teks normal ≥4,5:1; teks besar yang memenuhi definisinya ≥3:1. Ulangi pengukuran light dan dark sebelum menyatakan perbaikan lintas tema. Audit kontras menyeluruh kali ini hanya mencakup light theme aktif.

### F07 Landmark utama tidak konsisten

Login, register, forgot-password, dan cart tidak memiliki main. `/status` memiliki main dari PublicShell dan main lagi dari halaman status. [AuthShell.js:24](/www/wwwroot/nodekpt.com/frontend/src/app/components/AuthShell.js:24), [PublicShell.js:358](/www/wwwroot/nodekpt.com/frontend/src/app/components/PublicShell.js:358), [status/page.js:69](/www/wwwroot/nodekpt.com/frontend/src/app/status/page.js:69). Tidak ada skip link pada tiga halaman yang diuji keyboard.

**Perbaikan:** tetapkan pemilik satu main pada shell atau halaman; ubah pembungkus turunannya menjadi section/div sesuai tujuan. Sediakan cara melewati navigasi berulang untuk keyboard. Ketiadaan skip link sendiri tidak dihitung otomatis sebagai pelanggaran WCAG, karena mekanisme alternatif perlu dinilai.

**Kriteria selesai:** satu main yang bermakna per halaman, tanpa main bersarang; lompat ke konten berfungsi dan fokus terlihat. Heading ganda pada DOM beranda berasal dari presentasi mobile/desktop; hanya satu h1 terlihat pada tiap viewport, sehingga tidak dilaporkan sebagai dua judul utama aktif.

### F08 Semantik navigasi kartu

Pada tema aktif, beranda merender 32 article role link yang terlihat pada masing-masing presentasi; katalog merender 12. [MobileCatalog.js:36](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/MobileCatalog.js:36) dan [RepositoryCatalog.js:70](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/RepositoryCatalog.js:70) memasang role link dan tabindex pada article tanpa href. Handler Enter memang ada; temuan ini bukan klaim bahwa seluruh kartu tidak dapat dipakai keyboard.

**Perbaikan:** pertahankan article sebagai wadah konten, lalu gunakan Link/a href sebagai kontrol navigasi yang sebenarnya. Letakkan link toko dan tombol lain sebagai saudara yang tidak menghasilkan anchor bersarang. Ini juga menyediakan perilaku link bawaan seperti menyalin alamat dan membuka tab baru.

**Kriteria selesai:** navigasi memiliki href dan nama yang sesuai judul; Enter bekerja; aksi toko/order tetap terpisah; tidak ada role link yang tidak diperbolehkan pada article. `label-content-name-mismatch` pada seluruh isi kartu tidak dihitung sebagai puluhan temuan tambahan: perlu membedakan label judul dari metadata, harga, dan status di dalam kartu.

### F09 Kenyamanan target sentuh

Link toko pada kartu mobile berukuran sekitar 87 × 19,8 px; label Ingat saya pada login sekitar 78 × 19,2 px meskipun checkbox visualnya 14 × 14 px. Keduanya kecil untuk sentuhan. [MobileBentoCard.module.css:29](/www/wwwroot/nodekpt.com/frontend/src/app/components/design/repository/mobile/MobileBentoCard.module.css:29), [auth.module.css:360](/www/wwwroot/nodekpt.com/frontend/src/app/auth/auth.module.css:360).

**Perbaikan:** perluas area aktif melalui padding/min-block-size dan jarak antarkontrol. Sasaran UX sentuhan 44 px; persyaratan minimum AA adalah 24 px atau salah satu pengecualian termasuk jarak, ekuivalensi, dan inline. Jangan menyamakan semua kontrol di bawah 44 px dengan kegagalan AA. [W3C Target Size Minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).

**Validasi false positive:** dua checkbox login sama-sama ditandai scanner, tetapi label Ingat email berukuran 350 × 67,5 px dan memperluas target klik. Titik grafik proxy memiliki area pseudo-element computed 44 × 44 px walau ikon visual 14 px; temuan otomatis target-size pada titik tersebut tidak dipromosikan sebagai kegagalan ukuran. Tumpang tindih target titik grafik masih perlu evaluasi tersendiri bila keluhan penggunaan muncul.

### F10 Rantai font global

[globals.css:6](/www/wwwroot/nodekpt.com/frontend/src/app/globals.css:6) mengimpor Inter dan JetBrains Mono dari Google Fonts melalui CSS import. Network Lighthouse beranda mengonfirmasi stylesheet Google diikuti dua font gstatic, sekitar 47 dan 31 KiB. Jalur ini menambah ketergantungan jaringan sebelum font siap; font display beranda sendiri sudah memakai next/font.

**Perbaikan:** konsolidasikan font yang benar-benar dipakai, gunakan hosting lokal/next/font untuk menghindari rantai CSS import, pilih subset/weight yang diperlukan. Jangan preload semua font.

**Kriteria selesai:** font kritis ditemukan sejak awal tanpa CSS import lintas origin, fallback tetap terbaca, dan perubahan tidak meningkatkan CLS.

## Batasan dan hasil yang tidak dijadikan temuan

- Ini audit sampel, bukan sertifikasi WCAG atau pengujian seluruh frontend. Safari/iOS nyata, Firefox, screen reader nyata, keyboard layar, notch/safe-area, pinch zoom, dan skala teks OS belum diuji. Reflow 320 px mencakup ukuran layout yang setara 1280 px pada zoom 400%; tidak membuktikan seluruh perilaku zoom perangkat. [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).
- Dashboard memakai satu VPS fixture dan daftar node/user kosong. Hasilnya memvalidasi shell serta dialog yang disebutkan; isi tabel besar, keuangan, error API, semua role permission, dan seluruh aksi operasional tidak dicakup.
- Request wishlist/auth yang mengembalikan 401 pada sesi anonim tidak dihitung sebagai kerusakan frontend. Semua request non-GET dicegat, termasuk telemetry/refresh sesi; layanan yang memerlukan respons asli tersebut berada di luar cakupan.
- Hasil CLS browser diambil sebelum pengubahan viewport dan navigasi keyboard. Jumlah layout shift non-interaksi dilaporkan untuk navigasi singkat tersebut; pengukuran Lighthouse disajikan terpisah. Keduanya bukan distribusi p75 pengguna.
- Skeleton/placeholder gambar pada full-page screenshot dapat berasal dari lazy loading sebelum scroll, sehingga tidak diklaim sebagai gambar rusak. CSS aspect-ratio sudah menjaga ruang thumbnail. Reduced-motion global dan viewport tanpa pembatasan zoom sudah ada; tidak diusulkan penulisan ulang tanpa bukti kebutuhan.
- Tidak dijalankan legacy-scan karena permintaan ini audit frontend terarah. Panduan yang diambil: responsive design, form-factor adaptation, responsive table, accessibility, forms, performance, HTML, CSS, JavaScript. Feature modern tidak wajib ditambahkan hanya karena tersedia.

## Urutan pelaksanaan yang disarankan

1. Perbaiki F01, F02, F05 pada komponen bersama; verifikasi keyboard dan accessibility tree pada mobile/desktop.
2. Perbaiki F03 dan F04; bandingkan tiga run lab sebelum/sesudah serta CLS sumbernya. Pisahkan data lapangan dari lab.
3. Perbaiki F06–F08; uji kontras, landmark, dan navigasi kartu pada dua bahasa serta light/dark.
4. Selesaikan F09–F10 dan lanjutkan pengujian perangkat nyata serta tabel dashboard berisi data representatif.

## Bukti yang disimpan

[results.json](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/results.json) menyimpan 48 pengamatan viewport publik, contoh temuan axe, resource timing, tiga shell dashboard, modal fixture, sumber CLS, keyboard, dan computed target. Hasil axe diringkas per aturan; jumlahnya tidak dianggap jumlah masalah independen.

Laporan Lighthouse lengkap yang dipertahankan: [beranda run 3](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/lighthouse-home-3.json), [katalog](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/lighthouse-catalog.json), [login](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/lighthouse-login.json). [SHA256.json](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-02-frontend/evidence/SHA256.json) memuat checksum bukti. Semua run awal dan skrip pengujian sementara berada di `/tmp/nodekpt-frontend-audit-20261202/`; dependensi audit dipasang di sana, tidak di package aplikasi.
