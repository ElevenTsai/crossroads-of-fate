import type { Shop } from './engine';

export const arrows = ['', '↑', '←→', '↑←→', '↑←→↓', '↑←→↙↘', '↑←→↙↘↓', '↑←→↙↘↖↗'];
export const maxStreetRoads = arrows.length - 1;
export function marker(count: number, index: number) {
  return arrows[count]?.[index] ?? String(index + 1);
}

// Each surviving row retains its original index, even after renames and deletions.
export function remapRoads(rows: { origin: number | null; paused: boolean }[]) {
  const indices = new Map(rows.map((row, i) => [row.origin, i]));
  return {
    shop: (shop: Shop): Shop => ({
      ...shop,
      road: shop.road === null ? null : (indices.get(shop.road) ?? null),
    }),
    blocked: rows.flatMap((row, i) => (row.paused ? [i] : [])),
  };
}

// Depth is measured from the top of the full painting. The bottom controls cover
// part of it, so bound each placement to the remaining interactive area.
export function signLayout(
  count: number,
  arrow: string,
  width: number,
  height: number,
  paintingHeight: number,
) {
  const upper = arrow === '↖' || arrow === '↗';
  const side = arrow === '←' || arrow === '→';
  const center = arrow === '↑' || arrow === '↓';
  const packed = count === 7;
  const near = count === 6 ? 0.318 : 0.35;
  const fraction =
    arrow === '↑' ? 0.285 : upper ? 0.296 : side ? (count === 6 ? 0.305 : 0.32) : near;
  const w = width * fraction;
  const h = Math.max(44, Math.min(w * 0.75, (height * (packed ? 0.21 : 0.255) * fraction) / near));
  const margin = count === 6 ? 0.006 : 0.014;
  const x = center
    ? (width - w) / 2
    : arrow === '←' || arrow === '↖' || arrow === '↙'
      ? margin * width
      : width - w - margin * width;
  const painting = paintingHeight || height;
  let foot = count === 6 ? Math.min(height * 0.9, painting * 0.66) : height * 0.95;
  if (arrow === '↑') foot = Math.min(height * 0.32, painting * 0.3);
  else if (upper) foot = Math.min(height * 0.425, painting * 0.345);
  else if (side) {
    const curb = { 2: 0.38, 3: 0.43, 4: 0.416, 5: 0.4, 6: 0.4, 7: 0.54 }[count] ?? 0.42;
    foot = Math.min(height * (packed ? 0.685 : 0.58), painting * curb);
  }
  return { width: w, height: h, left: x, top: Math.max(0, foot - h) };
}
