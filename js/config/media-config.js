/** Konfigurasi lokasi aset Birthday Story. */
export const MEDIA_PATHS = Object.freeze({
  photoFolder: 'assets/images/stories/',
  videoFolder: 'assets/videos/stories/',
  wishVideo: 'assets/videos/wish-pantai.mp4'
});

/**
 * Daftarkan media hanya setelah file benar-benar tersedia di folder terkait.
 * ZIP asli saat ini belum menyertakan foto/video cerita tambahan.
 */
export const STORY_MEDIA = Object.freeze({
  photos: [
    'photo-01.jpg',
    'photo-02.jpg',
    'photo-03.jpg',
    'photo-04.jpg',
    'photo-05.jpg',
    'photo-06.jpg',
    'photo-07.jpg',
    'photo-08.jpg',
    'photo-09.jpg',
    'photo-10.jpg',
    'photo-11.jpg',
    'photo-12.jpg',
    'photo-13.png',
    'photo-14.jpg',
    'photo-15.jpg',
    'photo-16.webp',
    'photo-17.webp',
    'photo-18.webp',
    'photo-19.webp',
    'photo-20.webp',
    'photo-21.webp',
    'photo-22.jpg',
    'photo-23.webp',
    'photo-24.webp',
    'photo-25.webp'
  ],
  videos: [
    'story-01.mp4'
  ]
});

/** Nomor tujuan ada di js/config/private-config.js (tidak ikut di-commit). */
export const WA_CONFIG = Object.freeze({
  message: 'Makasih banyak ya Sayank buat kejutannya! Luv you too! ❤️'
});

export function resolveMediaPath(folder, item) {
  const raw = typeof item === 'string'
    ? item.trim()
    : String(item?.src || item?.file || '').trim();
  if (!raw) return '';
  if (/^(https?:\/\/|data:|blob:|\.\.?\/|assets\/)/i.test(raw)) return raw;
  return `${String(folder || '').replace(/\/+$/, '')}/${raw.replace(/^\/+/, '')}`;
}
