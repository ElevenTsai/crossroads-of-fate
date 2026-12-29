import type { Shop } from './engine';

export const arrows = ['', '↑', '←→', '↑←→', '↑←→↓', '↑←→↙↘', '↑←→↙↘↓', '↑←→↙↘↖↗'];
export const maxStreetRoads = arrows.length - 1;
export function marker(count: number, index: number) {
  return arrows[count]?.[index] ?? String(index + 1);
}

// Each surviving row retains its original index, even after renames and deletions.
export function remapRoads(origins: (number | null)[]) {
  const indices = new Map(origins.map((old, i) => [old, i]));
  return {
    shop: (shop: Shop): Shop => ({
      ...shop,
      road: shop.road === null ? null : (indices.get(shop.road) ?? null),
    }),
    blocked: (roads: number[]) => roads.flatMap((i) => indices.get(i) ?? []),
  };
}
