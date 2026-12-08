/** Parse tanggal lokal YYYY-MM-DDTHH:mm[:ss] tanpa menggeser zona waktu. */
export function parseLocalTargetDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (match) {
    const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6] || 0), 0);
    if (!Number.isNaN(localDate.getTime())) return localDate;
  }
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function resolveCountdownTarget(config = {}) {
  const parsedTarget = parseLocalTargetDate(config.targetDate);
  if (parsedTarget) return parsedTarget;
  const days = Number.isFinite(Number(config.daysFromNow)) ? Number(config.daysFromNow) : 15;
  const fallback = new Date();
  fallback.setDate(fallback.getDate() + days);
  return fallback;
}
