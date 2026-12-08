# Publikasi perbaikan frontend NodeKPT

Build `V23KjYaWagM9bnJUsef85` aktif di https://nodekpt.com pada 3 Desember 2026 pukul 07:31:06 UTC+7. Pemeriksaan akhir selesai pukul 07:32:45 UTC+7. Release: `/root/nodekpt-releases/20261203-frontend-audit-fixes/frontend`.

Publikasi menggunakan build kandidat yang sudah diuji. Hash 50 sumber/pesan tetap cocok, tanpa membangun ulang atau memasukkan perubahan workspace lain. Symlink `.next` diganti atomik lalu hanya proses PM2 `nodekpt-frontend` yang direload. Sebanyak 246 aset statis build lama dipertahankan agar tab yang masih memakai HTML lama tetap mendapat chunk-nya. Konfigurasi startup PM2 tersimpan tetap memakai resolver release yang sama; pergantian symlink bertahan setelah restart.

## Masalah yang ditemukan dan ditutup saat publikasi

Aktivasi pertama dipulihkan ke build lama setelah browser publik menemukan 404 pada gambar hasil optimasi. Request yang sama memberi 200 pada port Next langsung tetapi 404 melalui origin Nginx dan domain publik. Penyebabnya terkonfirmasi pada `/www/server/panel/vhost/nginx/extension/nodekpt.com/00-incident-security.conf`: endpoint `/_next/image` sebelumnya ditutup karena tidak digunakan aplikasi.

Nginx diperbarui secara terbatas untuk menerima GET/HEAD optimizer dengan kontrak persis:

- `/api/uploads/packages/<32 hex>.(webp|png|jpg|jpeg)`;
- `/api/uploads/site-design/<UUID>.webp` untuk kategori kustom;
- `/design/<nama>.(webp|png|jpg|jpeg)`;
- lebar yang tercantum pada ukuran default Next dan kualitas `75`, dengan urutan query yang dihasilkan komponen.

URL remote, path lokal lain, SVG, traversal, encoding ganda, ukuran/kualitas lain, serta parameter tambahan tetap ditolak. Guard incident dan Server Actions dipertahankan. `nginx -t` lulus sebelum graceful reload. Review independen menemukan kebutuhan cabang upload Site Design, lalu mengonfirmasi perbaikannya. [Dokumentasi proxy Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) dan [semantik GET/HEAD](https://nginx.org/en/docs/http/ngx_http_core_module.html#limit_except) menjadi rujukan konfigurasi.

Setelah jalur gambar lulus uji, build kandidat yang sama dipublikasikan ulang. Tidak ada perubahan backend, database, akun atau VM.

## Hasil verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| Halaman publik | 12/12 HTTP 200 dengan penanda build baru |
| Aset JS/CSS beranda | 25/25 HTTP 200; contoh aset build lama juga 200 |
| Browser domain publik | 15/15 lulus, tanpa uncaught exception atau kegagalan aset Next |
| Browser pada proses produksi | 62/62 lulus, Indonesia/light dan Inggris/dark pada build yang sama; meliputi menu, label, reflow, link produk/toko dan modal instal ulang fixture |
| Jalur gambar | 14/14 lulus: gambar produk, fallback dan kategori kustom 200 melalui origin serta publik; delapan query negatif tetap 404 |
| Proses dan log | Seluruh 33 PM2 online; PID selain frontend tidak berubah; 0 byte tambahan pada log error frontend selama pemeriksaan |
| Konsistensi sumber | 50 hash kandidat cocok dengan snapshot yang direview |

Semua request tulis browser dicegat. Pengujian instal ulang memakai VPS fixture dan tidak menjalankan operasi VM. Pemeriksaan Inggris/dark dilakukan setelah penerbitan ulang; Indonesia/light pada aktivasi pertama memakai build yang sama. Uji domain publik dan gambar diulang setelah perbaikan Nginx. Pengukuran performa lab dan prioritas JavaScript P1 pada laporan awal tetap berlaku; tidak ada klaim pengukuran pengguna nyata.

## Rollback

Build sebelumnya `jurxNdhj-34ZKB5cpchSS` tetap tersedia di `/root/nodekpt-releases/20261202-reinstall-blocked/frontend/.next`. Pemulihan frontend terarah tersedia melalui:

```sh
python3 /root/nodekpt-releases/20261203-frontend-audit-fixes/deployment/rollback.py
```

Script memeriksa target aktif, mempertahankan aset untuk tab yang memakai release baru, mengembalikan symlink, hanya mereload frontend, dan memverifikasi penanda build lama. Pemulihan pernah dijalankan dan dikonfirmasi pada aktivasi pertama. Backup Nginx sebelum perubahan serta hash sebelum/sesudah tersedia dalam direktori deployment untuk pemulihan konfigurasi secara terpisah jika diperlukan.

Bukti utama: [status akhir](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/deployment/live-verified.json), [browser publik](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/deployment/public-browser.json), [HTTP publik](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/deployment/public-http.json), dan [uji gambar](/www/wwwroot/nodekpt.com/frontend/docs/audits/2026-12-03-frontend-fixes/evidence/deployment/image-route-checks.json).
