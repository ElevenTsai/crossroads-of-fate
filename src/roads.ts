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
