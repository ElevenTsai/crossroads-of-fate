import type { Daylight } from './daylight';
type Forecast = Daylight & { at: number; kind: string; temperature: number; label: string };
type City = { id: number; name: string; region: string; grid: string };
export function weather(
  grid: string,
  search: undefined,
  signal: AbortSignal,
): Promise<Forecast | undefined>;
export function weather(
  grid: undefined,
  search: string,
  signal: AbortSignal,
): Promise<City[] | undefined>;
