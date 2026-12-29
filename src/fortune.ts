import { createAdviceCache, period, rankedKinds } from './adviceCache';
import { useIsFocused } from 'expo-router';
import type { Shop } from './engine';
import { meal } from './meal';
import Constants from 'expo-constants';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, Platform } from 'react-native';
import type { Picked } from './state';

const host = Constants.expoConfig?.hostUri;
const devEndpoint = __DEV__
  ? Platform.OS === 'web'
    ? '/api/fortune'
    : host
      ? 'http://' + host + '/api/fortune'
      : ''
  : '';
export const endpoint = process.env.EXPO_PUBLIC_FORTUNE_URL || devEndpoint;
export const weatherEndpoint =
  process.env.EXPO_PUBLIC_WEATHER_URL || devEndpoint.replace('/api/fortune', '/api/weather');
export const available = !!endpoint;
export async function checkAI(signal: AbortSignal) {
  const response = await fetch(endpoint, { method: 'HEAD', signal });
  return response.status === 204;
}

const cache = createAdviceCache();
let draws = 0,
  hits = 0;
function record(start: number, hit: boolean, success: boolean) {
  draws++;
  if (hit) hits++;
  if (__DEV__)
    console.info(
      '[fortune]',
      JSON.stringify({
        draws,
        hits,
        hitRate: Math.round((hits * 100) / draws),
        ms: Date.now() - start,
        source: hit ? 'cache' : success ? 'network' : 'local',
      }),
    );
}

function usePreload(enabled: boolean, context: string, kinds: string) {
  const focused = useIsFocused();
  useEffect(() => {
    if (!enabled || !focused || !kinds || !endpoint) return;
    let timer: ReturnType<typeof setTimeout>;
    let active: AbortController | undefined;
    function stop() {
      clearTimeout(timer);
      active?.abort();
      active = undefined;
    }
    async function prepare() {
      const batch = cache.missing(context, kinds.split(',')).slice(0, 3);
      if (!batch.length) return;
      const controller = new AbortController();
      active = controller;
      const timeout = setTimeout(() => controller.abort(), 13000);
      let items;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'X-Meal-Kinds': batch.join(','), 'X-Crossroads-Context': context },
          signal: controller.signal,
        });
        if (response.status === 200) items = (await response.json()).items;
      } catch {
        // A failed preload must never prevent a normal draw.
      } finally {
        clearTimeout(timeout);
      }
      if (active !== controller) return;
      active = undefined;
      cache.store(context, batch, items);
      if (items && Object.keys(items).length) timer = setTimeout(prepare, 2100);
    }
    function schedule() {
      stop();
      if (AppState.currentState === 'active') timer = setTimeout(prepare, 1000);
    }
    schedule();
    const subscription = AppState.addEventListener('change', schedule);
    return () => {
      stop();
      subscription.remove();
    };
  }, [focused, enabled, context, kinds]);
}

export function useFortune(
  enabled: boolean,
  options: Shop[],
  now: number,
  weatherPending: boolean,
  weather?: string,
  pick?: Picked,
) {
  const suffix = weather ? ':' + weather : '';
  const context = period(now) + '-first' + suffix;
  const kinds = rankedKinds(options.map((shop) => meal(shop.name).kind)).join(',');
  usePreload(enabled && !weatherPending && !pick, context, kinds);
  // A weather refresh must not replace the context of an in-progress draw.
  const weatherSuffix = useEffectEvent(() => suffix);
  const [answer, setAnswer] = useState<{ pick: Picked; line?: string }>();
  useEffect(() => {
    if (!enabled || !pick || !endpoint) return;
    const start = Date.now();
    const kind = meal(pick.shop.name).kind;
    const suffix = weatherSuffix();
    const time = period(pick.at);
    const cached = cache.take(time + '-first' + suffix, kind);
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const result = cached
      ? Promise.resolve(cached)
      : fetch(endpoint, {
          method: 'POST',
          headers: {
            'X-Meal-Kind': kind,
            'X-Crossroads-Context': time + (pick.again ? '-again' : '-first') + suffix,
          },
          signal: controller.signal,
        })
          .then(async (response) =>
            response.status === 200 ? (await response.json()).line : undefined,
          )
          .catch(() => undefined);
    result
      .then((line) => {
        if (cancelled) return;
        const valid = typeof line === 'string' && line.length > 0 && line.length <= 79;
        record(start, !!cached, valid);
        setAnswer({ pick, line: valid ? line : undefined });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [enabled, pick]);
  if (!enabled || !pick || !endpoint) return;
  return answer?.pick === pick ? answer : { pick, line: '', loading: true };
}
