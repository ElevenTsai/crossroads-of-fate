import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useEffect, useState } from 'react';
import type { List, Shop } from './engine';
export const ink = '#522c1a',
  coral = '#e84930',
  cream = '#fff7e7';
export function Street({
  list,
  options,
  blocked,
  toggle,
  target,
}: {
  list: List;
  options: Shop[];
  blocked: number[];
  toggle: (i: number) => void;
  target?: Shop;
}) {
  const narrow = useWindowDimensions().width < 375;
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
  const road = target?.road ?? 4;
  const closing = blocked.length > 0 && !target;
  const rotate = motion.interpolate({
    inputRange: [0, 0.15, 0.35, 0.55, 0.7, 1],
    outputRange: ['0deg', '-12deg', '15deg', '-12deg', '10deg', '0deg'],
  });
  const jump = (distance: number) =>
    motion.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, distance] });
  return (
    <View style={s.scene}>
      <Image style={s.map} source={require('../assets/art/map.png')} resizeMode="stretch" />
      {list.roads.map((name, i) => {
        const off = blocked.includes(i);
        const count = options.filter((x) => x.road === i).length;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={(off ? '恢复' : '跳过') + name}
            disabled={!!target}
            onPress={() => toggle(i)}
            style={({ pressed }) => [s.sign, [s.n, s.w, s.e, s.s][i], pressed && { opacity: 0.75 }]}
          >
            <View style={s.stick} />
            <View style={[s.board, off && s.gray]}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[s.name, narrow && { fontSize: 16 }]}
              >
                {name}
              </Text>
              <View style={[s.count, off && s.gray]}>
                <Text style={s.number}>{off ? '×' : count}</Text>
              </View>
            </View>
            {off && (
              <View style={s.barrier}>
                <Text style={s.stripes}>◢ ◢ ◢</Text>
              </View>
            )}
          </Pressable>
        );
      })}
      <Animated.View
        pointerEvents="none"
        style={[
          s.cat,
          closing && { width: '34%' },
          {
            transform: [
              { translateX: jump([0, -62, 62, 0, 0][road]) },
              { translateY: jump([-68, 0, 0, 68, -12][road]) },
              { rotate },
            ],
          },
        ]}
      >
        <Image
          style={s.map}
          source={closing ? require('../assets/art/blocked.png') : require('../assets/art/cat.png')}
          resizeMode="contain"
        />
        {!closing && <Text style={s.question}>{target ? '✦' : '?'}</Text>}
      </Animated.View>
    </View>
  );
}
const s = StyleSheet.create({
  scene: { flex: 1, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  map: { width: '100%', height: '100%', position: 'absolute' },
  cat: { width: '31%', height: '31%', alignItems: 'center', justifyContent: 'center' },
  question: {
    position: 'absolute',
    right: '5%',
    top: '-11%',
    fontSize: 30,
    fontWeight: '900',
    color: ink,
    transform: [{ rotate: '13deg' }],
  },
  sign: {
    position: 'absolute',
    width: '31%',
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  n: { top: '11%' },
  w: { left: '2%', top: '44%' },
  e: { right: '2%', top: '44%' },
  s: { bottom: '10%' },
  stick: {
    position: 'absolute',
    bottom: -9,
    width: 11,
    height: 35,
    backgroundColor: '#be7941',
    borderColor: '#844c2e',
    borderWidth: 2,
    borderRadius: 4,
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
    bottom: -9,
    backgroundColor: '#ffcb45',
    borderColor: ink,
    borderWidth: 1.5,
    borderRadius: 5,
    paddingHorizontal: 6,
    transform: [{ rotate: '-4deg' }],
  },
  stripes: { fontSize: 15, color: ink },
});
