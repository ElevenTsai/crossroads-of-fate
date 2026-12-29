export type Shop = {
  id: string;
  name: string;
  road: number | null;
  enabled: boolean;
};

export type List = {
  id: string;
  name: string;
  roads: string[];
  shops: Shop[];
  /** 0 allows repeats. Otherwise avoid the last 1–3 confirmed choices. */
  avoid: number;
};

export type RecordItem = { shop: Shop; at: number };
export type Round = { blocked: number[]; skipped: string[] };

/** History belongs to this list, newest first. Only history exclusions can relax. */
export function pool(list: List, history: readonly RecordItem[], round: Round): Shop[] {
  const skipped = new Set(round.skipped);
  const eligible = list.shops.filter(
    (shop) =>
      shop.enabled &&
      !skipped.has(shop.id) &&
      (shop.road === null || !round.blocked.includes(shop.road)),
  );

  const recent = history.slice(0, list.avoid).map((record) => record.shop.id);
  while (recent.length > 0) {
    const options = eligible.filter((shop) => !recent.includes(shop.id));
    if (options.length) return options;
    // Drop one confirmation at a time. A more recent visit may still block this shop.
    recent.pop();
  }
  return eligible;
}

const UINT32_RANGE = 2 ** 32;

/** Draw uniformly over shops. The injected source must return independent uint32 values. */
export function draw(shops: readonly Shop[], uint32: () => number): Shop | undefined {
  const count = shops.length;
  if (count < 2) return shops[0];

  // Keep complete groups of count so every index has the same number of preimages.
  const limit = UINT32_RANGE - (UINT32_RANGE % count);
  for (;;) {
    const sample = uint32();
    if (!Number.isInteger(sample) || sample < 0 || sample >= UINT32_RANGE) {
      throw new RangeError('Expected an unsigned 32-bit integer');
    }
    if (sample < limit) return shops[sample % count];
  }
}
