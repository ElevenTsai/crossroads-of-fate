export type Daylight = { sunrise?: number; sunset?: number; isDay?: boolean };

// All instants are epoch milliseconds, including for manually selected cities.
export function isNight(now: number, daylight?: Daylight, fallback = false) {
  const { sunrise, sunset, isDay } = daylight ?? {};
  if (sunrise !== undefined && sunset !== undefined && sunrise < sunset)
    return now < sunrise || now >= sunset;
  return isDay === undefined ? fallback : !isDay;
}

export const themeNames = {
  solar: '日出日落',
  schedule: '自定义时间',
  day: '固定白天',
  night: '固定夜晚',
} as const;
export type Theme = { mode: keyof typeof themeNames; dayStart: string; nightStart: string };
export const defaultTheme: Theme = { mode: 'solar', dayStart: '06:00', nightStart: '18:00' };

export function validTime(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export function themeNight(now: number, theme: Theme, daylight?: Daylight) {
  const { mode, dayStart, nightStart } = theme;
  if (mode === 'day' || mode === 'night') return mode === 'night';
  // Fixed-width HH:mm sorts in clock order, including across DST changes.
  const local = new Date(now);
  const clock = [local.getHours(), local.getMinutes()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  const scheduled =
    dayStart < nightStart
      ? clock < dayStart || clock >= nightStart
      : clock >= nightStart && clock < dayStart;
  return mode === 'solar' ? isNight(now, daylight, scheduled) : scheduled;
}
