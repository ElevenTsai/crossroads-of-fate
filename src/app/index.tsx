import { Text, TextInput } from '../Typography';
import { defaultTheme, themeNames, themeNight, validTime, type Theme } from '../daylight';
import { meal, nextMeal } from '../meal';
import { AppSwitch } from '../AppSwitch';
import Constants from 'expo-constants';
import { Art, PaperFrame, PillFrame } from '../Art';
import { useNetworkState } from 'expo-network';
import { useWeather, WeatherPanel } from '../Weather';
import { available, useFortune, weatherEndpoint, checkAI } from '../fortune';
import { SoundSettings, useSound, type Effect } from '../Audio';
import { createContext, useContext, useEffect, useEffectEvent, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import { WishPanel, WishStar } from '../WishPanel';
import labels from '../wishes.json';
import {
  draw,
  pool,
  isSkipped,
  setSkipped,
  tickets,
  weight,
  excludedBy,
  Round,
  Shop,
} from '../engine';
import { day, empty, Picked, useGame } from '../state';
import { StatusBar } from 'expo-status-bar';
import { Sky, weathers, midnight } from '../Atmosphere';
import { Street, ink, coral, cream } from '../Street';

const NightFooter = createContext(false);
const InsideSheet = createContext(false);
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
  const sheet = useContext(InsideSheet);
  const night = useContext(NightFooter);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (sound) play(sound);
        action();
      }}
      style={({ pressed }) => [
        !primary && s.tap,
        sheet && !primary && s.option,
        sheet && label.startsWith('✓') && s.checked,
        primary && s.primary,
        pressed && { opacity: 0.75 },
      ]}
    >
      {primary ? (
        <>
          <Art name="paint" />
          <View style={s.primaryContent}>
            <Art name="paw" size={28} light />
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.primaryText}>
              {label}
            </Text>
          </View>
        </>
      ) : (
        <Text adjustsFontSizeToFit numberOfLines={lines} style={[s.link, night && s.light]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
function ThemePanel({ theme, apply }: { theme: Theme; apply: (value: Theme) => void }) {
  const { play } = useSound();
  const [mode, setMode] = useState(theme.mode);
  const [times, setTimes] = useState({ dayStart: theme.dayStart, nightStart: theme.nightStart });
  const error =
    !validTime(times.dayStart) || !validTime(times.nightStart)
      ? '请输入有效时间，例如 07:30'
      : times.dayStart === times.nightStart
        ? '两个开始时间不能相同'
        : '';
  return (
    <>
      <View style={s.choices}>
        {(Object.keys(themeNames) as Theme['mode'][]).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="radio"
            aria-checked={key === mode}
            style={[s.choice, key === mode && s.chosen]}
            onPress={() => {
              play('tap');
              setMode(key);
            }}
          >
            {key === mode && <Art name="selected" />}
            <Text style={[s.link, { color: ink }]}>{themeNames[key]}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'solar' && (
        <Text style={s.modeHint}>
          跟随天气地点的日出日落。没有数据时按手机时间 {theme.dayStart} 转白天，{theme.nightStart}{' '}
          转夜晚。
        </Text>
      )}
      {mode === 'schedule' && (
        <>
          {(['dayStart', 'nightStart'] as const).map((key) => {
            const label = key === 'dayStart' ? '白天开始' : '夜晚开始';
            return (
              <View key={key} style={s.setting}>
                <Text style={s.link}>{label}</Text>
                <TextInput
                  accessibilityLabel={label}
                  value={times[key]}
                  selectTextOnFocus
                  keyboardType="number-pad"
                  placeholder="HH:mm"
                  style={s.clock}
                  onChangeText={(value) => {
                    const digits = value.replace(/[^0-9]/g, '').slice(0, 4);
                    setTimes((old) => ({
                      ...old,
                      [key]:
                        digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits,
                    }));
                  }}
                />
              </View>
            );
          })}
          <Text style={[s.modeHint, { marginTop: 8 }]}>
            {error || '按手机时间切换，输入四位数字'}
          </Text>
        </>
      )}
      {!(mode === 'schedule' && error) && (
        <Button
          label="应用到路口"
          sound="save"
          action={() => apply({ ...theme, ...(mode === 'schedule' ? times : {}), mode })}
        />
      )}
    </>
  );
}

function SettingSwitch({
  label,
  value,
  disabled,
  change,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  change: (value: boolean) => void;
}) {
  const { play } = useSound();
  return (
    <View style={s.setting}>
      <Text style={[s.link, { flexShrink: 1 }]}>{label}</Text>
      <AppSwitch
        accessibilityLabel={label}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          play('tap');
          change(next);
        }}
      />
    </View>
  );
}
function AISwitch({ offline }: { offline: boolean }) {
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
      <SettingSwitch
        label={checking ? 'AI 连接中…' : '小岔多说一句 · AI'}
        value={!!data.ai}
        disabled={checking || (offline && !data.ai)}
        change={(value) => {
          fail(false);
          if (!value) save({ ...data, ai: false });
          else if (!offline) set(true);
        }}
      />
      {error && <Text style={s.note}>无法连接 AI 服务，请检查联网权限或稍后再试。</Text>}
    </>
  );
}
const modes = [
  { id: 0, name: '听天由命', hint: '不避开历史，可以连着抽中。' },
  { id: 1, name: '换换口味', hint: '尽量跳过上次确认的店。' },
  { id: 2, name: '避开最近 2 次', hint: '尽量避开最近 2 次确认的店。' },
  { id: 3, name: '避开最近 3 次', hint: '尽量避开最近 3 次确认的店。' },
  { id: 'yesterday', name: '避开昨天', hint: '只排除昨天确认的店，今天可以重复。' },
] as const;
const dateText = (at: number) => new Date(at).toLocaleDateString('zh-CN');
const buzz = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
};
export default function Home() {
  const { play } = useSound();
  const chime = useEffectEvent(() => play('reveal'));
  const { data, list, change, save, journal, update } = useGame();
  const { round, history, pending } = journal;
  const mode = modes.find((m) => m.id === list.avoid) ?? modes[0];
  const [panel, show] = useState('');
  const [visible, reveal] = useState(false);
  const [moving, animate] = useState<Shop>();
  const [now, refresh] = useState(Date.now);
  const network = useNetworkState();
  const offline =
    !!data.offline || network.isConnected === false || network.isInternetReachable === false;
  const weather = useWeather(now, offline ? undefined : data.weather);
  // Preview only the illustration. Keep live weather for the result and AI.
  const [preview, setPreview] = useState<(typeof weathers)[number]>();
  const [previewNight, setPreviewNight] = useState<boolean>();
  const theme = data.theme ?? defaultTheme;
  const night = previewNight ?? themeNight(now, theme, weather.daylight);
  const sceneWeather = preview?.kind ?? weather.kind;
  const options = pool(list, history, round);
  const fortune = useFortune(
    !offline && !!data.ai,
    options,
    now,
    weather.loading,
    weather.kind,
    visible || moving ? pending : undefined,
  );
  const [warning, warn] = useState<{ round: Round; road?: number }>();
  const [roadIndex, selectRoad] = useState(0);
  const [reduce, setReduce] = useState(false);
  const { width, height } = useWindowDimensions();
  const compact = height < 710;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    const resume = AppState.addEventListener('change', () => refresh(Date.now()));
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const at = Date.now();
      refresh(at);
      timer = setTimeout(tick, 60000 - (at % 60000));
    }
    tick();
    return () => {
      clearTimeout(timer);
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
  const blocked = round.blocked;
  const skipped = list.shops.filter((shop) => shop.enabled && isSkipped(round, shop)).length;
  const wishes = round.wishes ?? [];
  const restricted = !!(skipped || wishes.length);
  const detailRoad = panel === '路牌' ? roadIndex : undefined;
  const candidates = detailRoad === undefined ? options : pool(list, history, round, detailRoad);
  const rows = list.shops.filter(
    (shop) => shop.enabled && (detailRoad === undefined || shop.road === detailRoad),
  );
  const excluded = excludedBy(list, wishes);
  const scope = pending?.roadOnly ? (pending.shop.road ?? undefined) : undefined;
  const bag = options.filter((o) => o.road === null).length;
  const followUp = pending ? nextMeal(pending.shop.name, history[0]?.shop.name) : '';
  const weatherText = offline
    ? '离线中'
    : !data.weather
      ? '选择天气地点'
      : weather.summary
        ? [weather.summary, weather.tip].filter(Boolean).join(' · ')
        : weather.status;
  const aiText =
    offline || !available
      ? '本地建议'
      : !data.ai
        ? '开启 AI 建议'
        : fortune?.line
          ? 'AI 建议'
          : fortune && 'loading' in fortune
            ? 'AI 正在想…'
            : 'AI 暂不可用';
  const manage = () => {
    play('paper');
    router.push('/lists');
  };
  function openRoad(i: number) {
    play('paper');
    buzz();
    selectRoad(i);
    show('路牌');
  }
  function adjust(next: Round) {
    const keep = pending && pool(list, history, next, scope).some((o) => o.id === pending.shop.id);
    update({ round: next, pending: keep ? pending : undefined });
    if (!keep) reveal(false);
  }
  function pick(next: Round, road?: number, accepted = false) {
    const choices = pool(list, history, next, road);
    if (!choices.length) {
      play('block');
      show('没有可选的店啦');
      return;
    }
    if (
      !accepted &&
      list.avoid !== 'yesterday' &&
      list.avoid &&
      choices.length === 1 &&
      choices[0].id === history[0]?.shop.id
    ) {
      play('tap');
      warn({ round: next, road });
      show('只剩上次那家啦');
      return;
    }
    const entries = tickets(choices, next.wishes);
    const shop = draw(entries, () => Crypto.getRandomValues(new Uint32Array(1))[0])!;
    const result: Picked = {
      shop,
      at: Date.now(),
      count: choices.length,
      chance:
        entries.length === choices.length
          ? undefined
          : weight(shop, next.wishes) + '/' + entries.length,
      roadOnly: road !== undefined,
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
    const next = setSkipped(list, round, pending.shop.road, true, pending.shop);
    if (!pool(list, history, next, scope).length) {
      update({ round: next, pending: undefined });
      reveal(false);
      play('block');
      show(scope === undefined ? '没有可选的店啦' : '本轮详情');
      return;
    }
    pick(next, scope);
  }
  const result = visible && pending;
  const reset = () => {
    play('open');
    update({ round: empty(), pending: undefined });
    show('');
    reveal(false);
  };
  return (
    <SafeAreaView edges={['left', 'right']} style={s.page}>
      <View style={[s.frame, { paddingBottom: insets.bottom }]}>
        <StatusBar style={night && !result ? 'light' : 'dark'} />
        {night && !result ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: midnight }]} />
        ) : (
          <Art name="grain" />
        )}
        {result ? (
          <View
            style={[
              s.fill,
              { width: '100%', maxWidth: 680, alignSelf: 'center', paddingTop: insets.top },
            ]}
          >
            <View style={s.bar}>
              <Button sound="paper" label="‹ 路口" action={() => reveal(false)} />
              <Text style={s.smallTitle}>小岔选好啦！</Text>
              <Button sound="paper" label="详情" action={() => show('这次怎么选的')} />
            </View>
            <ScrollView key={pending.at} style={s.fill} contentContainerStyle={{ flexGrow: 1 }}>
              <Image
                style={{
                  width: '100%',
                  height: Math.min(width, 520) * (compact ? 0.5 : 0.83),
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
                <View style={s.mealCard}>
                  <View style={s.adviceHeader}>
                    <Art name="paw" size={19} />
                    <Text style={s.adviceTitle}>小岔的点餐签</Text>
                    {available ? (
                      <Pressable
                        accessibilityRole="button"
                        hitSlop={6}
                        onPress={() => show('抽取设置')}
                      >
                        <Text style={s.adviceLink}>{aiText} ›</Text>
                      </Pressable>
                    ) : (
                      <Text style={s.adviceLink}>{aiText}</Text>
                    )}
                  </View>
                  {!!weatherEndpoint && (
                    <Pressable
                      accessibilityRole="button"
                      style={s.weatherLink}
                      onPress={() => show(offline ? '抽取设置' : '出门天气')}
                    >
                      <Text style={s.adviceLink}>{weatherText} ›</Text>
                    </Pressable>
                  )}
                  <Text style={s.advice} accessibilityLiveRegion="polite">
                    {fortune?.line || meal(pending.shop.name).tip}
                  </Text>
                  {!!followUp && <Text style={s.followUp}>{followUp}</Text>}
                </View>
              </View>
            </ScrollView>
            <View style={{ paddingHorizontal: 16 }}>
              <Button primary label="好，出发！" action={() => confirm(pending.shop)} />
              <View style={s.bar}>
                <Button
                  label={list.avoid ? '换一家' : '再抽一次'}
                  action={() => (list.avoid ? skip() : pick(round, scope))}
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
            <View style={s.fill}>
              <View style={[s.head, { paddingTop: insets.top + 3 }]}>
                {/* Keep the sky behind the transparent treetops and distant paths. */}
                <Sky weather={sceneWeather} night={night} overlap={Math.ceil(height * 0.22)} />
                <View style={s.bar}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="足迹"
                    style={s.icon}
                    onPress={() => {
                      play('paper');
                      show('最近足迹');
                    }}
                  >
                    <Art name={night ? 'pawNight' : 'paw'} size={26} />
                  </Pressable>
                  {/* iOS selects template rendering when loading the image. */}
                  <Image
                    key={night ? 'night' : 'day'}
                    accessibilityLabel="命运的十字路口"
                    source={require('../../assets/art/logo.png')}
                    resizeMode="contain"
                    style={{
                      flex: 1,
                      height: compact ? 43 : Math.min(94, width * 0.155),
                      tintColor: night ? cream : undefined,
                    }}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="设置"
                    style={s.icon}
                    onPress={() => {
                      play('paper');
                      show('抽取设置');
                    }}
                  >
                    <Art name={night ? 'gearNight' : 'gear'} size={28} />
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={s.pill}
                  onPress={() => {
                    play('paper');
                    show('切换清单');
                  }}
                >
                  <PillFrame />
                  <Text numberOfLines={1} style={s.pillText}>
                    {list.name} ▾
                  </Text>
                </Pressable>
              </View>
              <Street
                atmosphere={{ weather: sceneWeather, night, reduced: reduce }}
                list={list}
                options={options}
                blocked={blocked}
                openRoad={openRoad}
                target={moving}
              >
                <NightFooter.Provider value={night}>
                  <View
                    style={[
                      s.caption,
                      night && s.captionNight,
                      (preview || pending) && s.wideCaption,
                    ]}
                  >
                    {preview ? (
                      <View style={s.previewBar}>
                        <Button
                          sound="paper"
                          label={'预览 · ' + preview.name + ' ▾'}
                          action={() => show('天气预览')}
                        />
                        <Button
                          sound="tap"
                          label="下一种"
                          action={() =>
                            setPreview(weathers[(weathers.indexOf(preview) + 1) % weathers.length])
                          }
                        />
                        <Button
                          sound="tap"
                          label={night ? '看白天' : '看夜晚'}
                          action={() => setPreviewNight(!night)}
                        />
                        <Button
                          sound="tap"
                          label="退出"
                          action={() => {
                            setPreview(undefined);
                            setPreviewNight(undefined);
                          }}
                        />
                      </View>
                    ) : (
                      !!weather.summary && (
                        <Pressable
                          accessibilityRole="button"
                          style={s.weather}
                          onPress={() => show('出门天气')}
                        >
                          <Text
                            style={[s.hint, night && s.light]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                          >
                            {weather.summary}
                            {weather.tip ? ' · ' + weather.tip : ''} ›
                          </Text>
                        </Pressable>
                      )
                    )}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="查看本轮详情"
                      onPress={() => {
                        play('paper');
                        show('本轮详情');
                      }}
                      style={s.mode}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={[s.note, night && s.light]}
                      >
                        {restricted
                          ? [
                              wishes.length ? wishes.length + ' 个心愿' : '',
                              skipped ? '跳过 ' + skipped + ' 家' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')
                          : mode.name}
                        {' · ' + options.length + ' 家可选'}
                        {bag && !restricted ? ' · 挎包 ' + bag : ''} ›
                      </Text>
                    </Pressable>
                  </View>
                </NightFooter.Provider>
                <View style={s.footer}>
                  <Button
                    primary
                    label={
                      moving
                        ? '跳过动画'
                        : !list.shops.some((x) => x.enabled)
                          ? '去整理清单'
                          : pending
                            ? '继续上次选择'
                            : '交给小岔！'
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
                </View>
              </Street>
            </View>
            <View style={s.footer}>
              <View style={s.nav}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="心愿"
                  style={s.tab}
                  onPress={() => {
                    play('paper');
                    show('今天的心愿');
                  }}
                >
                  <WishStar size={compact ? 30 : 40} />
                  <Text style={[s.tabText, night && s.light]}>心愿</Text>
                  <View style={[s.underline, !wishes.length && { opacity: 0 }]} />
                </Pressable>
                <Pressable accessibilityRole="button" style={s.tab} onPress={manage}>
                  <Art name="book" size={compact ? 30 : 40} />
                  <Text style={[s.tabText, night && s.light]}>清单</Text>
                </Pressable>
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
        <KeyboardAvoidingView
          enabled={panel === '今天的心愿' && Platform.OS === 'ios'}
          behavior="padding"
          style={s.shade}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => show('')} />
          <PaperFrame>
            <View style={s.bar}>
              <View style={s.sheetHeading}>
                {panel === '今天的心愿' ? (
                  <WishStar size={26} />
                ) : (
                  <Art
                    name={
                      panel === '抽取设置'
                        ? 'gear'
                        : panel === '最近足迹'
                          ? 'paw'
                          : panel === '路牌'
                            ? 'sign'
                            : 'book'
                    }
                    size={25}
                  />
                )}
                <Text numberOfLines={1} adjustsFontSizeToFit style={s.smallTitle}>
                  {panel === '路牌' ? list.roads[roadIndex] : panel}
                </Text>
              </View>
              <Button
                sound="tap"
                label={panel === '本轮详情' || panel === '路牌' ? '完成' : '关闭'}
                action={() => show('')}
              />
            </View>
            <InsideSheet.Provider value={true}>
              <ScrollView
                key={panel}
                style={s.sheetScroll}
                showsVerticalScrollIndicator={false}
                automaticallyAdjustKeyboardInsets={panel !== '今天的心愿'}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 12 }}
              >
                {panel === '出门天气' && (
                  <WeatherPanel
                    key={String(offline)}
                    offline={offline}
                    mode={data.weather}
                    status={weather.status}
                    time={weather.time}
                    toggle={(mode) => {
                      play('tap');
                      save({ ...data, weather: mode });
                    }}
                  />
                )}
                {panel === '昼夜模式' && (
                  <ThemePanel
                    theme={theme}
                    apply={(next) => {
                      save({ ...data, theme: next });
                      setPreviewNight(undefined);
                      setPreview(undefined);
                      refresh(Date.now());
                      reveal(false);
                      show('');
                    }}
                  />
                )}
                {panel === '天气预览' && (
                  <>
                    <View style={s.choices}>
                      {weathers.map((item) => (
                        <Pressable
                          key={item.kind}
                          accessibilityRole="radio"
                          aria-checked={preview === item}
                          style={[s.choice, preview === item && s.chosen]}
                          onPress={() => {
                            play('tap');
                            setPreview(item);
                            reveal(false);
                            show('');
                          }}
                        >
                          {preview === item && <Art name="selected" />}
                          <Text style={[s.link, { color: ink }]}>{item.name}</Text>
                        </Pressable>
                      ))}
                      <Button
                        label={preview ? '退出预览' : '返回设置'}
                        sound="tap"
                        action={() => {
                          setPreview(undefined);
                          setPreviewNight(undefined);
                          show(preview ? '' : '抽取设置');
                        }}
                      />
                    </View>
                    <Text style={s.modeHint}>
                      选天气后可切换昼夜。退出预览后恢复已设的昼夜模式。
                    </Text>
                  </>
                )}
                {panel === '抽取设置' && (
                  <>
                    <View style={s.choices}>
                      {modes.map(({ name, id }) => (
                        <Pressable
                          key={name}
                          accessibilityRole="radio"
                          aria-checked={mode.id === id}
                          style={[
                            s.choice,
                            id === 'yesterday' && { alignSelf: 'center', marginHorizontal: '26%' },
                            mode.id === id && s.chosen,
                          ]}
                          onPress={() => {
                            play('tap');
                            change(
                              data.lists.map((l) => (l === list ? { ...list, avoid: id } : l)),
                              list.id,
                            );
                          }}
                        >
                          {mode.id === id && <Art name="selected" />}
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            style={[s.link, { fontSize: width < 350 ? 15 : 17, color: ink }]}
                          >
                            {name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text
                      accessibilityLiveRegion="polite"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={s.modeHint}
                    >
                      {mode.hint}
                    </Text>
                    {(['fast', 'offline'] as const).map((key) => {
                      if (key === 'offline' && !available && !weatherEndpoint) return null;
                      const label = key === 'fast' ? '极速模式' : '离线模式';
                      return (
                        <SettingSwitch
                          key={key}
                          label={label}
                          value={!!data[key]}
                          change={(value) => save({ ...data, [key]: value })}
                        />
                      );
                    })}
                    {offline && <Text style={s.note}>天气和 AI 已暂停</Text>}
                    {available && <AISwitch key={String(offline)} offline={offline} />}
                    {!!weatherEndpoint && (
                      <Button
                        sound="paper"
                        label={
                          '出门天气 · ' +
                          (data.weather
                            ? offline
                              ? '已暂停'
                              : data.weather === 'auto'
                                ? '自动定位'
                                : data.weather.name
                            : '已关闭') +
                          ' ›'
                        }
                        action={() => show('出门天气')}
                      />
                    )}
                    <Button
                      sound="paper"
                      label={'天气预览' + (preview ? ' · ' + preview.name : '') + ' ›'}
                      action={() => show('天气预览')}
                    />
                    <Button label="重新开始本轮" action={reset} />
                    <View style={s.systemHeading}>
                      <Art name="gear" size={22} />
                      <Text accessibilityRole="header" style={s.smallTitle}>
                        系统设置
                      </Text>
                    </View>
                    <Button
                      sound="paper"
                      label={'昼夜模式 · ' + themeNames[theme.mode] + ' ›'}
                      action={() => show('昼夜模式')}
                    />
                    <SoundSettings />
                    <Text style={s.version}>版本 {Constants.expoConfig?.version}</Text>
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
                    <Button
                      key={shop.id}
                      lines={2}
                      label={shop.name}
                      action={() => confirm(shop)}
                    />
                  ))}
                {panel === '这次怎么选的' && pending && (
                  <Text style={s.row}>
                    本次{pending.roadOnly ? '只在「' + pending.roadName + '」' : ''}从{' '}
                    {pending.count} 家店里抽取。
                    {pending.chance
                      ? '每符合一个偏好就多一张签，这家抽中的概率是 ' + pending.chance
                      : '每家机会相同，抽中的概率是 1/' + pending.count}
                    。只有确认后才计入足迹。
                  </Text>
                )}
                {panel === '只剩上次那家啦' && warning && (
                  <>
                    <Text style={s.note}>要再去一次{history[0]?.shop.name}吗？</Text>
                    <Button
                      label="接受重复"
                      action={() => pick(warning.round, warning.road, true)}
                    />
                    <Button label="重新开始本轮" action={reset} />
                  </>
                )}
                {panel === '没有可选的店啦' && (
                  <>
                    <Text style={s.note}>
                      {list.avoid === 'yesterday'
                        ? '昨天吃过的店已排除，可以换个抽取模式。'
                        : '可以调整心愿、恢复跳过的店，或去清单添加新店。'}
                    </Text>
                    {list.avoid === 'yesterday' && (
                      <Button label="更换抽取模式" action={() => show('抽取设置')} />
                    )}
                    <Button label="查看本轮详情" action={() => show('本轮详情')} />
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
                {panel === '今天的心愿' && (
                  <WishPanel
                    online={!offline && !!data.ai && available}
                    rain={weather.kind === 'rain' || weather.kind === 'storm'}
                    apply={(next) => {
                      if (next.length !== wishes.length || next.some((w) => !wishes.includes(w))) {
                        update({ round: { ...round, wishes: next }, pending: undefined });
                        reveal(false);
                      }
                      play('open');
                      show('');
                    }}
                  />
                )}
                {(panel === '本轮详情' || panel === '路牌') && (
                  <>
                    <Text style={s.note}>
                      {detailRoad === undefined ? '本轮' : '这边'}还有 {candidates.length} 家可选
                    </Text>
                    {detailRoad === undefined && pending && (
                      <Button
                        label={'放下待确认的「' + pending.shop.name + '」'}
                        action={() => update({ pending: undefined })}
                      />
                    )}
                    {(detailRoad === undefined || !!wishes.length) && (
                      <Button
                        label={
                          wishes.length
                            ? wishes.map((w) => labels[w]).join(' · ') + ' ›'
                            : '许个心愿 ›'
                        }
                        lines={3}
                        sound="paper"
                        action={() => show('今天的心愿')}
                      />
                    )}
                    {detailRoad !== undefined && !!rows.length && (
                      <View style={s.bar}>
                        <Button
                          label="本轮都不去"
                          sound="block"
                          action={() => adjust(setSkipped(list, round, detailRoad, true))}
                        />
                        <Button
                          label="全部恢复"
                          sound="open"
                          action={() => adjust(setSkipped(list, round, detailRoad, false))}
                        />
                      </View>
                    )}
                    {!rows.length && (
                      <Button
                        label="去清单添加或开启店铺"
                        action={() => {
                          show('');
                          manage();
                        }}
                      />
                    )}
                    {rows.map((shop) => {
                      const removed = isSkipped(round, shop);
                      const reason = excluded(shop);
                      const hint = removed
                        ? '本轮跳过'
                        : reason
                          ? labels[reason]
                          : !candidates.includes(shop)
                            ? list.avoid === 'yesterday'
                              ? '昨天吃过'
                              : '最近吃过'
                            : weight(shop, wishes) > 1
                              ? '心愿加签'
                              : '';
                      const detail = [
                        detailRoad === undefined
                          ? shop.road === null
                            ? '挎包'
                            : list.roads[shop.road]
                          : '',
                        hint,
                      ]
                        .filter(Boolean)
                        .join(' · ');
                      return (
                        <Pressable
                          key={shop.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: !removed }}
                          onPress={() => {
                            play(removed ? 'open' : 'block');
                            adjust(setSkipped(list, round, shop.road, !removed, shop));
                          }}
                          style={[s.setting, { gap: 8, paddingVertical: 9, paddingHorizontal: 4 }]}
                        >
                          <View style={s.fill}>
                            <Text
                              style={[
                                s.link,
                                { textAlign: 'left', color: removed ? '#937660' : ink },
                              ]}
                            >
                              {shop.name}
                            </Text>
                            {!!detail && (
                              <Text style={{ color: '#855232', fontSize: 16 }}>{detail}</Text>
                            )}
                          </View>
                          <Text style={[s.link, { color: removed ? '#865634' : coral }]}>
                            {removed ? '恢复' : '跳过'}
                          </Text>
                        </Pressable>
                      );
                    })}
                    {detailRoad !== undefined ? (
                      !!candidates.length && (
                        <Button
                          primary
                          label="今天就去这边"
                          action={() => pick(round, detailRoad)}
                        />
                      )
                    ) : (
                      <>
                        {!!wishes.length && (
                          <Button
                            label="清空心愿"
                            action={() => adjust({ ...round, wishes: [] })}
                          />
                        )}
                        {!!skipped && (
                          <Button
                            label="恢复跳过的店"
                            action={() => adjust({ ...round, blocked: [], skipped: [] })}
                          />
                        )}
                        <Button label="重新开始本轮" action={reset} />
                      </>
                    )}
                  </>
                )}
              </ScrollView>
            </InsideSheet.Provider>
          </PaperFrame>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f2e8d4', alignItems: 'center' },
  frame: { width: '100%', maxWidth: 1080, backgroundColor: cream, flex: 1 },
  fill: { flex: 1 },
  clock: {
    fontSize: 19,
    color: ink,
    textAlign: 'center',
    width: 88,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#ffedcb',
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tab: { alignItems: 'center', width: '45%', paddingBottom: 5 },
  tabText: { color: ink, fontSize: 17 },
  underline: {
    width: 32,
    height: 3,
    backgroundColor: coral,
    borderRadius: 3,
    transform: [{ rotate: '-2deg' }],
  },
  light: { color: cream },
  previewBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  weather: { height: 28, justifyContent: 'center' },
  option: {
    borderBottomWidth: 1,
    borderColor: '#b4814e44',
    marginHorizontal: 6,
    paddingVertical: 6,
  },
  checked: { backgroundColor: '#ffdf90aa', borderRadius: 14 },
  head: { alignItems: 'center', paddingTop: 3, paddingBottom: 2 },
  bar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  smallTitle: { fontSize: 25, color: ink, flexShrink: 1 },
  pill: {
    minHeight: 35,
    justifyContent: 'center',
    paddingHorizontal: 20,
    maxWidth: '85%',
    marginTop: 3,
  },
  pillText: { color: ink, fontSize: 19 },
  tap: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  primary: { alignSelf: 'center', width: '92%', height: 68, justifyContent: 'center' },
  primaryContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 6,
    paddingLeft: 8,
    paddingRight: 0,
  },
  primaryText: { flexShrink: 1, fontSize: 31, color: '#fff9ea' },
  link: {
    fontSize: 19,
    color: '#954429',
    textAlign: 'center',
  },
  result: { paddingHorizontal: 16, paddingVertical: 8, gap: 6 },
  mealCard: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderWidth: 1.5,
    borderColor: '#dca96c',
    borderRadius: 19,
    backgroundColor: '#fffae9e6',
    gap: 6,
  },
  adviceHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  adviceTitle: { fontSize: 19, color: ink, flex: 1 },
  adviceLink: { fontSize: 16, color: '#9e4524' },
  advice: { fontSize: 17, lineHeight: 24, color: ink },
  followUp: { fontSize: 16, lineHeight: 22, color: '#785037' },
  weatherLink: {
    borderBottomWidth: 1,
    borderColor: '#e8ca9c',
    minHeight: 40,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  red: { fontSize: 21, textAlign: 'center', color: coral },
  big: { fontSize: 42, color: ink, textAlign: 'center' },
  caption: {
    alignSelf: 'center',
    maxWidth: '94%',
    marginBottom: 8,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: '#fff7e7bf',
  },
  captionNight: { backgroundColor: '#232641bf' },
  wideCaption: { width: '94%', maxWidth: 596, paddingHorizontal: 0 },
  footer: {
    paddingBottom: 7,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingHorizontal: 12,
  },
  hint: { color: '#73432c', fontSize: 17, textAlign: 'center' },
  mode: { minHeight: 39, justifyContent: 'center' },
  note: { textAlign: 'center', color: '#73432c', fontSize: 18, lineHeight: 26 },
  nav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderColor: '#edd7bb',
    paddingTop: 4,
  },
  shade: {
    backgroundColor: '#3f220f80',
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  sheetHeading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 6 },
  choices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: 12,
  },
  choice: {
    width: '48%',
    minHeight: 45,
    borderWidth: 1.5,
    borderColor: '#d7aa70',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fffaebaa',
  },
  chosen: { backgroundColor: 'transparent', borderWidth: 0 },
  modeHint: {
    fontSize: 16,
    lineHeight: 22,
    color: '#845737',
    textAlign: 'center',
    marginBottom: 6,
  },
  version: { marginTop: 22, fontSize: 15, color: '#855d41', textAlign: 'center' },
  systemHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    marginBottom: 12,
    paddingLeft: 12,
  },
  setting: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: '#d7aa7080',
  },
  sheetScroll: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  row: { color: ink, fontSize: 18, lineHeight: 28, padding: 8 },
});
