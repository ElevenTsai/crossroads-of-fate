import { useNetworkState } from 'expo-network';
import { useWeather, WeatherPanel } from '../Weather';
import { available, useFortune, weatherEndpoint, checkAI } from '../fortune';
import { SoundSettings, useSound, type Effect } from '../Audio';
import { useEffect, useEffectEvent, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { draw, pool, Round, Shop } from '../engine';
import { day, empty, Picked, useGame } from '../state';
import { Street, ink, coral, cream } from '../Street';

function Button({
  label,
  action,
  primary = false,
  lines = 1,
  sound,
}: {
  label: string;
  action: () => void;
  primary?: boolean;
  lines?: number;
  sound?: Effect;
}) {
  const { play } = useSound();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (sound) play(sound);
        action();
      }}
      style={({ pressed }) => [s.tap, primary && s.primary, pressed && { opacity: 0.75 }]}
    >
      <Text numberOfLines={lines} style={primary ? s.primaryText : s.link}>
        {label}
      </Text>
    </Pressable>
  );
}
function AIButton({ offline }: { offline: boolean }) {
  const { data, save } = useGame();
  const [checking, set] = useState(false);
  const [error, fail] = useState(false);
  const enable = useEffectEvent(() => save({ ...data, ai: true }));
  useEffect(() => {
    if (!checking) return;
    const controller = new AbortController();
    let cancelled = false;
    const timeout = setTimeout(() => controller.abort(), 3500);
    checkAI(controller.signal)
      .catch(() => false)
      .then((ok) => {
        if (cancelled) return;
        if (ok) enable();
        fail(!ok);
        set(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [checking]);
  return (
    <>
      <Button
        sound="tap"
        label={
          '小岔多说一句 · AI ' +
          (checking
            ? '连接中…'
            : data.ai
              ? offline
                ? '已暂停'
                : '已开启'
              : offline
                ? '不可用'
                : '已关闭')
        }
        action={() => {
          if (data.ai) save({ ...data, ai: false });
          else if (!offline && !checking) {
            fail(false);
            set(true);
          }
        }}
      />
      {error && <Text style={s.note}>无法连接 AI 服务，请检查联网权限或稍后再试。</Text>}
    </>
  );
}
const modes = ['听天由命', '换换口味', '避开最近 2 次', '避开最近 3 次'];
const dateText = (at: number) => new Date(at).toLocaleDateString('zh-CN');
const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
};
export default function Home() {
  const { play } = useSound();
  const chime = useEffectEvent(() => play('reveal'));
  const { data, list, change, save, journal, update } = useGame();
  const { round, history, pending } = journal;
  const [panel, show] = useState('');
  const [visible, reveal] = useState(false);
  const [moving, animate] = useState<Shop>();
  const [now, refresh] = useState(Date.now);
  const network = useNetworkState();
  const offline =
    !!data.offline || network.isConnected === false || network.isInternetReachable === false;
  const weather = useWeather(now, offline ? undefined : data.weather);
  const fortune = useFortune(
    !offline && data.ai && (visible || moving) ? pending : undefined,
    weather.kind,
  );
  const [warning, warn] = useState<Round>();
  const [reduce, setReduce] = useState(false);
  const { width, height } = useWindowDimensions();
  const compact = height < 710;
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    const resume = AppState.addEventListener('change', () => refresh(Date.now()));
    const timer = setInterval(() => refresh(Date.now()), 60000);
    return () => {
      clearInterval(timer);
      sub.remove();
      resume.remove();
    };
  }, []);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => {
      animate(undefined);
      reveal(true);
      chime();
      buzz();
    }, 1400);
    return () => clearTimeout(timer);
  }, [moving]);
  const options = pool(list, history, round);
  const blocked = round.blocked;
  const skipped = list.shops.filter(
    (o) =>
      o.enabled && (round.skipped.includes(o.id) || (o.road !== null && blocked.includes(o.road))),
  ).length;
  const restricted = !!(blocked.length || round.skipped.length);
  const bag = options.filter((o) => o.road === null).length;
  const previous = history.find((h) => h.shop.id === pending?.shop.id);
  const manage = () => {
    play('paper');
    router.push('/lists');
  };
  function toggle(i: number) {
    play(blocked.includes(i) ? 'open' : 'block');
    buzz();
    update({
      pending: pending?.shop.road === i ? undefined : pending,
      round: {
        ...round,
        blocked: blocked.includes(i) ? blocked.filter((n) => n !== i) : [...blocked, i],
      },
    });
  }
  function pick(next: Round, accepted = false) {
    const choices = pool(list, history, next);
    if (!choices.length) {
      play('block');
      show('没有可选的店啦');
      return;
    }
    if (!accepted && list.avoid && choices.length === 1 && choices[0].id === history[0]?.shop.id) {
      play('tap');
      warn(next);
      show('只剩上次那家啦');
      return;
    }
    const shop = draw(choices, () => Crypto.getRandomValues(new Uint32Array(1))[0])!;
    const result: Picked = {
      shop,
      at: Date.now(),
      count: choices.length,
      again: !!pending,
      roadName: shop.road === null ? '' : list.roads[shop.road],
    };
    update({ round: next, pending: result });
    show('');
    buzz();
    if (data.fast || reduce) {
      play('reveal');
      reveal(true);
    } else {
      reveal(false);
      play(pending ? 'shuffle' : 'roll');
      animate(shop);
    }
  }
  function confirm(shop: Shop) {
    if (!pending) return;
    play('depart');
    const at = pending.at;
    update({
      history: [{ shop, at }, ...history].sort((a, b) => b.at - a.at).slice(0, 100),
      pending: undefined,
      round: day(at) === day() ? empty() : round,
    });
    reveal(false);
    show('');
    buzz();
  }
  function skip() {
    if (!pending) return;
    const next = { ...round, skipped: [...round.skipped, pending.shop.id] };
    if (!pool(list, history, next).length) {
      update({ round: next, pending: undefined });
      reveal(false);
      play('block');
      show('没有可选的店啦');
      return;
    }
    pick(next);
  }
  const title = (
    <Text adjustsFontSizeToFit numberOfLines={1} style={[s.title, width < 360 && { fontSize: 25 }]}>
      命运的十字路口
    </Text>
  );
  const result = visible && pending;
  const reset = () => {
    play('open');
    update({ round: empty(), pending: undefined });
    show('');
    reveal(false);
  };
  return (
    <SafeAreaView style={s.page}>
      <View style={s.frame}>
        {result ? (
          <View style={s.fill}>
            <View style={s.bar}>
              <Button sound="paper" label="‹ 路口" action={() => reveal(false)} />
              <Text style={s.smallTitle}>小岔选好啦！</Text>
              <Button sound="paper" label="详情" action={() => show('这次怎么选的')} />
            </View>
            <Image
              style={{
                width: '100%',
                height: Math.min(width, 520) * 1.09,
                flexShrink: 1,
              }}
              resizeMode="cover"
              source={require('../../assets/arrival.png')}
            />
            <View
              style={[s.result, !compact && { flexGrow: 1, justifyContent: 'center', gap: 12 }]}
            >
              <Text numberOfLines={1} style={s.red}>
                {pending.roadName ? '—  往' + pending.roadName + '走  —' : '—  今天就选它  —'}
              </Text>
              <Text
                adjustsFontSizeToFit
                numberOfLines={2}
                style={[s.big, compact && { fontSize: 32 }]}
              >
                {pending.shop.name}
              </Text>
              <Text style={s.note}>
                {fortune
                  ? 'AI · ' + fortune
                  : previous
                    ? '上次选它是 ' + dateText(previous.at)
                    : '小岔第一次带你来这里'}
              </Text>
              <Button primary label="好，出发！" action={() => confirm(pending.shop)} />
              <View style={s.bar}>
                <Button
                  label={list.avoid ? '换一家' : '再抽一次'}
                  action={() => (list.avoid ? skip() : pick(round))}
                />
                <Button
                  sound={list.avoid ? 'paper' : undefined}
                  label={list.avoid ? '改选其他' : '本轮跳过'}
                  action={() => (list.avoid ? show('实际选了哪家') : skip())}
                />
              </View>
            </View>
          </View>
        ) : (
          <>
            <View style={s.head}>
              <View style={s.bar}>
                <Button sound="paper" label="足迹" action={() => show('最近足迹')} />
                {title}
                <Button sound="paper" label="设置" action={() => show('抽取设置')} />
              </View>
              <Pressable
                accessibilityRole="button"
                style={s.pill}
                onPress={() => {
                  play('paper');
                  show('切换清单');
                }}
              >
                <Text numberOfLines={1} style={s.pillText}>
                  {list.name} ▾
                </Text>
              </Pressable>
            </View>
            <Street
              list={list}
              options={options}
              blocked={blocked}
              toggle={toggle}
              target={moving}
            />
            <View style={s.footer}>
              {/* Keep the status row at button height in every state so the street stays put. */}
              {!moving && pending ? (
                <View style={s.bar}>
                  <View style={s.fill}>
                    <Button
                      sound="paper"
                      label={'待确认 · ' + pending.shop.name}
                      action={() => reveal(true)}
                    />
                  </View>
                  <Button sound="tap" label="忽略" action={() => update({ pending: undefined })} />
                </View>
              ) : restricted ? (
                <Button
                  sound="open"
                  label={'本轮跳过 ' + skipped + ' 家 · 全部恢复'}
                  action={() => update({ round: empty() })}
                />
              ) : (
                <View style={s.tap}>
                  {weather.summary ? (
                    <Pressable accessibilityRole="button" onPress={() => show('出门天气')}>
                      <Text style={s.hint} numberOfLines={1} adjustsFontSizeToFit>
                        {weather.summary}
                        {weather.tip ? ' · ' + weather.tip : ''} ›
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={s.hint}>点路牌，跳过这条路</Text>
                  )}
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  play('paper');
                  show('抽取设置');
                }}
                style={s.mode}
              >
                <Text numberOfLines={1} adjustsFontSizeToFit style={s.note}>
                  {modes[list.avoid]} · {options.length} 家可选
                  {bag ? ' · 挎包 ' + bag : ''} ›
                </Text>
              </Pressable>
              <Button
                primary
                label={
                  moving
                    ? '跳过动画'
                    : !list.shops.some((x) => x.enabled)
                      ? '去整理清单'
                      : pending
                        ? '继续上次选择'
                        : '✦  交给小岔！'
                }
                action={() => {
                  if (moving) {
                    animate(undefined);
                    play('reveal');
                    reveal(true);
                  } else if (pending) {
                    play('paper');
                    reveal(true);
                  } else if (!list.shops.some((x) => x.enabled)) manage();
                  else pick(round);
                }}
              />
              <View style={s.nav}>
                <Button sound="paper" label="✦  候选" action={() => show('本轮候选')} />
                <Button label="▤  清单" action={manage} />
              </View>
            </View>
            {moving && (
              <Pressable
                style={StyleSheet.absoluteFill}
                accessibilityLabel="跳过动画"
                onPress={() => {
                  animate(undefined);
                  play('reveal');
                  reveal(true);
                }}
              />
            )}
          </>
        )}
      </View>
      <Modal visible={!!panel} transparent animationType="fade" onRequestClose={() => show('')}>
        <View style={s.shade}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => show('')} />
          <View style={s.sheet}>
            <View style={s.bar}>
              <Text style={s.smallTitle}>{panel}</Text>
              <Button
                sound="tap"
                label={panel === '本轮候选' ? '完成' : '关闭'}
                action={() => show('')}
              />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {panel === '出门天气' && (
                <WeatherPanel
                  key={String(offline)}
                  offline={offline}
                  mode={data.weather}
                  status={weather.status}
                  toggle={(mode) => {
                    play('tap');
                    save({ ...data, weather: mode });
                  }}
                />
              )}
              {panel === '抽取设置' && (
                <>
                  <Text style={s.note}>
                    听天由命允许重复。换换口味避开上次确认的店，候选不足时从最早的记录开始放回。
                  </Text>
                  {modes.map((m, i) => (
                    <Button
                      sound="tap"
                      key={m}
                      label={(list.avoid === i ? '✓  ' : '') + m}
                      action={() => {
                        change(
                          data.lists.map((l) => (l === list ? { ...list, avoid: i } : l)),
                          list.id,
                        );
                        show('');
                      }}
                    />
                  ))}
                  <Button
                    sound="tap"
                    label={'极速模式 · ' + (data.fast ? '已开启' : '已关闭')}
                    action={() => save({ ...data, fast: !data.fast })}
                  />
                  {(available || !!weatherEndpoint) && (
                    <>
                      <Button
                        sound="tap"
                        label={'离线模式 · ' + (data.offline ? '已开启' : '已关闭')}
                        action={() => save({ ...data, offline: !data.offline })}
                      />
                      {offline && (
                        <Text style={s.note}>
                          {data.offline
                            ? '已暂停定位、天气和 AI，仍可抽签。'
                            : '网络不可用，天气和 AI 已暂停。'}
                        </Text>
                      )}
                    </>
                  )}
                  {!!weatherEndpoint && (
                    <Button
                      sound="paper"
                      label={
                        '出门天气 · ' +
                        (data.weather
                          ? offline
                            ? '已暂停'
                            : weather.summary || '已开启'
                          : '已关闭') +
                        ' ›'
                      }
                      action={() => show('出门天气')}
                    />
                  )}
                  {available && (
                    <>
                      <AIButton key={String(offline)} offline={offline} />
                      <Text style={s.note}>
                        开启后，DeepSeek
                        会根据时段、是否重抽和可用的天气类别写一句出发语。城市、店名和足迹不会发给模型。
                      </Text>
                    </>
                  )}
                  <SoundSettings />
                  <Button label="重新开始本轮" action={reset} />
                </>
              )}
              {panel === '切换清单' && (
                <>
                  {data.lists.map((l) => (
                    <Button
                      sound="open"
                      key={l.id}
                      lines={2}
                      label={(l === list ? '✓  ' : '') + l.name}
                      action={() => {
                        change(data.lists, l.id);
                        show('');
                      }}
                    />
                  ))}
                  <Button
                    label="管理清单"
                    action={() => {
                      show('');
                      manage();
                    }}
                  />
                </>
              )}
              {panel === '最近足迹' && (
                <>
                  {pending && (
                    <Button
                      sound="paper"
                      label={'补记 · ' + pending.shop.name}
                      action={() => show('实际选了哪家')}
                    />
                  )}
                  {!history.length && (
                    <Text style={s.note}>点「好，出发！」后，足迹会留在这里。</Text>
                  )}
                  {history.slice(0, 10).map((h) => (
                    <Text style={s.row} key={h.at}>
                      {dateText(h.at)}　{h.shop.name}
                    </Text>
                  ))}
                  {!!history.length && (
                    <Button
                      sound="block"
                      label="撤销最近一次确认"
                      action={() => {
                        update({ history: history.slice(1) });
                        show('');
                      }}
                    />
                  )}
                </>
              )}
              {panel === '实际选了哪家' &&
                list.shops.map((shop) => (
                  <Button key={shop.id} lines={2} label={shop.name} action={() => confirm(shop)} />
                ))}
              {panel === '这次怎么选的' && pending && (
                <Text style={s.row}>
                  从 {pending.count} 家候选店中等概率选出，每家概率为 1/
                  {pending.count}
                  。先选店，再点亮对应的路。只有确认后才会计入足迹。
                </Text>
              )}
              {panel === '只剩上次那家啦' && warning && (
                <>
                  <Text style={s.note}>要再去一次{history[0]?.shop.name}吗？</Text>
                  <Button label="接受重复" action={() => pick(warning, true)} />
                  <Button label="重新开始本轮" action={reset} />
                </>
              )}
              {panel === '没有可选的店啦' && (
                <>
                  <Text style={s.note}>可以恢复这轮跳过的店，或去清单添加新店。</Text>
                  <Button label="恢复本轮候选" action={reset} />
                  <Button
                    label="编辑清单"
                    action={() => {
                      show('');
                      manage();
                    }}
                  />
                </>
              )}
              {panel === '本轮候选' && (
                <>
                  <Text style={s.note}>还剩 {options.length} 家 · 可连续跳过，再点恢复</Text>
                  {list.shops
                    .filter(
                      (o) =>
                        options.includes(o) ||
                        (o.enabled &&
                          round.skipped.includes(o.id) &&
                          (o.road === null || !blocked.includes(o.road))),
                    )
                    .map((o) => {
                      const removed = round.skipped.includes(o.id);
                      return (
                        <Button
                          key={o.id}
                          lines={2}
                          sound={removed ? 'open' : 'block'}
                          label={
                            (removed ? '↶ 恢复 · ' : '') +
                            (o.road === null ? '挎包' : list.roads[o.road]) +
                            ' · ' +
                            o.name +
                            (removed ? '' : '  ×')
                          }
                          action={() =>
                            update({
                              round: {
                                ...round,
                                skipped: removed
                                  ? round.skipped.filter((id) => id !== o.id)
                                  : [...round.skipped, o.id],
                              },
                              pending: pending?.shop.id === o.id ? undefined : pending,
                            })
                          }
                        />
                      );
                    })}
                  <Button label="重新开始本轮" action={reset} />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f2e8d4', alignItems: 'center' },
  frame: { width: '100%', maxWidth: 520, backgroundColor: cream, flex: 1 },
  fill: { flex: 1 },
  head: { alignItems: 'center', paddingTop: 5, paddingBottom: 9 },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  title: {
    fontFamily: 'Play',
    fontSize: 30,
    color: ink,
    flexShrink: 1,
    textAlign: 'center',
  },
  smallTitle: { fontFamily: 'Play', fontSize: 25, color: ink, flexShrink: 1 },
  pill: {
    borderRadius: 30,
    borderWidth: 1.6,
    borderColor: ink,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    maxWidth: '85%',
    marginTop: 3,
  },
  pillText: { color: ink, fontFamily: 'Play', fontSize: 19 },
  tap: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  primary: {
    backgroundColor: '#f35439',
    borderRadius: 42,
    borderBottomWidth: 5,
    borderColor: '#b83622',
    height: 59,
    marginHorizontal: 14,
    marginVertical: 4,
  },
  primaryText: { fontSize: 26, fontFamily: 'Play', color: '#fff9ea' },
  link: {
    fontSize: 19,
    fontWeight: '700',
    color: '#954429',
    textAlign: 'center',
  },
  result: { paddingHorizontal: 20, paddingVertical: 12, gap: 7 },
  red: { fontFamily: 'Play', fontSize: 21, textAlign: 'center', color: coral },
  big: { fontSize: 42, color: ink, textAlign: 'center', fontFamily: 'Play' },
  footer: { paddingHorizontal: 12 },
  hint: { color: '#946043', fontSize: 17, textAlign: 'center' },
  mode: { minHeight: 44, justifyContent: 'center' },
  note: { textAlign: 'center', color: '#73432c', fontSize: 18, lineHeight: 26 },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderColor: '#edd7bb',
    marginTop: 6,
  },
  shade: {
    backgroundColor: '#36180d66',
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '80%',
    backgroundColor: cream,
    padding: 16,
    borderRadius: 26,
  },
  row: { color: ink, fontSize: 18, lineHeight: 28, padding: 8 },
});
