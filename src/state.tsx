import { Text } from './Typography';
import type { Theme } from './daylight';
import type { WeatherMode } from './Weather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { pool, type List, type RecordItem, type Round } from './engine';

export const day = (at = Date.now()) => new Date(at).toDateString();
export type Picked = RecordItem & {
  count: number;
  roadName: string;
  again?: boolean;
  roadOnly?: boolean;
  chance?: string;
};
type Journal = { date: string; round: Round; history: RecordItem[]; pending?: Picked };
type Data = {
  lists: List[];
  activeId: string;
  journals: Record<string, Journal>;
  fast: boolean;
  ai?: boolean;
  weather?: WeatherMode;
  theme?: Theme;
  offline?: boolean;
};
export const empty = (): Round => ({ blocked: [], skipped: [] });
const places = [
  ['寿司屋', '兰州拉面', '咖喱饭', '黄焖鸡'],
  ['云吞面', '小炒馆', '馄饨铺'],
  ['老王砂锅', '重庆小面', '麻辣烫', '烤肉饭', '沙县小吃'],
  ['白云食堂', '小岔便当'],
];
const initial: Data = {
  activeId: 'lunch',
  lists: [
    {
      id: 'lunch',
      name: '午饭吃什么',
      avoid: 1,
      roads: ['商业街', '过天桥', '美食巷', '园区里'],
      shops: places.flatMap((names, road) =>
        names.map((name, i) => ({ id: road + '-' + i, road, name, enabled: true })),
      ),
    },
  ],
  journals: {},
  fast: false,
};
const key = 'crossroads.v1';
const Context = createContext<{ data: Data; save: (next: Data) => void } | null>(null);
export function Store({ children }: { children: ReactNode }) {
  const [data, set] = useState<Data>();
  const [error, fail] = useState('');
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((value) => {
        set(value ? JSON.parse(value) : initial);
      })
      .catch(() => fail('无法读取本地清单，请检查存储后重试。'));
  }, []);
  function save(next: Data) {
    set(next);
    AsyncStorage.setItem(key, JSON.stringify(next))
      .then(() => fail(''))
      .catch(() => fail('本次修改暂未保存，请检查设备存储。'));
  }
  return (
    <>
      {!!error && <Text>{error}</Text>}
      {data && <Context.Provider value={{ data, save }}>{children}</Context.Provider>}
    </>
  );
}
export function useGame() {
  const { data, save } = useContext(Context)!;
  const list = data.lists.find((l) => l.id === data.activeId)!;
  const old = data.journals[list.id];
  let journal: Journal =
    old?.date === day()
      ? old
      : { ...old, history: old?.history ?? [], round: empty(), date: day() };
  // Old rounds may still contain the retired temporary history filter.
  const retired = (id: string) => id === 'yesterday';
  if (journal.round.wishes?.some(retired)) {
    journal = {
      ...journal,
      round: { ...journal.round, wishes: journal.round.wishes.filter((id) => !retired(id)) },
    };
  }
  function update(patch: Partial<Journal>) {
    save({ ...data, journals: { ...data.journals, [list.id]: { ...journal, ...patch } } });
  }
  function change(lists: List[], activeId: string, blocked?: number[]) {
    const journals = { ...data.journals };
    if (blocked) {
      const current = activeId === list.id ? journal : { date: day(), round: empty(), history: [] };
      journals[activeId] = {
        ...current,
        round: { ...current.round, blocked },
      };
    }
    for (const id of Object.keys(journals)) {
      const target = lists.find((l) => l.id === id);
      if (!target) delete journals[id];
      else if (journals[id].pending) {
        const pending = journals[id].pending!;
        const shop = target.shops.find((s) => s.id === pending.shop.id && s.enabled);
        const current = journals[id];
        const allowed =
          id !== activeId ||
          current.date !== day() ||
          pool(
            target,
            current.history,
            current.round,
            pending.roadOnly ? (shop?.road ?? undefined) : undefined,
          ).some((s) => s.id === pending.shop.id);
        journals[id] = {
          ...current,
          pending:
            shop &&
            allowed &&
            (shop.road === null || !blocked || id !== activeId || !blocked.includes(shop.road))
              ? { ...pending, shop, roadName: shop.road === null ? '' : target.roads[shop.road] }
              : undefined,
        };
      }
    }
    save({ ...data, lists, activeId, journals });
  }
  return { data, save, list, journal, update, change };
}
