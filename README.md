# NodeKPT UI preview for Gemini

Frontend Next.js yang berdiri sendiri untuk mengedit tampilan NodeKPT di Gemini / Google AI Studio. Source: snapshot UI live NodeKPT terbaru (branch frontend-live-20261208, commit 8654d5d), dengan adapter preview data-contoh sehingga jalan tanpa backend. Folder `frontend/` dari proyek asal berada langsung di root repository ini.

## Menjalankan

Gunakan Node.js 20.9 atau lebih baru:

```sh
npm ci
npm run dev
```

Buka alamat preview yang ditampilkan lingkungan Anda. Port default 3000; untuk port lain jalankan `npm run dev -- --port 3001`. Tidak perlu membuat `.env` atau memasukkan `JWT_SECRET`, `CSRF_SECRET`, maupun `NODE_CREDS_KEY`.

Navigasi “Preview UI · data contoh” membuka Home, Katalog, Buyer, Seller, Admin, dan Login. Portal memilih akun contoh secara otomatis berdasarkan URL; ini bukan autentikasi produksi.

## Cara bekerja

- Halaman dan komponen UI tetap berada di `src/app/` dan `src/components/`.
- `src/preview/api.mjs` menyediakan akun, paket VPS, pesanan, saldo, dan statistik sintetis. Tidak ada data pelanggan asli.
- Pemanggilan API menggunakan `previewFetch`, yang mengembalikan data lokal. Tidak ada proxy ke backend NodeKPT.
- Route `/api/[...path]` hanya menyediakan respons contoh lokal untuk tautan langsung dan koneksi realtime. Permintaan tulis ditolak. Tombol operasional menampilkan pesan preview dan tidak menjalankan pembayaran atau perintah server.
- Halaman yang belum memiliki fixture khusus mendapat koleksi kosong. Tambahkan fixture sintetis di `src/preview/api.mjs` bila perlu untuk desain halaman tersebut.
- CSP membatasi koneksi browser ke origin preview. Layanan pihak ketiga seperti Google login, editor CDN, dan console server tidak berfungsi dalam sandbox ini. Font Google dan bendera dari flagcdn.com diizinkan sebagai aset publik. Gambar eksternal lain dapat tidak ditampilkan.

## Mengedit dengan Gemini

Baca `GEMINI.md`, lalu edit komponen, CSS, dan token desain. Pertahankan nama field data serta struktur route agar perubahan tampilan mudah dipindahkan ke proyek utama. Salin perubahan UI yang sudah direview ke direktori `frontend/` proyek utama; adapter preview dan akun contoh hanya untuk repository ini.

```sh
npm run test:preview
npm run build
npm start
```

Repository ini khusus desain dan preview. Database, backend, worker, file `.env`, key produksi, dan riwayat repository utama tidak disertakan.
