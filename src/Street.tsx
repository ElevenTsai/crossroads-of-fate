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
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as Painting,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { useEffect, useState } from 'react';
import { AtmosphereLayer, Moonlight, type Atmosphere } from './Atmosphere';
import skyline from '../assets/art/skyline.json';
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
// Each painting has a skyline sampled every 2 units in an 800 × 880 view box.
function outline(samples: number[]) {
  let d = 'M0 ' + samples[0];
  samples.forEach((y, i) => {
    const next = samples[i + 1] ?? y;
    d += ` Q${2 * i + 1} ${y} ${2 * i + 2} ${(y + next) / 2}`;
  });
  return d + ' V880 H0 Z';
}

const silhouettes = skyline.map(outline);

// The four-way street recedes farther into the painting. Map 2 has no forward path.
const paths = [
  null,
  { left: 352, right: 448, top: 0, end: 68 },
  null,
  { left: 338, right: 462, top: 0, end: 68 },
  { left: 324, right: 460, top: 82, end: 136 },
  { left: 350, right: 450, top: 0, end: 68 },
];

function Scenery({ count, atmosphere }: { count: number; atmosphere: Atmosphere }) {
  const map = maps[count] ? count : 2;
  const path = paths[map];
  const edge = silhouettes[map - 1];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 800 880" preserveAspectRatio="none">
        <Defs>
          {path && (
            <LinearGradient
              id="distance"
              gradientUnits="userSpaceOnUse"
              x1={0}
              x2={0}
              y1={path.top}
              y2={path.end}
            >
              <Stop offset="0" stopColor="white" stopOpacity={0} />
              <Stop offset="1" stopColor="white" />
            </LinearGradient>
          )}
          {path && (
            <ClipPath id="sides">
              <Path d={`M0 0 H${path.left} V880 H0 Z M800 0 H${path.right} V880 H800 Z`} />
            </ClipPath>
          )}
          <Mask id="streetFade" maskUnits="userSpaceOnUse" x={0} y={0} width={800} height={880}>
            {path && (
              <Rect
                x={path.left}
                width={path.right - path.left}
                height={880}
                fill="url(#distance)"
              />
            )}
            {/* Feather only the first few pixels along the actual tree and roof contours. */}
            <G clipPath={path ? 'url(#sides)' : undefined} fill="white">
              <Path d={edge} opacity={0.48} />
              <Path d={edge} transform="translate(0 2)" opacity={0.52} />
              <Path d={edge} transform="translate(0 5)" opacity={0.6} />
              <Path d={edge} transform="translate(0 9)" />
            </G>
          </Mask>
        </Defs>
        <Painting
          mask="url(#streetFade)"
          href={maps[map]}
          width={800}
          height={880}
          preserveAspectRatio="none"
        />
      </Svg>
      <AtmosphereLayer {...atmosphere} />
    </View>
  );
}

function CountStamp({ count, size = 23 }: { count: number; size?: number }) {
  return (
    <View style={[s.count, { width: size, height: size }]}>
      <Image
        accessible={false}
        source={require('../assets/art/count.png')}
        resizeMode="contain"
        style={s.map}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[s.number, { fontSize: size * (count > 99 ? 0.39 : count > 9 ? 0.54 : 0.65) }]}
      >
        {count}
      </Text>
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

  const badge = Math.min(36, Math.max(23, width * 0.058));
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
                  <CountStamp count={options.filter((x) => x.road === i).length} />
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
              {!off && <CountStamp count={count} size={badge} />}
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
  count: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  number: { fontFamily: 'Play', color: cream, textAlign: 'center', includeFontPadding: false },
  gray: { backgroundColor: '#c6bfb2', borderColor: '#85796c' },
  barrier: {
    position: 'absolute',
    width: '68%',
    height: '46%',
    bottom: '-5%',
    transform: [{ rotate: '-4deg' }],
  },
});
