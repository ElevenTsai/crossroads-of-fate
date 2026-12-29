import { useSound, type Effect } from './Audio';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { List, Shop } from './engine';

type Props = {
  lists: List[];
  activeId: string;
  onChange: (lists: List[], activeId: string) => void;
  onClose: () => void;
};

type Editor = { kind: 'list'; create: boolean } | { kind: 'shop'; shop?: Shop };
const arrows = ['↑', '←', '→', '↓'];
const defaultRoads = ['直走', '往左', '往右', '回头'];
const ink = '#502D1E';
const coral = '#E75336';
const muted = '#865E43';

function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const { play } = useSound();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        play('tap');
        onPress();
      }}
      style={({ pressed }) => [s.chip, selected && s.selected, pressed && s.pressed]}
    >
      <Text style={s.chipText}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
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
      <Text accessibilityRole="header" style={s.title}>
        {title}
      </Text>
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
  onCancel,
  onChange,
}: {
  list: List;
  create: boolean;
  onCancel: () => void;
} & Pick<Props, 'lists' | 'onChange'>) {
  const [name, setName] = useState(create ? '' : list.name);
  const [roads, setRoads] = useState(create ? defaultRoads : list.roads);
  const trimmed = roads.map((road) => road.trim());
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
      onChange([...lists, { id, ...changes, shops: [], avoid: 1 }], id);
    } else {
      onChange(
        lists.map((item) => (item.id === list.id ? { ...item, ...changes } : item)),
        list.id,
      );
    }
  }
  function remove() {
    const remaining = lists.filter((item) => item.id !== list.id);
    if (remaining.length) onChange(remaining, remaining[0].id);
  }
  return (
    <>
      <Header title={create ? '新建清单' : '编辑清单'} back="取消" onPress={onCancel} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <Text style={s.label}>清单名字</Text>
        <TextInput
          style={s.input}
          accessibilityLabel="清单名字"
          value={name}
          onChangeText={setName}
          placeholder="例如，周末去哪儿"
          placeholderTextColor={muted}
          returnKeyType="done"
        />
        <View style={s.card}>
          <Text style={s.label}>路牌上的字</Text>
          <Text style={s.note}>用大家熟悉的地标，改名不会改变店铺归属。</Text>
          {roads.map((road, index) => (
            <View key={index} style={s.roadField}>
              <Text style={s.arrow}>{arrows[index]}</Text>
              <TextInput
                style={[s.input, s.fill]}
                accessibilityLabel={['上方路牌', '左边路牌', '右边路牌', '下方路牌'][index]}
                value={road}
                placeholder={defaultRoads[index]}
                placeholderTextColor={muted}
                onChangeText={(value) =>
                  setRoads(roads.map((item, i) => (i === index ? value : item)))
                }
              />
            </View>
          ))}
        </View>
        {!!error && (
          <Text accessibilityLiveRegion="polite" style={s.danger}>
            {error}
          </Text>
        )}
        <Action
          label={create ? '创建清单' : '保存清单'}
          disabled={!name.trim() || !!error}
          onPress={save}
        />
        {!create && lists.length > 1 && (
          <DeleteButton
            label="删除清单"
            onDelete={remove}
            question={`删除「${list.name}」及其中的 ${list.shops.length} 家店？删除后无法恢复。`}
          />
        )}
      </ScrollView>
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

  function submit() {
    if (!names.length) return;
    if (shop) {
      save(
        list.shops.map((item) => (item.id === shop.id ? { ...shop, name: names[0], road } : item)),
      );
    } else {
      const prefix = 'shop-' + Date.now() + '-';
      const additions = names.map((name, i) => ({ id: prefix + i, name, road, enabled: true }));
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
          onChangeText={setText}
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
                label={arrows[i] + ' ' + name}
                selected={road === i}
                onPress={() => setRoad(i)}
              />
            ))}
          </View>
          <Text style={s.note}>挎包里的店照常参与抽取，临时封路不会影响它们。</Text>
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

export default function Lists({ lists, activeId, onChange, onClose }: Props) {
  const { play } = useSound();
  const [editor, setEditor] = useState<Editor | null>(null);
  const list = lists.find((item) => item.id === activeId) ?? lists[0];
  const cancel = () => setEditor(null);
  function finish(next: List[], id: string) {
    onChange(next, id);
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
      {editor?.kind === 'list' ? (
        <ListEditor
          list={list}
          lists={lists}
          create={editor.create}
          onCancel={cancel}
          onChange={finish}
        />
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
              <Chip label="＋ 新建清单" onPress={() => setEditor({ kind: 'list', create: true })} />
            </View>
            <View style={s.banner}>
              <View style={s.row}>
                <Text style={[s.label, s.fill]}>{list.name}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    play('paper');
                    setEditor({ kind: 'list', create: false });
                  }}
                >
                  <Text style={s.link}>编辑清单与路牌</Text>
                </Pressable>
              </View>
              <Text style={s.note}>
                共 {list.shops.length} 家 · {list.shops.filter((shop) => shop.enabled).length}{' '}
                家启用
              </Text>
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
                      <Text style={s.note}>
                        {shop.road === null
                          ? '小岔的挎包'
                          : arrows[shop.road] + ' ' + list.roads[shop.road]}
                        {!shop.enabled && ' · 已停用'}
                      </Text>
                    </Pressable>
                    <Switch
                      style={s.shopSwitch}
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
  header: {
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 62,
    borderBottomWidth: 1,
    borderColor: '#EEDCC2',
  },
  back: { position: 'absolute', left: 18, justifyContent: 'center', minHeight: 44 },
  link: { fontSize: 18, color: '#9D432B', fontWeight: '700', paddingVertical: 12 },
  title: { color: ink, fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  body: { padding: 18, gap: 16, paddingBottom: 42 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    maxWidth: '100%',
    borderRadius: 24,
    paddingHorizontal: 14,
    minHeight: 44,
    paddingVertical: 9,
    justifyContent: 'center',
    backgroundColor: '#FFFCF5',
    borderWidth: 1.5,
    borderColor: '#DDC5A5',
  },
  chipText: { color: ink, fontWeight: '700', fontSize: 17 },
  selected: { backgroundColor: '#FFDF92', borderColor: '#B46B30' },
  action: {
    backgroundColor: coral,
    alignItems: 'center',
    borderRadius: 28,
    paddingVertical: 13,
    borderBottomWidth: 4,
    borderColor: '#BB3923',
  },
  actionLabel: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
  banner: {
    backgroundColor: '#FFEBBE',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 14,
  },
  label: { color: ink, fontSize: 18, fontWeight: '800' },
  note: { color: muted, fontSize: 16, lineHeight: 23 },
  danger: { color: '#B43824', fontSize: 15, fontWeight: '600' },
  remove: { paddingVertical: 14, alignItems: 'center' },
  rows: {
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: '#FFFDF8',
    borderColor: '#EEDCC2',
    borderWidth: 1,
  },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // iOS Switch defaults to alignSelf: 'flex-start' even in a centered row.
  shopSwitch: { alignSelf: 'center' },
  shop: { flex: 1, paddingVertical: 13, gap: 3 },
  shopName: { color: ink, fontSize: 18, fontWeight: '700' },
  off: { color: muted, textDecorationLine: 'line-through' },
  divider: { borderTopWidth: 1, borderColor: '#EFDFCD' },
  card: {
    backgroundColor: '#FFFDF8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EEDCC2',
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
  roadField: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrow: { color: muted, fontSize: 23, width: 27, textAlign: 'center' },
});
