# Arsitektur Birthday Story

Dokumen ini diperbarui setiap kali satu bagian refaktor selesai.

## Status refaktor
- [x] Bagian 1 — Bersih-bersih berkas, aset, dan konfigurasi privat
- [x] Bagian 2 — Optimasi aset
- [ ] Bagian 3 — Pecah CSS per room
- [ ] Bagian 4 — Rapikan HTML
- [ ] Bagian 5 — Ekstrak service JS (audio, video, modal)
- [ ] Bagian 6 — Ekstrak JS per room
- [ ] Bagian 7 — Router dengan hook per room
- [ ] Bagian 8 — Penyimpanan IndexedDB dan escape `innerHTML`

## Konfigurasi
- `js/config/countdown-config.js` — tanggal pembukaan.
- `js/config/media-config.js` — daftar foto/video dan pesan WhatsApp.
- `js/config/private-config.js` — nomor WhatsApp (tidak ikut di-commit). Contoh: `private-config.example.js`.

## Aturan aset
Nama berkas huruf kecil, tanpa spasi (`photo-04.jpg`), supaya aman di server yang membedakan huruf besar-kecil.
npm install --no-save sharp
node tools/optimize-images.mjs

# Cadangan foto asli & dependensi alat
assets/images/_original/
node_modules/