export function period(at: number) {
  const hour = new Date(at).getHours();
  if (hour < 5 || hour >= 22) return 'night';
  if (hour < 11) return 'morning';
  if (hour < 14) return 'noon';
  return hour < 18 ? 'afternoon' : 'evening';
}

export function rankedKinds(kinds: string[]) {
  const counts = new Map<string, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b));
}

export function createAdviceCache(now = Date.now) {
  const entries = new Map<string, { lines: string[]; expires: number; next: number }>();
  const retry = new Map<string, number>();
  return {
    missing(context: string, kinds: string[]) {
      return kinds.filter((kind) => {
        const id = context + '|' + kind;
        return (entries.get(id)?.expires ?? 0) <= now() && (retry.get(id) ?? 0) <= now();
      });
    },
    store(
      context: string,
      kinds: string[],
      items?: Record<string, { lines?: unknown; ttl?: unknown }>,
    ) {
      for (const kind of kinds) {
        const id = context + '|' + kind;
        const item = items?.[kind];
        const lines = Array.isArray(item?.lines)
          ? item.lines
              .filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 79)
              .slice(0, 2)
          : [];
        if (lines.length && typeof item?.ttl === 'number' && item.ttl > 0) {
          entries.set(id, { lines, next: 0, expires: now() + Math.min(item.ttl, 1800000) });
          retry.delete(id);
        } else retry.set(id, now() + 300000);
      }
    },
    take(context: string, kind: string) {
      const entry = entries.get(context + '|' + kind);
      if (entry && entry.expires > now()) return entry.lines[entry.next++ % entry.lines.length];
    },
  };
}
