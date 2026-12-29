import { Text, TextInput } from './Typography';
import { AppSwitch } from './AppSwitch';
import Svg, { Path } from 'react-native-svg';
import { Art, PillFrame, PaperFrame } from './Art';
import { useSound, type Effect } from './Audio';
import { useEffect, useRef, useState } from 'react';
import { useNetworkState } from 'expo-network';
import { endpoint } from './fortune';
import { useGame } from './state';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { marker, maxStreetRoads, remapRoads } from './roads';
import {
  matches,
  shopTags,
  suggestTags,
  toggleTag,
  type ShopTag,
  type List,
  type Shop,
} from './engine';
import labels from './wishes.json';

type Props = {
  lists: List[];
  activeId: string;
  blocked: number[];
  skipped: string[];
  available: number;
  onChange: (lists: List[], activeId: string, paused?: number[]) => void;
  onClose: () => void;
};

type Editor = { kind: 'tags' } | { kind: 'list'; create: boolean } | { kind: 'shop'; shop?: Shop };

const defaultRoads = ['直走', '往左', '往右', '回头'];
const ink = '#502D1E';

const muted = '#865E43';

const angles: Record<string, number> = {
  '↑': -90,
  '↗': -45,
  '→': 0,
  '↘': 45,
  '↓': 90,
  '↙': 135,
  '←': 180,
  '↖': 225,
};

function InkMark({ symbol }: { symbol: string }) {
  const plus = symbol === '+';
  if (!plus && !(symbol in angles)) return <Text style={s.chipText}>{symbol}</Text>;
  return (
    <View style={s.mark}>
      <Svg width={21} height={21} viewBox="0 0 24 24">
        <Path
          fill={plus ? '#b74924' : '#874420'}
          transform={plus ? undefined : `rotate(${angles[symbol]} 12 12)`}
          d={
            plus
              ? 'M10.3 3Q10.6 1 13.4 2.5L13.8 10L21 9.7Q23 10 21.6 13L14 13.6L13.7 21Q12.8 23 10.3 21.5L10 14L3 14.5Q.8 14 2.3 11L10.2 10.4Z'
              : 'M2 11Q5 9.7 15.5 10.4L11.7 6Q10.3 3.3 13.6 3.9Q17 6 21.9 11Q23 12.5 20.7 14.2L13.4 20Q10.6 20.1 11.6 17.3L16.3 13.4Q9 14 2.8 13.9Q1 13.3 2 11Z'
          }
        />
      </Svg>
    </View>
  );
}

function Chip({
  label,
  selected = false,
  symbol,
  onPress,
}: {
  label: string;
  selected?: boolean;
  symbol?: string;
  onPress: () => void;
}) {
  const { play } = useSound();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        play('tap');
        onPress();
      }}
      style={({ pressed }) => [s.chip, pressed && s.pressed]}
    >
      <PillFrame />
      {selected && <View pointerEvents="none" style={s.selected} />}
      {symbol && <InkMark symbol={symbol} />}
      <Text style={[s.chipText, selected && s.selectedText]}>{label}</Text>
    </Pressable>
  );
}

function Action({
  label,
  onPress,
  disabled = false,
  sound = 'save',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  sound?: Effect;
}) {
  const { play } = useSound();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        play(sound);
        onPress();
      }}
      style={({ pressed }) => [s.action, disabled && s.disabled, pressed && s.pressed]}
    >
      <Art name="paint" />
      <Text style={s.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function Header({ title, back, onPress }: { title: string; back: string; onPress: () => void }) {
  const { play } = useSound();
  return (
    <View style={s.header}>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          play('paper');
          onPress();
        }}
        style={s.back}
      >
        <Text style={s.link}>‹ {back}</Text>
      </Pressable>
      <View style={s.heading}>
        <Art name="book" size={30} />
        <Text accessibilityRole="header" style={s.title}>
          {title}
        </Text>
      </View>
    </View>
  );
}

function DeleteButton({
  question,
  label,
  onDelete,
}: {
  question: string;
  label: string;
  onDelete: () => void;
}) {
  const { play } = useSound();
  const [confirm, setConfirm] = useState(false);
  if (!confirm)
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          play('tap');
          setConfirm(true);
        }}
        style={s.remove}
      >
        <Text style={s.danger}>{label}</Text>
      </Pressable>
    );
  return (
    <View style={s.card}>
      <Text style={s.danger}>{question}</Text>
      <View style={s.row}>
        <Chip label="取消" onPress={() => setConfirm(false)} />
        <Pressable
          accessibilityRole="button"
          style={s.remove}
          onPress={() => {
            play('block');
            onDelete();
          }}
        >
          <Text style={s.danger}>确认删除</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ListEditor({
  list,
  lists,
  create,
  blocked,
  onCancel,
  onChange,
}: {
  list: List;
  create: boolean;
  onCancel: () => void;
} & Pick<Props, 'lists' | 'onChange' | 'blocked'>) {
  const [name, setName] = useState(create ? '' : list.name);
  const { play } = useSound();
  const [roads, setRoads] = useState(() =>
    (create ? defaultRoads : list.roads).map((name, index) => ({
      name,
      origin: index as number | null,
      paused: !create && blocked.includes(index),
    })),
  );
  const mapping = remapRoads(roads);
  const removed = create
    ? 0
    : list.shops.filter((shop) => shop.road !== null && mapping.shop(shop).road === null).length;
  const trimmed = roads.map((road) => road.name.trim());
  const duplicate = lists.some(
    (item) => (create || item.id !== list.id) && item.name === name.trim(),
  );
  const error = duplicate
    ? '这个清单名已经用过啦'
    : trimmed.includes('')
      ? '给每块路牌取个名字吧'
      : new Set(trimmed).size !== trimmed.length
        ? '路牌重名啦，换个好认的名字吧'
        : '';

  function save() {
    const changes = { name: name.trim(), roads: trimmed };
    if (create) {
      const id = 'list-' + Date.now();
      onChange([...lists, { id, ...changes, shops: [], avoid: 1 }], id, mapping.blocked);
    } else {
      onChange(
        lists.map((item) =>
          item.id === list.id ? { ...item, ...changes, shops: item.shops.map(mapping.shop) } : item,
        ),
        list.id,
        mapping.blocked,
      );
    }
  }
  function remove() {
    const remaining = lists.filter((item) => item.id !== list.id);
    if (remaining.length) onChange(remaining, remaining[0].id);
  }
  return (
    <>
      <View style={s.row}>
        <Text accessibilityRole="header" style={[s.label, s.fill]}>
          {create ? '新建清单' : '编辑清单与路牌'}
        </Text>
        <Pressable accessibilityRole="button" onPress={onCancel}>
          <Text style={s.link}>取消</Text>
        </Pressable>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.editorBody}
      >
        <Text style={s.note}>清单名字</Text>
        <TextInput
          style={s.input}
          accessibilityLabel="清单名字"
          value={name}
          onChangeText={setName}
          placeholder="例如，周末去哪儿"
          placeholderTextColor={muted}
          returnKeyType="done"
        />
        <View style={s.editorBody}>
          <Text style={s.label}>路牌分类 · {roads.length}</Text>
          <Text style={s.note}>
            {roads.length > maxStreetRoads
              ? '首页用列表展示'
              : '首页显示 ' + roads.length + ' 条路'}{' '}
            · 关闭仅本轮生效
          </Text>
          {roads.map((road, index) => (
            <View key={index} style={s.roadField}>
              <InkMark symbol={marker(roads.length, index)} />
              <TextInput
                style={[s.input, s.fill, { width: 0, minWidth: 0, paddingHorizontal: 7 }]}
                accessibilityLabel={'路牌 ' + (index + 1)}
                value={road.name}
                placeholder={'分类名称'}
                placeholderTextColor={muted}
                onChangeText={(value) =>
                  setRoads(roads.map((item, i) => (i === index ? { ...item, name: value } : item)))
                }
              />
              <AppSwitch
                accessibilityLabel={'本轮启用路牌' + road.name}
                value={!road.paused}
                onValueChange={(enabled) => {
                  play(enabled ? 'open' : 'block');
                  setRoads(
                    roads.map((item, i) => (i === index ? { ...item, paused: !enabled } : item)),
                  );
                }}
              />
              {roads.length > 1 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'移除路牌 ' + (index + 1)}
                  style={s.minus}
                  onPress={() => {
                    play('block');
                    setRoads(roads.filter((_, i) => i !== index));
                  }}
                >
                  <Text style={s.danger}>移除</Text>
                </Pressable>
              )}
            </View>
          ))}
          <Chip
            symbol="+"
            label="添加路牌"
            onPress={() => setRoads([...roads, { name: '', origin: null, paused: false }])}
          />
          {removed > 0 && <Text style={s.note}>保存后，{removed} 家店会移到挎包。</Text>}
        </View>
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={s.danger}>
            {error}
          </Text>
        )}

        {!create && lists.length > 1 && (
          <DeleteButton
            label="删除清单"
            onDelete={remove}
            question={`删除「${list.name}」及其中的 ${list.shops.length} 家店？删除后无法恢复。`}
          />
        )}
      </ScrollView>
      <Action
        label={create ? '创建清单' : '保存清单'}
        disabled={!name.trim() || !!error}
        onPress={save}
      />
    </>
  );
}

function tagName(tag: ShopTag) {
  return tag === 'noodles' ? '面食' : tag === 'inside' ? '园区内' : labels[tag];
}
function TagChips({
  shop,
  roadName,
  change,
}: {
  shop: Shop;
  roadName: string;
  change: (next: Shop) => void;
}) {
  return (
    <View style={s.wrap}>
      {shopTags.map((tag) => (
        <Chip
          key={tag}
          label={tagName(tag)}
          selected={matches(shop, tag, roadName)}
          onPress={() => change(toggleTag(shop, tag, roadName))}
        />
      ))}
    </View>
  );
}

function GenerateTags({ names, apply }: { names: string[]; apply: (rows: string[][]) => void }) {
  const { data } = useGame();
  const network = useNetworkState();
  const offline =
    data.offline || network.isConnected === false || network.isInternetReachable === false;
  const [waiting, busy] = useState(false);
  const [note, report] = useState('');
  const controller = useRef<AbortController | null>(null);
  const enabled = !!endpoint && !!data.ai && !offline;
  useEffect(() => () => controller.current?.abort(), [enabled]);
  async function run() {
    if (!enabled || controller.current) return;
    const request = new AbortController();
    controller.current = request;
    const timer = setTimeout(() => request.abort(), 12000);
    busy(true);
    report('');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: request.signal,
        headers: { 'Content-Type': 'application/json', 'X-Crossroads-Context': 'tags' },
        body: JSON.stringify({ names }),
      });
      if (response.status !== 200) throw Error();
      const rows = (await response.json()).tags;
      if (
        !Array.isArray(rows) ||
        rows.length !== names.length ||
        !rows.every(Array.isArray) ||
        request.signal.aborted
      )
        throw Error();
      apply(rows);
      report(
        rows.some((row) => row.length)
          ? '已补充建议，可点标签调整，保存后生效。'
          : '店名线索不够，可以手动选择。',
      );
    } catch {
      report('没拿到建议，原标签已保留。');
    } finally {
      clearTimeout(timer);
      busy(false);
      controller.current = null;
    }
  }
  if (!endpoint || !names.length) return null;
  if (!enabled)
    return (
      <Text style={s.note}>
        {offline ? '离线中，可手动选标签。' : '想让小岔帮忙标注？在设置里开启 AI。'}
      </Text>
    );
  if (names.some((n) => n.length > 80))
    return <Text style={s.note}>店名超过 80 字，请缩短后再试。</Text>;
  return (
    <>
      <Text style={s.note}>
        点下方按钮会将{names.length === 1 ? '这家店的名称' : '本页 ' + names.length + ' 个店名'}发给
        DeepSeek，仅用于推荐餐饮标签。
      </Text>
      {waiting ? (
        <Text style={s.note} accessibilityLiveRegion="polite">
          小岔正在看店名…
        </Text>
      ) : (
        <Chip label="AI 生成标签" onPress={run} />
      )}
      {!!note && (
        <Text style={s.note} accessibilityLiveRegion="polite">
          {note}
        </Text>
      )}
    </>
  );
}

function TagReview({
  list,
  save,
  onCancel,
}: {
  list: List;
  save: (shops: Shop[]) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(list.shops);
  const [start, page] = useState(0);
  const [expanded, expand] = useState('');
  const shops = draft.slice(start, start + 10);
  const end = start + shops.length;
  function move(index: number) {
    page(index);
    expand('');
  }
  return (
    <>
      <Header title="心愿标签" back="取消" onPress={onCancel} />
      <ScrollView key={start} contentContainerStyle={s.body}>
        {!!endpoint && (
          <View style={s.banner}>
            <GenerateTags
              names={shops.map((s) => s.name)}
              apply={(rows) =>
                setDraft((prev) =>
                  prev.map((shop, i) =>
                    i >= start && i < end ? suggestTags(shop, rows[i - start]) : shop,
                  ),
                )
              }
            />
          </View>
        )}
        {draft.length > 10 && (
          <View style={s.row}>
            {start > 0 && <Chip label="上一页" onPress={() => move(start - 10)} />}
            <Text style={s.note}>
              {start + 1}–{end} / {draft.length}
            </Text>
            {end < draft.length && <Chip label="下一页" onPress={() => move(end)} />}
          </View>
        )}
        <Text style={s.note}>点店名调整。距离、价格和出餐快慢由你标记。</Text>
        <View style={s.rows}>
          {shops.map((shop, i) => {
            const roadName = shop.road === null ? '' : list.roads[shop.road];
            const open = expanded === shop.id;
            const tags = shopTags.filter((tag) => matches(shop, tag, roadName));
            return (
              <View key={shop.id} style={[i > 0 && s.divider, { paddingVertical: 4 }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  accessibilityLabel={'调整' + shop.name}
                  style={s.row}
                  onPress={() => expand(open ? '' : shop.id)}
                >
                  <View style={s.shop}>
                    <Text style={s.shopName}>{shop.name}</Text>
                    <Text style={s.note}>{tags.map(tagName).join(' · ') || '还没有标签'}</Text>
                  </View>
                  <Text style={s.link}>{open ? '收起' : '调整'}</Text>
                </Pressable>
                {open && (
                  <TagChips
                    shop={shop}
                    roadName={roadName}
                    change={(next) =>
                      setDraft((prev) => prev.map((item) => (item.id === shop.id ? next : item)))
                    }
                  />
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <Action label="保存标签" onPress={() => save(draft)} />
    </>
  );
}

function ShopEditor({
  list,
  shop,
  onCancel,
  save,
}: {
  list: List;
  shop?: Shop;
  onCancel: () => void;
  save: (shops: Shop[]) => void;
}) {
  const [text, setText] = useState(shop?.name ?? '');
  const [draft, setDraft] = useState<Shop>(shop ?? { id: '', name: '', enabled: true, road: null });
  const [road, setRoad] = useState<number | null>(shop?.road ?? null);
  const existing = new Set(
    list.shops.filter((item) => item.id !== shop?.id).map((item) => item.name.trim()),
  );
  const lines = text
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const names = [...new Set(lines)].filter((name) => !existing.has(name));
  const duplicates = lines.length - names.length;
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const current = suggestTags(
    { ...draft, name: names.length === 1 ? names[0] : '', road },
    suggestions,
  );
  const roadName = road === null ? '' : list.roads[road];

  function submit() {
    if (!names.length) return;
    if (shop) {
      save(list.shops.map((item) => (item.id === shop.id ? current : item)));
    } else {
      const prefix = 'shop-' + Date.now() + '-';
      const additions = names.map((name, i) => ({
        id: prefix + i,
        name,
        road,
        enabled: true,
        tags: current.tags,
        ignoredTags: current.ignoredTags,
      }));
      save([...additions, ...list.shops]);
    }
  }

  return (
    <>
      <Header title={shop ? '编辑店铺' : '添加店铺'} back="取消" onPress={onCancel} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <Text style={s.label}>{shop ? '店名' : '每行一家，支持批量粘贴'}</Text>
        <TextInput
          accessibilityLabel="店名"
          value={text}
          onChangeText={(value) => {
            setText(value);
            setSuggestions([]);
          }}
          multiline={!shop}
          style={[s.input, !shop && s.batch]}
          placeholder={shop ? '店名' : '兰州拉面\n老王砂锅\n小林食堂'}
          placeholderTextColor="#99775E"
        />
        {duplicates > 0 && (
          <Text accessibilityLiveRegion="polite" style={s.danger}>
            {shop ? '清单里已经有这家店了' : `已跳过 ${duplicates} 个重复店名`}
          </Text>
        )}
        <View style={s.card}>
          <Text style={s.label}>挂在哪块路牌下？</Text>
          <View style={s.wrap}>
            <Chip label="先放挎包" selected={road === null} onPress={() => setRoad(null)} />
            {list.roads.map((name, i) => (
              <Chip
                key={i}
                symbol={marker(list.roads.length, i)}
                label={name}
                selected={road === i}
                onPress={() => setRoad(i)}
              />
            ))}
          </View>
          <Text style={s.note}>挎包里的店照常参与抽取，临时封路不会影响它们。</Text>
        </View>
        <View style={s.card}>
          <Text style={s.label}>心愿标签 · 选填</Text>
          {names.length === 1 && (
            <GenerateTags key={names[0]} names={names} apply={(rows) => setSuggestions(rows[0])} />
          )}
          <TagChips
            shop={current}
            roadName={roadName}
            change={(next) =>
              setDraft({
                ...next,
                tags: next.tags?.filter(
                  (tag) => !suggestions.includes(tag) || draft.tags?.includes(tag),
                ),
              })
            }
          />
          {names.length > 1 && (
            <Text style={s.note}>手选标签会用于这批店。添加后可在「心愿标签」中逐家生成。</Text>
          )}
        </View>
        <Action
          label={shop ? '保存店铺' : names.length ? `添加 ${names.length} 家店` : '添加店铺'}
          disabled={!names.length}
          onPress={submit}
        />
        {shop && (
          <DeleteButton
            label="删除店铺"
            question={`从清单中删除「${shop.name}」？`}
            onDelete={() => save(list.shops.filter((item) => item.id !== shop.id))}
          />
        )}
      </ScrollView>
    </>
  );
}

export default function Lists({
  lists,
  activeId,
  blocked,
  skipped,
  available,
  onChange,
  onClose,
}: Props) {
  const { play } = useSound();
  const [editor, setEditor] = useState<Editor | null>(null);
  const list = lists.find((item) => item.id === activeId) ?? lists[0];
  const cancel = () => setEditor(null);
  function finish(next: List[], id: string, paused?: number[]) {
    onChange(next, id, paused);
    cancel();
  }
  function saveShops(shops: Shop[]) {
    finish(
      lists.map((item) => (item.id === list.id ? { ...list, shops } : item)),
      list.id,
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={s.page}>
      <Art name="grain" />
      {editor?.kind === 'list' && (
        <Modal transparent animationType="fade" onRequestClose={cancel}>
          <KeyboardAvoidingView behavior="padding" style={s.shade}>
            <PaperFrame>
              <ListEditor
                list={list}
                lists={lists}
                blocked={blocked}
                create={editor.create}
                onCancel={cancel}
                onChange={finish}
              />
            </PaperFrame>
          </KeyboardAvoidingView>
        </Modal>
      )}
      {editor?.kind === 'tags' ? (
        <TagReview list={list} save={saveShops} onCancel={cancel} />
      ) : editor?.kind === 'shop' ? (
        <ShopEditor list={list} shop={editor.shop} onCancel={cancel} save={saveShops} />
      ) : (
        <>
          <Header title="我的清单" back="路口" onPress={onClose} />
          <ScrollView contentContainerStyle={s.body}>
            <View style={s.wrap}>
              {lists.map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={item.id === list.id}
                  onPress={() => onChange(lists, item.id)}
                />
              ))}
              <Chip
                symbol="+"
                label="新建清单"
                onPress={() => setEditor({ kind: 'list', create: true })}
              />
            </View>
            <View style={s.banner}>
              <View style={s.row}>
                <Text style={[s.label, s.fill]}>{list.name}</Text>
                <Chip
                  label="编辑清单与路牌"
                  onPress={() => setEditor({ kind: 'list', create: false })}
                />
              </View>
              <View style={s.row}>
                <Text style={[s.note, s.fill]}>
                  共 {list.shops.length} 家 · 本轮 {available} 家可选
                </Text>
                {!!list.shops.length && (
                  <Chip label="心愿标签" onPress={() => setEditor({ kind: 'tags' })} />
                )}
              </View>
            </View>
            <Action sound="paper" label="＋ 添加店铺" onPress={() => setEditor({ kind: 'shop' })} />
            {list.shops.length ? (
              <View style={s.rows}>
                {list.shops.map((shop, i) => (
                  <View key={shop.id} style={[s.shopRow, i > 0 && s.divider]}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={'编辑' + shop.name}
                      onPress={() => {
                        play('paper');
                        setEditor({ kind: 'shop', shop });
                      }}
                      style={s.shop}
                    >
                      <Text style={[s.shopName, !shop.enabled && s.off]}>{shop.name}</Text>
                      <View style={s.direction}>
                        {shop.road !== null && (
                          <InkMark symbol={marker(list.roads.length, shop.road)} />
                        )}
                        <Text style={[s.note, s.fill]}>
                          {shop.road === null ? '小岔的挎包' : list.roads[shop.road]}
                          {!shop.enabled
                            ? ' · 已停用'
                            : skipped.includes(shop.id) ||
                                (shop.road !== null && blocked.includes(shop.road))
                              ? ' · 本轮跳过'
                              : ''}
                        </Text>
                      </View>
                    </Pressable>
                    <AppSwitch
                      hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
                      accessibilityLabel={'启用' + shop.name}
                      value={shop.enabled}
                      trackColor={{ true: '#7AA371', false: '#E8D7C5' }}
                      onValueChange={(enabled) => {
                        play(enabled ? 'open' : 'tap');
                        saveShops(
                          list.shops.map((item) =>
                            item.id === shop.id ? { ...item, enabled } : item,
                          ),
                        );
                      }}
                    />
                  </View>
                ))}
              </View>
            ) : (
              <View style={s.card}>
                <Text style={s.label}>小岔的挎包还是空的</Text>
                <Text style={s.note}>粘贴几家常去的店，每行一家。以后再给它们挂路牌也行。</Text>
              </View>
            )}
          </ScrollView>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFF8E9' },
  fill: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  header: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 62,
    borderBottomWidth: 1,
    borderColor: '#c6935680',
  },
  back: { position: 'absolute', left: 18, justifyContent: 'center', minHeight: 44 },
  link: { fontSize: 18, color: '#9D432B', paddingVertical: 12 },
  title: { color: ink, fontSize: 26, letterSpacing: 1 },
  body: { padding: 18, gap: 16, paddingBottom: 42 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    maxWidth: '100%',
    paddingHorizontal: 16,
    minHeight: 43,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    justifyContent: 'center',
  },
  chipText: { color: ink, fontSize: 17, flexShrink: 1 },
  selected: {
    ...StyleSheet.absoluteFill,
    margin: 3,
    borderRadius: 24,
    backgroundColor: '#f9bb4b85',
  },
  selectedText: { color: '#863514' },
  action: { alignItems: 'center', justifyContent: 'center', height: 59, paddingBottom: 5 },
  actionLabel: { color: '#fff9ea', fontSize: 23 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
  banner: {
    backgroundColor: '#ffe2a6ba',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 5,
  },
  label: { color: ink, fontSize: 18 },
  note: { color: muted, fontSize: 16, lineHeight: 23 },
  danger: { color: '#B43824', fontSize: 15 },
  remove: { paddingVertical: 14, alignItems: 'center' },
  rows: {
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: '#fffaf0c9',
    borderColor: '#c6935680',
    borderWidth: 1,
  },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shop: { flex: 1, paddingVertical: 13, gap: 3 },
  shopName: { color: ink, fontSize: 18 },
  off: { color: muted, textDecorationLine: 'line-through' },
  divider: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#EFDFCD' },
  card: {
    backgroundColor: '#fffaf0c9',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#c6935680',
    padding: 16,
    gap: 12,
  },
  input: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderColor: '#DBBE9E',
    borderWidth: 1.5,
    color: ink,
    fontSize: 17,
    minHeight: 48,
  },
  batch: { height: 145, textAlignVertical: 'top', lineHeight: 24 },
  minus: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 21, height: 21, flexShrink: 0 },
  direction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shade: {
    flex: 1,
    backgroundColor: '#3f220f80',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  editorBody: { gap: 9, paddingBottom: 6 },
  roadField: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
