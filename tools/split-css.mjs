// Memecah css/style.css menjadi beberapa file TANPA mengubah urutan aturan.
// Jalankan dari root proyek:  node tools/split-css.mjs
// File asli css/style.css tidak diubah / tidak dihapus.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const SOURCE = 'css/style.css';
const EXPECTED_LINES = 2887;

// [baris awal, baris akhir] menurut nomor baris di style.css (1 = baris pertama)
const PARTS = {
  'css/base/base.css':               [[1, 19]],
  'css/base/legacy-components.css':  [[20, 71]],
  'css/components/nav.css':          [[72, 112], [150, 156]],
  'css/components/progress.css':     [[113, 149]],
  'css/components/toast.css':        [[157, 180]],
  'css/base/global-overrides.css':   [[181, 185]],
  'css/rooms/room-0-cover.css':      [[757, 924]],
  'css/rooms/room-1-wish.css':       [[925, 2085]],
  'css/rooms/room-2-camera.css':     [[2127, 2133], [2253, 2887]],
  'css/rooms/room-3-gallery.css':    [[186, 378], [2086, 2126], [2134, 2252]],
  'css/rooms/room-6-love-quest.css': [[379, 756]],
};

// Pengecekan: pastikan style.css sama dengan versi yang dianalisis.
const ANCHORS = {
  2: ':root', 72: 'ROOM NAVIGATION', 114: 'GLOBAL PROGRESS BAR', 157: 'NOTIFIKASI DI ATAS VIDEO',
  181: '.modal', 187: 'ROOM 3 - SAVED PORTRAIT', 380: 'ROOM 6 - LOVE QUEST', 758: 'ROOM 0 - FIXED',
  926: 'ROOM 1 - MAKE A WISH', 929: '@import', 2087: 'ROOM 3 - POSISI', 2128: 'ROOM 2 - FIXED',
  2135: 'ROOM 3 - NATURAL', 2253: 'AREA APLIKASI', 2502: 'ROOM 2 - CAMERA DESIGN',
};
// Urutan pemuatan harus sama dengan urutan asli untuk aturan global.
const MAIN_ORDER = [
  'css/base/base.css', 'css/base/legacy-components.css', 'css/components/nav.css',
  'css/components/progress.css', 'css/components/toast.css', 'css/base/global-overrides.css',
  'css/rooms/room-0-cover.css', 'css/rooms/room-1-wish.css', 'css/rooms/room-2-camera.css',
  'css/rooms/room-3-gallery.css', 'css/rooms/room-6-love-quest.css',
];
const FONT_IMPORT_LINE = 929; // @import di tengah file: tidak pernah aktif di browser

const text = await readFile(SOURCE, 'utf8');
const lines = text.split('\n');
if (lines.length !== EXPECTED_LINES) {
  console.error(`BATAL: style.css punya ${lines.length} baris, seharusnya ${EXPECTED_LINES}. File sudah berubah, kabari saya dulu.`);
  process.exit(1);
}
for (const [n, needle] of Object.entries(ANCHORS)) {
  if (!lines[n - 1].includes(needle)) {
    console.error(`BATAL: baris ${n} tidak berisi "${needle}". File sudah berubah, kabari saya dulu.`);
    process.exit(1);
  }
}

// Setiap baris harus terpakai tepat satu kali.
const used = new Array(lines.length + 1).fill(0);
for (const ranges of Object.values(PARTS)) for (const [a, b] of ranges) for (let i = a; i <= b; i++) used[i]++;
const bad = used.slice(1).map((c, i) => [i + 1, c]).filter(([, c]) => c !== 1);
if (bad.length) { console.error('BATAL: ada baris yang terlewat/ganda:', bad.slice(0, 10)); process.exit(1); }

for (const [file, ranges] of Object.entries(PARTS)) {
  const chunks = ranges.map(([a, b]) => lines.slice(a - 1, b).map((l, k) => {
    if (a + k === FONT_IMPORT_LINE) {
      return '/* DINONAKTIFKAN: @import di tengah file tidak pernah bekerja di browser. Lihat catatan Bagian 3.\r\n   ' + l.trim().replace(/\*\//g, '') + ' */\r';
    }
    return l;
  }).join('\n'));
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, chunks.join('\n'), 'utf8');
  console.log(`${file}  <- baris ${ranges.map(r => r.join('-')).join(', ')}`);
}

const main = '/* Urutan impor = urutan aturan asli. Jangan diubah tanpa menguji. */\r\n' +
  MAIN_ORDER.map(f => `@import url('${f.replace('css/', '')}');`).join('\r\n') + '\r\n';
await writeFile('css/main.css', main, 'utf8');
console.log('css/main.css  <- daftar @import');