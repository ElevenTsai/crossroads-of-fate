import { Text } from './Typography';
import { useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { motions, sheet } from './kittenFrames';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSound } from './Audio';

const poses = [
  { image: require('../assets/art/cat.png'), name: '想一想', sound: 'meowThink' },
  { image: require('../assets/art/cat-wave.png'), name: '挥挥爪', sound: 'meowWave' },
  { image: require('../assets/art/cat-wash.png'), name: '舔舔爪', sound: 'meowWash' },
  { image: require('../assets/art/cat-rice.png'), name: '抱饭团', sound: 'meowRice' },
] as const;

// The only JS timer is the pause between gestures. The UI thread advances
// discrete hand-drawn frames, with no per-frame React render or image swap.
function Pose({ index, height, active }: { index: number; height: number; active: boolean }) {
  const [ready, loaded] = useState(false);
  const { feet, action, beat } = motions[index];
  const scale = height / sheet.cellHeight;
  const started = useRef(false);
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!ready || !active) return;
    let timer: ReturnType<typeof setTimeout>;
    function gesture(short: boolean) {
      progress.value = 0;
      progress.value = withTiming(short ? -1 : action.length, {
        duration: short ? 155 : action.length * beat,
        easing: Easing.linear,
      });
      schedule(!short);
    }
    function schedule(short: boolean) {
      timer = setTimeout(() => gesture(short), 4000 + Math.random() * 3500);
    }
    if (started.current) schedule(true);
    else {
      started.current = true;
      gesture(false);
    }
    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
      progress.value = 0;
    };
  }, [ready, active, progress, action, beat]);

  const frame = useAnimatedStyle(() => {
    const t = progress.value;
    const i = t < 0 && t > -1 ? 1 : (action[Math.floor(t)] ?? 0);
    const [x, y] = feet[i];
    return {
      transform: [
        { translateX: (sheet.footX - x) * scale },
        { translateY: (sheet.footY - y) * scale },
      ],
    };
  });
  return (
    <View pointerEvents="none" style={s.window}>
      <Animated.Image
        accessible={false}
        onLoad={() => loaded(true)}
        fadeDuration={0}
        source={poses[index].image}
        resizeMode="stretch"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: sheet.width * scale,
            height: sheet.height * scale,
          },
          frame,
        ]}
      />
    </View>
  );
}

export function Kitten({
  moving,
  paused,
  height,
  night,
}: {
  moving: boolean;
  paused: boolean;
  height: number;
  night: boolean;
}) {
  const { play } = useSound();
  const [index, setIndex] = useState(() => Math.floor(Math.random() * poses.length));
  const pose = poses[index];
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);
  const active = focused && foreground && !paused && !moving;
  function changePose() {
    const next = (index + 1 + Math.floor(Math.random() * (poses.length - 1))) % poses.length;
    setIndex(next);
    play(poses[next].sound);
  }
  return (
    <Pressable
      accessibilityLabel={'小岔，' + pose.name}
      accessibilityHint="轻点切换姿势"
      accessibilityRole="button"
      disabled={moving}
      onPress={changePose}
      style={{ height, aspectRatio: sheet.cellWidth / sheet.cellHeight }}
    >
      <View style={s.shadow} />
      <Pose key={index} index={index} height={height} active={active} />
      {(moving || index === 0) && (
        <Text
          style={[
            s.question,
            night && { color: '#fff2b9' },
            { fontSize: Math.min(54, height * 0.22) },
          ]}
        >
          {moving ? '✦' : '?'}
        </Text>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  shadow: {
    position: 'absolute',
    bottom: '-1%',
    left: '10%',
    width: '87%',
    height: '10%',
    borderRadius: '50%',
    backgroundColor: '#78543235',
    boxShadow: '0 1px 5px #693f2638',
    transform: [{ rotate: '-3deg' }],
  },
  question: {
    position: 'absolute',
    right: '0%',
    top: '0%',
    color: '#522c1a',
    transform: [{ rotate: '13deg' }],
  },
});
