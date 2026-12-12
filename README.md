# Birthday Story

Website kejutan ulang tahun interaktif berbasis HTML, CSS, dan JavaScript ES Modules.

## Menjalankan proyek

1. Buka folder proyek di Visual Studio Code.
2. Jalankan `index.html` melalui Live Server (disarankan), atau server HTTP lokal lain.
3. Buka alamat lokal yang diberikan server.

> Jangan hanya membuka `index.html` dengan `file://`, karena browser dapat membatasi pemuatan JavaScript ES Modules dan akses kamera.

## Struktur proyek

```text
Birthday-Story/
├── assets/
│   ├── audio/
│   ├── images/
│   └── videos/
├── css/
│   └── style.css
├── docs/
├── js/
│   ├── app.js                 # Inisialisasi dan koordinasi alur aplikasi
│   ├── config/
│   │   ├── countdown-config.js
│   │   └── media-config.js
│   ├── modules/
│   │   └── camera.js         # Lifecycle kamera dan penggantian kamera
│   └── utils/
│       ├── audio-context.js
│       ├── countdown-utils.js
│       └── photo-storage.js
├── index.html
└── README.md
```

## Konfigurasi

- `js/config/countdown-config.js`: tanggal pembukaan dan pesan penguncian.
- `js/config/media-config.js`: lokasi aset, daftar foto/video cerita, dan pesan WhatsApp.
- Tambahkan foto/video cerita hanya setelah file tersedia di folder aset yang sesuai.

Tanggal pembukaan saat ini diatur ke **15 Desember 2026 pukul 00.00 waktu lokal perangkat pengunjung**.

## Konfigurasi privat

Salin `js/config/private-config.example.js` menjadi `js/config/private-config.js`, lalu isi nomor WhatsApp. File ini diabaikan git. Jika situs di-hosting (mis. GitHub Pages), file ini harus ikut diunggah ke hosting secara manual.

## Penyimpanan foto

Foto selfie masih disimpan pada `localStorage` dengan key `birthdaySelfies`. Modul penyimpanan sudah dipisahkan agar migrasi ke IndexedDB dapat dilakukan pada tahap berikutnya. Foto tersimpan hanya pada browser/perangkat yang sama.

## Catatan pengujian

- JavaScript menggunakan ES Modules (`type="module"`).
- Kamera memerlukan browser yang mendukung `getUserMedia()` dan konteks aman (HTTPS atau localhost).
- Pengujian kamera, izin perangkat, dan perilaku lintas browser tetap perlu dilakukan pada perangkat target.
