import Constants from 'expo-constants';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform } from 'react-native';
import type { Picked } from './state';

const host = Constants.expoConfig?.hostUri;
const devEndpoint = __DEV__
  ? Platform.OS === 'web'
    ? '/api/fortune'
    : host
      ? 'http://' + host + '/api/fortune'
      : ''
  : '';
const endpoint = process.env.EXPO_PUBLIC_FORTUNE_URL || devEndpoint;
export const weatherEndpoint =
  process.env.EXPO_PUBLIC_WEATHER_URL || devEndpoint.replace('/api/fortune', '/api/weather');
export const available = !!endpoint;
export async function checkAI(signal: AbortSignal) {
  const response = await fetch(endpoint, { method: 'HEAD', signal });
  return response.status === 204;
}

export function useFortune(pick?: Picked, weather?: string) {
  // Snapshot once per draw. A weather refresh must not start a second paid request.
  const weatherSuffix = useEffectEvent(() => (weather ? ':' + weather : ''));
  const [answer, setAnswer] = useState<{ pick: Picked; line: string }>();
  useEffect(() => {
    if (!pick || !endpoint) return;
    const hour = new Date(pick.at).getHours();
    const period =
      hour < 5
        ? 'night'
        : hour < 11
          ? 'morning'
          : hour < 14
            ? 'noon'
            : hour < 18
              ? 'afternoon'
              : hour < 22
                ? 'evening'
                : 'night';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    fetch(endpoint, {
      method: 'POST',
      headers: {
        'X-Crossroads-Context': period + (pick.again ? '-again' : '-first') + weatherSuffix(),
      },
      signal: controller.signal,
    })
      .then(async (response) =>
        response.status === 200 ? (await response.json()).line : undefined,
      )
      .then((line) => {
        if (!controller.signal.aborted && typeof line === 'string' && line.length <= 25)
          setAnswer({ pick, line });
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [pick]);
  return pick && answer?.pick === pick ? answer.line : undefined;
}
