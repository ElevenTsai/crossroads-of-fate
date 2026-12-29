import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Art, PillFrame } from './Art';
import { Text, TextInput } from './Typography';
import { useSound } from './Audio';
import { endpoint } from './fortune';
import { interpret } from './intent';
import { filters, preferences, matches, pool, weight, type Wish } from './engine';
import { useGame } from './state';
import labels from './wishes.json';

export function WishStar({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        d="M8 19 Q7 17 11 16 L19 15 Q24 3 26 5 Q28 4 32 15 Q45 16 44 19 L35 28 Q39 42 35 41 L24 35 Q13 42 12 39 L14 28 Z"
        fill="#f6ad36"
        stroke="#743f22"
        strokeWidth={2.3}
        strokeLinejoin="round"
      />
      <Path
        d="M10 18 L20 17 Q25 5 26 8 L30 17 L41 18 L32 26 L34 36 L25 31 L15 36 L17 26Z"
        fill="#ffdb69"
      />
      <Path
        d="M18 20 l3 -1 3 -6 M4 10 l4 3 M12 5 l1 4 M40 33 l4 1"
        fill="none"
        stroke="#fff1bb"
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <Path
        d="M20 23 l0 2 M29 23 l0 2 M23 27 q2 2 4 0"
        fill="none"
        stroke="#793f20"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function WishPanel({
  online,
  rain,
  apply,
}: {
  online: boolean;
  rain: boolean;
  apply: (next: Wish[]) => void;
}) {
  const {
    list,
    journal: { history, round },
  } = useGame();
  const { play } = useSound();
  const [picked, set] = useState<Wish[]>(round.wishes ?? []);
  const [text, edit] = useState('');
  const [hint, say] = useState('');
  const [reviewed, review] = useState(false);
  const needsReview = !!text.trim() && !reviewed;
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [online]);
  const options = pool(list, history, { ...round, wishes: picked });
  const canApply = !busy && (needsReview || !picked.length || options.length > 0);
  const boosted = options.filter((shop) => weight(shop, picked) > 1).length;
  const missing = preferences.filter(
    (w) => picked.includes(w) && !options.some((shop) => matches(shop, w)),
  );
  function choose(w: Wish) {
    play('tap');
    set(picked.includes(w) ? picked.filter((k) => k !== w) : [...picked, w]);
    say('');
  }
  async function understand(ai: boolean) {
    Keyboard.dismiss();
    const input = text.trim();
    if (!input || busy || active.current) return;
    const local = interpret(input);
    let result = local;
    let fallback = false;
    if (ai && online) {
      const controller = new AbortController();
      active.current = controller;
      const timer = setTimeout(() => controller.abort(), 7000);
      setBusy(true);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Crossroads-Context': 'wish' },
          body: JSON.stringify({ text: input }),
          signal: controller.signal,
        });
        if (response.status !== 200) throw Error();
        const value = (await response.json()).wishes;
        if (!Array.isArray(value)) throw Error();
        result = value.filter(
          (key): key is Wish =>
            typeof key === 'string' && Object.prototype.hasOwnProperty.call(labels, key),
        );
      } catch {
        fallback = true;
      } finally {
        clearTimeout(timer);
        setBusy(false);
        active.current = null;
      }
    }
    review(true);
    set((prev) => [...new Set([...prev, ...result])]);
    say(
      (fallback ? 'AI 没接上，先用本机识别。' : '') +
        (result.length
          ? '听到啦！' + result.map((w) => labels[w]).join('、') + '。可点标签调整。'
          : '没听懂这一句，直接点标签吧。') +
        (/昨天|上次|最近[一二三123]次/.test(input) ? ' 历史避让请到抽取设置里选择。' : ''),
    );
  }
  function chip(w: Wish) {
    const on = picked.includes(w);
    return (
      <Pressable
        key={w}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        onPress={() => choose(w)}
        style={s.chip}
      >
        <PillFrame />
        {on && <Art name="selected" />}
        <Text style={[s.text, on && s.selected]}>{labels[w]}</Text>
      </Pressable>
    );
  }
  return (
    <>
      <Text style={s.head}>{rain ? '外面有雨，想少走几步吗？' : '今天想吃点什么？'}</Text>
      <View style={s.wrap}>{preferences.map(chip)}</View>
      <Text style={s.head}>这轮一定要遵守</Text>
      <View style={s.wrap}>{filters.map(chip)}</View>
      {(picked.includes('inside') || picked.includes('noNoodles')) && (
        <Text style={s.tip}>按店名、路牌和店铺标签识别，可在本轮详情核对。</Text>
      )}
      <Text style={s.note} accessibilityLiveRegion="polite">
        {options.length
          ? '还有 ' +
            options.length +
            ' 家可选' +
            (boosted ? ' · ' + boosted + ' 家更容易抽到' : '')
          : '没有合适的店啦，松一松条件吧'}
      </Text>
      {!!missing.length && !!options.length && (
        <Text style={s.tip}>
          {missing.map((k) => labels[k]).join('、')}暂无匹配，可在清单里给店铺加标签。
        </Text>
      )}
      <TextInput
        accessibilityLabel="说说心愿"
        placeholder="比如，不想吃面，想省点钱"
        placeholderTextColor="#966e51"
        maxLength={100}
        value={text}
        editable={!busy}
        onChangeText={(t) => {
          edit(t);
          review(false);
          say('');
        }}
        style={s.input}
        returnKeyType="done"
        onSubmitEditing={() => understand(false)}
      />
      {!!text.trim() && (
        <>
          {online && (
            <View style={s.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => understand(true)}
                style={s.action}
              >
                <Text style={s.text}>{busy ? '想一想…' : 'AI 解读'}</Text>
              </Pressable>
            </View>
          )}
          {online && (
            <Text style={s.tip}>点「AI 解读」会将这句话发给 DeepSeek，请勿填写隐私信息。</Text>
          )}
        </>
      )}
      {!!hint && (
        <Text accessibilityLiveRegion="polite" style={s.note}>
          {hint}
        </Text>
      )}
      <View style={s.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={s.action}
          onPress={() => {
            set([]);
            say('');
            edit('');
            play('tap');
          }}
        >
          <Text style={s.text}>清空心愿</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!canApply}
          style={[s.action, { opacity: canApply ? 1 : 0.45 }]}
          onPress={() => (needsReview ? understand(false) : apply(picked))}
        >
          <Art name="paint" />
          <Text style={s.done}>{needsReview ? '本机识别' : '许愿完成'}</Text>
        </Pressable>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  head: { color: '#65381f', fontSize: 19, marginTop: 9, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 42, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 13 },
  text: { color: '#733c23', fontSize: 17 },
  selected: { color: '#72291c' },
  input: {
    fontSize: 17,
    minHeight: 46,
    color: '#512c1c',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderColor: '#ae714c',
    backgroundColor: '#ffedcb88',
    borderRadius: 10,
    marginVertical: 8,
  },
  actions: { flexDirection: 'row', alignItems: 'center', marginVertical: 5, gap: 6 },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 49 },
  note: { fontSize: 17, color: '#923d25', lineHeight: 23, textAlign: 'center', marginTop: 10 },
  tip: { fontSize: 15, color: '#795139', lineHeight: 21, marginVertical: 4 },
  done: { fontSize: 19, color: '#fffbee', paddingBottom: 4 },
});
