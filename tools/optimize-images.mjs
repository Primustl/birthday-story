// Mengecilkan foto JPG cerita yang terlalu besar. Jalankan dari root proyek:
//   node tools/optimize-images.mjs
// Aslinya dicadangkan ke assets/images/_original/ (tidak ikut di-commit).
import { readdir, stat, mkdir, copyFile, rename } from 'node:fs/promises';
import { join, extname } from 'node:path';
import sharp from 'sharp';

const FOLDER = 'assets/images/stories';
const BACKUP = 'assets/images/_original';
const MAX_SIDE = 1600;        // sisi terpanjang (px)
const QUALITY = 80;           // kualitas JPEG
const MIN_BYTES = 400 * 1024; // hanya proses file di atas 400 KB

await mkdir(BACKUP, { recursive: true });
let before = 0, after = 0;

for (const name of await readdir(FOLDER)) {
  if (!['.jpg', '.jpeg'].includes(extname(name).toLowerCase())) continue;
  const path = join(FOLDER, name);
  const size = (await stat(path)).size;
  if (size < MIN_BYTES) continue;

  await copyFile(path, join(BACKUP, name));
  const tmp = `${path}.tmp`;
  await sharp(path)
    .rotate() // hormati orientasi EXIF dari HP
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(tmp);
  await rename(tmp, path);

  const newSize = (await stat(path)).size;
  before += size; after += newSize;
  console.log(`${name}: ${(size / 1048576).toFixed(2)} MB -> ${(newSize / 1048576).toFixed(2)} MB`);
}
console.log(`Total: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);