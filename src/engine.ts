export type Wish = keyof typeof import('./wishes.json');
export type Shop = {
  id: string;
  name: string;
  road: number | null;
  enabled: boolean;
  tags?: ShopTag[];
  ignoredTags?: ShopTag[];
};

export type List = {
  id: string;
  name: string;
  roads: string[];
  shops: Shop[];
  /** 0 allows repeats, 1–3 avoid recent confirmations, yesterday uses the local calendar. */
  avoid: number | 'yesterday';
};

export type RecordItem = { shop: Shop; at: number };
export type Round = { blocked: number[]; skipped: string[]; wishes?: Wish[] };

export function isSkipped(round: Round, shop: Shop) {
  return (
    round.skipped.includes(shop.id) || (shop.road !== null && round.blocked.includes(shop.road))
  );
}

// Restoring one shop on a paused road keeps its siblings paused.
export function setSkipped(
  list: List,
  round: Round,
  road: number | null,
  skip: boolean,
  only?: Shop,
): Round {
  const siblings = list.shops.filter((s) => s.road === road && s.enabled);
  const ids = new Set(round.skipped);
  let blocked = round.blocked;
  if (road !== null) {
    if (blocked.includes(road)) for (const s of siblings) ids.add(s.id);
    blocked = blocked.filter((i) => i !== road);
  }
  for (const s of only ? [only] : siblings) {
    if (skip) ids.add(s.id);
    else ids.delete(s.id);
  }
  if (road !== null && siblings.length && siblings.every((s) => ids.has(s.id))) {
    blocked = [...blocked, road];
    for (const s of siblings) ids.delete(s.id);
  }
  return { ...round, blocked, skipped: [...ids] };
}

export const preferences = [
  'light',
  'warm',
  'spicy',
  'full',
  'meat',
  'cheap',
  'near',
  'fast',
] as const;
export const filters = ['noNoodles', 'inside'] as const;
const tastes = {
  light: /轻食|沙拉|清汤|蒸菜|green\b/i,
  warm: /面馆|牛肉面|拉面|小面|汤面|麻辣烫|砂锅|火锅|馄饨|米线|热汤/,
  spicy: /麻辣|川菜|湘菜|香辣|重庆小面|重口味/,
  full: /盖饭|自选|自助|食堂|咖喱|牛丼|黄焖鸡/,
  meat: /牛肉|牛丼|烧腊|烤肉|炸鸡|排骨|叉烧|黄焖鸡/,
  cheap: /平价|实惠|经济餐/,
  near: /步行很近|楼下/,
  fast: /快餐|速取|即取/,
};
export type ShopTag = (typeof preferences)[number] | 'inside' | 'noodles';
export const shopTags = [...preferences, 'inside', 'noodles'] as const;

export function matches(shop: Shop, tag: ShopTag, roadName = '') {
  if (shop.ignoredTags?.includes(tag)) return false;
  if (shop.tags?.includes(tag)) return true;
  if (tag === 'inside')
    return /^(园区|园内)$|园区(里|内|[一二三四五六七八九十0-9]+楼)/.test(roadName);
  if (tag === 'noodles')
    return /面馆|面条|面食|牛肉面|拉面|拌面|汤面|小面|炒面|刀削面|意面|云吞面|面屋|面庄|面$/.test(
      shop.name,
    );
  return tastes[tag].test(shop.name);
}

export function toggleTag(shop: Shop, tag: ShopTag, roadName: string) {
  const active = matches(shop, tag, roadName);
  const tags = (shop.tags ?? []).filter((t) => t !== tag);
  const ignoredTags = (shop.ignoredTags ?? []).filter((t) => t !== tag);
  if (active) ignoredTags.push(tag);
  else tags.push(tag);
  return { ...shop, tags, ignoredTags };
}

// An explicit user removal always wins, even across later AI suggestions.
export function suggestTags(shop: Shop, suggestions: readonly string[]) {
  const added = shopTags.filter(
    (t) =>
      t !== 'inside' &&
      t !== 'near' &&
      t !== 'cheap' &&
      t !== 'fast' &&
      suggestions.includes(t) &&
      !shop.ignoredTags?.includes(t) &&
      !shop.tags?.includes(t),
  );
  return added.length ? { ...shop, tags: [...(shop.tags ?? []), ...added] } : shop;
}

export function weight(shop: Shop, wishes: readonly Wish[] = []) {
  return 1 + preferences.filter((w) => wishes.includes(w) && matches(shop, w)).length;
}

export function excludedBy(list: List, wishes: readonly Wish[]) {
  return (shop: Shop) =>
    wishes.find((w) =>
      w === 'noNoodles'
        ? matches(shop, 'noodles')
        : w === 'inside' &&
          !matches(shop, 'inside', shop.road === null ? '' : list.roads[shop.road]),
    );
}

function yesterdayIds(history: readonly RecordItem[], now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = start.getTime();
  start.setDate(start.getDate() - 1);
  return new Set(
    history.filter((h) => h.at >= start.getTime() && h.at < end).map((h) => h.shop.id),
  );
}

/** Only avoidance of the last N confirmations can relax. Manual exclusions and strict wishes never relax. */
export function pool(
  list: List,
  history: readonly RecordItem[],
  round: Round,
  road?: number,
  now = Date.now(),
): Shop[] {
  const excluded = excludedBy(list, round.wishes ?? []);
  const eligible = list.shops.filter(
    (shop) =>
      shop.enabled &&
      (road === undefined || shop.road === road) &&
      !isSkipped(round, shop) &&
      !excluded(shop),
  );

  if (list.avoid === 'yesterday') {
    const yesterday = yesterdayIds(history, now);
    return eligible.filter((shop) => !yesterday.has(shop.id));
  }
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

// Reuse the unbiased integer sampler. With no preferences every shop has one ticket.
export function tickets(shops: Shop[], wishes?: Wish[]) {
  return wishes?.length
    ? shops.flatMap((shop) => Array<Shop>(weight(shop, wishes)).fill(shop))
    : shops;
}
