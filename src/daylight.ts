export type Daylight = { sunrise?: number; sunset?: number; isDay?: boolean };

// All instants are epoch milliseconds, including for manually selected cities.
export function isNight(now: number, daylight?: Daylight) {
  const { sunrise, sunset, isDay } = daylight ?? {};
  if (sunrise !== undefined && sunset !== undefined && sunrise < sunset)
    return now < sunrise || now >= sunset;
  return isDay === false;
}
