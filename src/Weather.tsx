import { Text, TextInput } from './Typography';
import * as Location from 'expo-location';
import { useEffect, useState, useRef } from 'react';
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import type { Daylight } from './daylight';
import { placeName } from './place';
import { weatherEndpoint } from './fortune';

type City = { name: string; region: string; grid: string; id: number };
export type WeatherMode = 'auto' | City;
type Report = Daylight & {
  place?: string;
  at: number;
  kind: string;
  temperature: number;
  label: string;
};
const tips: Record<string, string> = {
  rain: '带把伞再出发',
  storm: '雷雨天，先看看外面吧',
  snow: '下雪啦，慢点走',
  fog: '雾蒙蒙，慢点走',
};
const denied = '未获定位授权，可手动选城市';
const loading = '正在看天气…';

export function useWeather(now: number, mode?: WeatherMode) {
  const [record, update] = useState<{ mode: WeatherMode; value: Report | string }>();
  const state = record && record.mode === mode ? record.value : loading;
  useEffect(() => {
    if (!mode || !weatherEndpoint) return;
    const source = mode;
    const set = (value: Report | string) => update({ mode: source, value });
    let cachedPlace: { key: string; name: string } | undefined;
    let active: AbortController | undefined;
    function cancel() {
      active?.abort();
      active = undefined;
    }
    async function refresh() {
      cancel();
      if (AppState.currentState !== 'active') {
        set(loading);
        return;
      }
      const controller = new AbortController();
      active = controller;
      const timer = setTimeout(() => {
        controller.abort();
        set('暂时查不到天气，照常抽吧');
      }, 12000);
      controller.signal.addEventListener('abort', () => clearTimeout(timer));
      try {
        let grid: string;
        let place: Promise<string> | undefined;
        if (source === 'auto') {
          const permission = await Location.getForegroundPermissionsAsync();
          if (controller.signal.aborted) return;
          if (!permission.granted) {
            set(denied);
            return;
          }
          if (!(await Location.hasServicesEnabledAsync())) {
            if (!controller.signal.aborted) set('系统定位服务已关闭');
            return;
          }
          if (controller.signal.aborted) return;
          const { coords } = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Low,
            mayShowUserSettingsDialog: false,
          });
          if (controller.signal.aborted || AppState.currentState !== 'active') return;
          grid = coords.latitude.toFixed(1) + ',' + coords.longitude.toFixed(1);
          if (Platform.OS !== 'web') {
            const point = {
              latitude: Number(coords.latitude.toFixed(2)),
              longitude: Number(coords.longitude.toFixed(2)),
            };
            const key = point.latitude + ',' + point.longitude;
            place =
              cachedPlace?.key === key
                ? Promise.resolve(cachedPlace.name)
                : Location.reverseGeocodeAsync(point)
                    .then(([address]) => {
                      const name = placeName(address);
                      if (name && !controller.signal.aborted) cachedPlace = { key, name };
                      return name;
                    })
                    .catch(() => '');
          }
        } else grid = source.grid;
        const response = await fetch(weatherEndpoint, {
          method: 'POST',
          headers: { 'X-Weather-Grid': grid },
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const data: Report = await response.json();
        if (controller.signal.aborted) return;
        set(data);
        // Weather stays usable when the system geocoder is slow or unavailable.
        void place?.then((name) => {
          if (name && !controller.signal.aborted) set({ ...data, place: name });
        });
      } catch {
        if (!controller.signal.aborted) set('暂时查不到天气，照常抽吧');
      } finally {
        clearTimeout(timer);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 600000);
    const sub = AppState.addEventListener('change', refresh);
    return () => {
      cancel();
      clearInterval(timer);
      sub.remove();
    };
  }, [mode]);
  const current = mode && typeof state !== 'string' && now - state.at < 1800000 ? state : undefined;
  const summary = current
    ? (mode && mode !== 'auto' ? mode.name : current.place || '附近') +
      ' · ' +
      current.label +
      ' ' +
      current.temperature +
      '°C'
    : undefined;
  const tip =
    current &&
    (tips[current.kind] ||
      (current.temperature >= 32
        ? '天热，记得带水'
        : current.temperature <= 5
          ? '天冷，穿暖一点'
          : ''));
  const time = current ? new Date(current.at) : null;
  return {
    summary,
    loading: !!mode && !!weatherEndpoint && state === loading,
    tip,
    kind: current?.kind,
    daylight: current,
    status: summary || (typeof state === 'string' ? state : '天气已过期'),
    time: time
      ? String(time.getHours()).padStart(2, '0') + ':' + String(time.getMinutes()).padStart(2, '0')
      : undefined,
  };
}

export function WeatherPanel({
  mode,
  status,
  time,
  toggle,
  offline,
}: {
  mode?: WeatherMode;
  status: string;
  time?: string;
  toggle: (value?: WeatherMode) => void;
  offline: boolean;
}) {
  const [message, notify] = useState('');
  const [asking, busy] = useState(false);
  const [manual, show] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function enable() {
    busy(true);
    try {
      const result = await Location.requestForegroundPermissionsAsync();
      if (!alive.current) return;
      if (result.granted) {
        notify('');
        toggle('auto');
      } else {
        notify(denied);
        show(true);
      }
    } catch {
      notify('无法请求定位，可手动选城市');
    } finally {
      busy(false);
    }
  }
  return (
    <>
      {(offline || message || mode) && (
        <Text style={s.text}>{offline ? '离线中' : message || status}</Text>
      )}
      {!offline && (
        <>
          <Pressable accessibilityRole="button" disabled={asking} onPress={enable}>
            <Text style={s.action}>
              {asking ? '等待授权…' : mode === 'auto' ? '✓ 自动定位' : '使用当前位置'}
            </Text>
          </Pressable>
          {(message === denied || status === denied) && Platform.OS !== 'web' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void Linking.openSettings().catch(() => {})}
            >
              <Text style={s.action}>前往系统设置</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" onPress={() => show(!manual)}>
            <Text style={s.action}>
              {mode && mode !== 'auto' ? '✓ 手动选城市 · ' + mode.name : '手动选城市'}{' '}
              {manual ? '▴' : '▾'}
            </Text>
          </Pressable>
          {manual && (
            <CitySearch
              choose={(city) => {
                notify('');
                toggle(city);
                show(false);
              }}
            />
          )}
        </>
      )}
      {mode && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            notify('');
            show(false);
            toggle();
          }}
        >
          <Text style={s.action}>关闭天气</Text>
        </Pressable>
      )}
      <Text
        accessibilityRole="link"
        onPress={() => void Linking.openURL('https://open-meteo.com/').catch(() => {})}
        style={s.source}
      >
        {time && !offline ? time + ' · ' : ''}Open-Meteo · GeoNames ↗
      </Text>
    </>
  );
}
function CitySearch({ choose }: { choose: (city: City) => void }) {
  const [text, edit] = useState('');
  const [results, list] = useState<City[]>([]);
  const [message, notify] = useState('');
  const active = useRef<AbortController | undefined>(undefined);
  function reset() {
    active.current?.abort();
    active.current = undefined;
  }
  useEffect(() => reset, []);
  async function search() {
    reset();
    list([]);
    const name = text.trim().replace(/^(.{2,})市$/, '$1');
    if (!/^[\u4e00-\u9fffa-zA-Z ·-]{2,24}$/.test(name)) {
      notify('请输入至少两个字的城市名');
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), 8000);
    notify('正在找城市…');
    try {
      const response = await fetch(weatherEndpoint, {
        method: 'POST',
        headers: { 'X-Weather-City': encodeURIComponent(name) },
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const matches: City[] = await response.json();
      if (active.current !== controller) return;
      list(matches);
      notify(matches.length ? '请选择城市' : '没有找到，试试附近的城市');
    } catch {
      if (active.current === controller) notify('无法查询城市，请检查网络后重试');
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    <>
      <View style={s.row}>
        <TextInput
          accessibilityLabel="城市名"
          value={text}
          onChangeText={(v) => {
            reset();
            edit(v);
            list([]);
            notify('');
          }}
          placeholder="输入城市名"
          maxLength={24}
          style={s.input}
          returnKeyType="search"
          onSubmitEditing={search}
        />
        <Pressable accessibilityRole="button" onPress={search}>
          <Text style={s.action}>搜索</Text>
        </Pressable>
      </View>
      {!!message && <Text style={s.text}>{message}</Text>}
      {results.map((item) => (
        <Pressable key={item.id} accessibilityRole="button" onPress={() => choose(item)}>
          <Text style={s.action}>
            {item.name} · {item.region}
          </Text>
        </Pressable>
      ))}
    </>
  );
}
const s = StyleSheet.create({
  source: { fontSize: 15, textAlign: 'center', color: '#815b42', paddingVertical: 12 },
  text: { fontSize: 17, lineHeight: 25, color: '#73432c', textAlign: 'center' },
  action: { fontSize: 18, color: '#954429', textAlign: 'center', padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 },
  input: {
    flex: 1,
    fontSize: 18,
    color: '#522c1a',
    backgroundColor: '#fff9ea',
    borderRadius: 16,
    padding: 12,
  },
});
