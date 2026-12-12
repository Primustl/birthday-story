const STORAGE_KEY = 'birthdaySelfies';

export function getPhotos() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value)
      ? value.filter(item => item && typeof item.src === 'string' && Number.isFinite(Number(item.id)))
      : [];
  } catch {
    return [];
  }
}

export function savePhotos(photos, onError = () => {}) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(photos));
    return true;
  } catch {
    onError('Penyimpanan browser penuh atau tidak tersedia. Hapus beberapa foto lalu coba lagi.');
    return false;
  }
}

export function formatPhotoTime(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function downloadPhoto(src, id, onComplete = () => {}) {
  const link = document.createElement('a');
  link.href = src;
  link.download = `potret-ulang-tahun-${id}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  onComplete();
}
