import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  ScrollView,
  Text,
  View,
  Platform,
} from 'react-native';
import { useEffect, useState } from 'react';
import { AtmosphereLayer, Moonlight, type Atmosphere } from './Atmosphere';
import { Kitten } from './Kitten';
import { marker } from './roads';
import type { List, Shop } from './engine';
export const ink = '#522c1a',
  coral = '#e84930',
  cream = '#fff7e7';

const barrier = require('../assets/art/barrier.png');
const maps = [
  null,
  require('../assets/art/map1.png'),
  require('../assets/art/map2.png'),
  require('../assets/art/map3.png'),
  require('../assets/art/map.png'),
  require('../assets/art/map5.png'),
];
function Scenery({ count, atmosphere }: { count: number; atmosphere: Atmosphere }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        accessible={false}
        style={s.map}
        source={maps[count] ?? maps[2]}
        resizeMode="stretch"
      />
      <AtmosphereLayer {...atmosphere} />
    </View>
  );
}

// Anchor at the foot of the post, on the curb rather than in the lane.
const anchors: Record<string, [number, number, number, number]> = {
  '↑': [50, 26, 0, -68],
  '←': [17.5, 42, -62, 0],
  '→': [82.5, 42, 62, 0],
  '↓': [50, 89, 0, 68],
  '↙': [20, 84, -48, 52],
  '↘': [80, 84, 48, 52],
};
export function Street({
  list,
  options,
  blocked,
  toggle,
  target,
  atmosphere,
}: {
  list: List;
  options: Shop[];
  blocked: number[];
  toggle: (i: number) => void;
  target?: Shop;
  atmosphere: Atmosphere;
}) {
  const [{ width, height }, measure] = useState({ width: 360, height: 400 });
  const [motion] = useState(() => new Animated.Value(0));
  useEffect(() => {
    motion.setValue(0);
    if (!target) return;
    const animation = Animated.timing(motion, {
      toValue: 1,
      duration: 1350,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [motion, target]);
  const size = list.roads.length;
  const layout = maps[size];
  const direction = target?.road == null ? undefined : anchors[marker(size, target.road)];

  const badge = Math.min(36, Math.max(21, width * 0.045));
  // Keep the paws on the paving above the five-way junction's flower bed.
  const foot = size === 5 ? 0.56 : size === 4 ? 0.65 : 0.67;
  const catHeight = Math.min(width * 0.39, height * (size === 5 ? 0.26 : layout ? 0.33 : 0.22));
  const rotate = motion.interpolate({
    inputRange: [0, 0.15, 0.35, 0.55, 0.7, 1],
    outputRange: ['0deg', '-12deg', '15deg', '-12deg', '10deg', '0deg'],
  });
  const jump = (distance: number) =>
    motion.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, distance] });
  const kitten = (
    <Animated.View
      style={[
        layout && { position: 'absolute', top: height * foot - catHeight },
        {
          transform: [
            { translateX: jump(direction?.[2] ?? 0) },
            { translateY: jump(direction?.[3] ?? -12) },
            { rotate },
          ],
        },
      ]}
    >
      <Kitten night={atmosphere.night} moving={!!target} height={catHeight} />
    </Animated.View>
  );
  if (!layout)
    return (
      <View style={s.scene} onLayout={(e) => measure(e.nativeEvent.layout)}>
        <Scenery count={size} atmosphere={atmosphere} />
        <ScrollView key={list.id} style={s.directory} contentContainerStyle={s.cards}>
          {list.roads.map((name, i) => {
            const off = blocked.includes(i);
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={(off ? '恢复' : '跳过') + name}
                disabled={!!target}
                onPress={() => toggle(i)}
                style={[s.board, s.card, off && s.gray, target?.road === i && s.chosen]}
              >
                <Text numberOfLines={2} style={[s.name, { fontSize: 17 }]}>
                  {name}
                </Text>
                {off ? (
                  <Image source={barrier} resizeMode="contain" style={{ width: 44, height: 24 }} />
                ) : (
                  <View style={s.count}>
                    <Text style={s.number}>{options.filter((x) => x.road === i).length}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
        {atmosphere.night && <Moonlight />}
        {kitten}
      </View>
    );
  return (
    <View style={s.scene} onLayout={(e) => measure(e.nativeEvent.layout)}>
      <Scenery count={size} atmosphere={atmosphere} />
      {list.roads.map((name, i) => {
        const arrow = marker(size, i);
        const [x, y] = anchors[arrow];
        const side = arrow === '←' || arrow === '→';
        const foot = side
          ? ({ 5: 37, 3: 42, 2: 27, 4: 43 }[size] ?? y)
          : arrow === '↑'
            ? 28
            : arrow === '↓'
              ? 94
              : y;
        const h = Math.min(width * 0.25, height * 0.26);
        const flip = arrow === '→' || arrow === '↘';
        const off = blocked.includes(i);
        const count = options.filter((x) => x.road === i).length;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={(off ? '恢复' : '跳过') + name}
            disabled={!!target}
            onPress={() => toggle(i)}
            style={({ pressed }) => [
              s.sign,
              { left: x - 16.5 + '%', height: h, top: Math.max(0, (height * foot) / 100 - h) },
              pressed && { opacity: 0.75 },
            ]}
          >
            <Image
              source={require('../assets/art/wood.png')}
              resizeMode="stretch"
              style={[s.map, flip && { transform: [{ scaleX: -1 }] }, off && { opacity: 0.88 }]}
            />
            <View style={[s.lettering, flip ? { right: '16%' } : { left: '16%' }]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  s.name,
                  {
                    fontSize: Math.max(
                      12,
                      Math.min(34, h * 0.28, (width * 0.253 - badge - 5) / Array.from(name).length),
                    ),
                  },
                  off && { color: '#785644' },
                ]}
              >
                {name}
              </Text>
              {!off && (
                <View
                  style={[s.count, { minWidth: badge, height: badge, borderRadius: badge / 2 }]}
                >
                  <Text style={[s.number, { fontSize: badge * 0.65 }]}>{count}</Text>
                </View>
              )}
            </View>
            {off && (
              <Image accessible={false} source={barrier} resizeMode="contain" style={s.barrier} />
            )}
          </Pressable>
        );
      })}
      {atmosphere.night && <Moonlight />}
      {kitten}
    </View>
  );
}
const s = StyleSheet.create({
  scene: { flex: 1, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  map: { width: '100%', height: '100%', position: 'absolute' },
  sign: {
    position: 'absolute',
    width: '33%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  directory: {
    flexGrow: 0,
    width: '96%',
    maxHeight: '75%',
    backgroundColor: '#fff7e7ed',
    borderRadius: 20,
  },
  cards: { flexDirection: 'row', flexWrap: 'wrap', padding: 10, gap: 8, justifyContent: 'center' },
  card: { width: '48%', minHeight: 56, paddingHorizontal: 7, justifyContent: 'space-between' },
  chosen: { backgroundColor: '#ffc365', borderColor: coral },
  lettering: {
    position: 'absolute',
    top: '24%',
    width: '77%',
    height: '40%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  board: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    gap: 3,
    width: '100%',
    height: 45,
    borderRadius: 12,
    backgroundColor: '#ffe7bc',
    borderColor: '#7e4626',
    borderWidth: 2,
    borderBottomWidth: 5,
    boxShadow: '0 2px 0 #552d182e',
  },
  name: { color: ink, fontSize: 19, fontFamily: 'Play', flexShrink: 1 },
  count: {
    backgroundColor: coral,
    borderRadius: 13,
    minWidth: 20,
    paddingHorizontal: 3,
    height: 21,
    justifyContent: 'center',
  },
  number: { fontWeight: '800', color: 'white', textAlign: 'center' },
  gray: { backgroundColor: '#c6bfb2', borderColor: '#85796c' },
  barrier: {
    position: 'absolute',
    width: '68%',
    height: '46%',
    bottom: '-5%',
    transform: [{ rotate: '-4deg' }],
  },
});
