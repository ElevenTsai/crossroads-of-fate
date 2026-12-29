import { Text } from './Typography';
import { Animated, Image, Pressable, StyleSheet, ScrollView, View, Platform } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  Image as Painting,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { useId, useEffect, useState } from 'react';
import { AtmosphereLayer, Moonlight, streetTint, type Atmosphere } from './Atmosphere';
import { Precipitation } from './Precipitation';
import { Kitten } from './Kitten';
import { marker, signLayout } from './roads';
import type { List, Shop } from './engine';
export const ink = '#522c1a',
  coral = '#e84930',
  cream = '#fff7e7';

const maps = [
  null,
  require('../assets/art/map1.png'),
  require('../assets/art/map2.png'),
  require('../assets/art/map3.png'),
  require('../assets/art/map.png'),
  require('../assets/art/map5.png'),
  require('../assets/art/map6.png'),
  require('../assets/art/map7.png'),
];

function Scenery({ count, atmosphere }: { count: number; atmosphere: Atmosphere }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 1196 1315" preserveAspectRatio="xMidYMin slice">
        <Defs>
          <LinearGradient id="mist" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0" stopColor="white" stopOpacity={0} />
            <Stop offset="0.065" stopColor="white" />
          </LinearGradient>
          <Mask id="skyEdge" maskUnits="userSpaceOnUse" x={0} y={0} width={1196} height={1315}>
            <Rect width={1196} height={1315} fill="url(#mist)" />
          </Mask>
        </Defs>
        <Painting href={maps[count] ?? maps[2]} width={1196} height={1315} mask="url(#skyEdge)" />
      </Svg>
      <AtmosphereLayer {...atmosphere} />
    </View>
  );
}

// Keep the grass at the base of the post, but exclude the opaque cast shadow in wood.png.
function Signpost({ flip, off }: { flip: boolean; off: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 520 390"
      preserveAspectRatio="none"
      style={[s.map, flip && { transform: [{ scaleX: -1 }] }, off && { opacity: 0.88 }]}
    >
      <Defs>
        <ClipPath id={id}>
          <Path d="M0 0H520V390H248L244 363Q222 364 202 342Q210 336 223 347L212 323H0Z" />
        </ClipPath>
      </Defs>
      <Path
        d="M116 353Q125 336 193 332Q226 327 282 341L314 359Q275 369 198 365T116 353Z"
        fill="#48334c"
        opacity={0.18}
      />
      <Path d="M196 353Q225 342 286 348L321 360Q250 370 196 353Z" fill="#493143" opacity={0.13} />
      <Painting
        clipPath={`url(#${id})`}
        href={require('../assets/art/wood.png')}
        width={520}
        height={390}
      />
    </Svg>
  );
}

// A paused road keeps its place on the board, distinct from a road with zero shops.
function RoadStamp({ count, size = 23 }: { count: number | null; size?: number }) {
  const label = count === null ? '休' : String(count);
  return (
    <View style={[s.count, { width: size, height: size }]}>
      <Image
        accessible={false}
        source={require('../assets/art/count.png')}
        resizeMode="contain"
        style={[s.map, count === null && s.restStamp]}
      />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          s.number,
          { fontSize: size * (label.length > 2 ? 0.39 : label.length > 1 ? 0.54 : 0.65) },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const jumps: Record<string, [number, number]> = {
  '↖': [-54, -42],
  '↗': [54, -42],
  '↑': [0, -68],
  '←': [-62, 0],
  '→': [62, 0],
  '↓': [0, 68],
  '↙': [-48, 52],
  '↘': [48, 52],
};
type StreetProps = {
  list: List;
  options: Shop[];
  blocked: number[];
  openRoad: (i: number) => void;
  target?: Shop;
  atmosphere: Atmosphere;
  paused: boolean;
};

export function Street({ children, ...props }: React.PropsWithChildren<StreetProps>) {
  const [{ paintingHeight, skyHeight }, measureScene] = useState({
    paintingHeight: 0,
    skyHeight: 0,
  });
  return (
    <View
      style={s.street}
      onLayout={({ nativeEvent: { layout } }) =>
        measureScene({
          paintingHeight: Math.max(layout.height, (layout.width * 1315) / 1196),
          skyHeight: layout.y,
        })
      }
    >
      <Scenery count={props.list.roads.length} atmosphere={props.atmosphere} />
      {/* One continuous layer from the top of the header to the bottom of the street. */}
      <Precipitation key={props.atmosphere.weather} {...props.atmosphere} skyHeight={skyHeight} />
      <StreetControls {...props} paintingHeight={paintingHeight} />
      <View style={props.atmosphere.night && { backgroundColor: streetTint }}>{children}</View>
    </View>
  );
}

function StreetControls({
  list,
  options,
  blocked,
  openRoad,
  target,
  atmosphere,
  paused,
  paintingHeight,
}: StreetProps & { paintingHeight: number }) {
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
  const counts = Array<number>(size).fill(0);
  for (const { road } of options) {
    if (road !== null && road >= 0 && road < size) counts[road]++;
  }
  const pausedRoads = new Set(blocked);
  const direction = target?.road == null ? undefined : jumps[marker(size, target.road)];

  // Keep the paws on the paving above the lower flower beds.
  const foot = size === 6 ? 0.59 : layout && size >= 5 ? 0.645 : size === 4 ? 0.64 : 0.67;
  const catHeight = Math.min(
    width * 0.39,
    height * (layout && size >= 5 ? 0.26 : layout ? 0.33 : 0.22),
  );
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
            { translateX: jump(direction?.[0] ?? 0) },
            { translateY: jump(direction?.[1] ?? -12) },
            { rotate },
          ],
        },
      ]}
    >
      <Kitten
        paused={paused || atmosphere.reduced}
        night={atmosphere.night}
        moving={!!target}
        height={catHeight}
      />
    </Animated.View>
  );
  if (!layout)
    return (
      <View style={s.scene} onLayout={(e) => measure(e.nativeEvent.layout)}>
        <ScrollView key={list.id} style={s.directory} contentContainerStyle={s.cards}>
          {list.roads.map((name, i) => {
            const off = pausedRoads.has(i);
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={'查看路牌·' + name}
                accessibilityValue={{ text: off ? '本轮已暂停' : counts[i] + ' 家可选' }}
                disabled={!!target}
                onPress={() => openRoad(i)}
                style={[s.board, s.card, off && s.gray, target?.road === i && s.chosen]}
              >
                <Text numberOfLines={2} style={[s.name, { fontSize: 17 }]}>
                  {name}
                </Text>
                <RoadStamp count={off ? null : counts[i]} />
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
      {list.roads.map((name, i) => {
        const arrow = marker(size, i);
        const frame = signLayout(size, arrow, width, height, paintingHeight);
        const h = frame.height;
        const badge = Math.min(36, Math.max(17, Math.min(h * 0.31, frame.width * 0.19)));
        const flip = arrow === '→' || arrow === '↘' || arrow === '↗';
        const off = pausedRoads.has(i);
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={'查看路牌·' + name}
            accessibilityValue={{ text: off ? '本轮已暂停' : counts[i] + ' 家可选' }}
            disabled={!!target}
            onPress={() => openRoad(i)}
            style={({ pressed }) => [s.sign, frame, pressed && { opacity: 0.75 }]}
          >
            <Signpost flip={flip} off={off} />
            <View style={[s.lettering, flip ? { right: '16%' } : { left: '16%' }]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  s.name,
                  {
                    fontSize: Math.max(
                      12,
                      Math.min(
                        34,
                        h * 0.28,
                        (frame.width * 0.77 - badge - 5) / Array.from(name).length,
                      ),
                    ),
                  },
                  off && { color: '#785644' },
                ]}
              >
                {name}
              </Text>
              <RoadStamp count={off ? null : counts[i]} size={badge} />
            </View>
          </Pressable>
        );
      })}
      {atmosphere.night && <Moonlight />}
      {kitten}
    </View>
  );
}
const s = StyleSheet.create({
  street: { flex: 1, overflow: 'visible' },
  scene: { flex: 1, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  map: { width: '100%', height: '100%', position: 'absolute' },
  sign: {
    position: 'absolute',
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
  name: { color: ink, fontSize: 19, flexShrink: 1 },
  count: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  number: { color: cream, textAlign: 'center', includeFontPadding: false },
  gray: { backgroundColor: '#c6bfb2', borderColor: '#85796c' },
  restStamp: { tintColor: '#485d70' },
});
