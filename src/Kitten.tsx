import { Text } from './Typography';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSound } from './Audio';

const poses = [
  { image: require('../assets/art/cat.png'), name: '想一想', sound: 'meowThink' },
  { image: require('../assets/art/cat-wave.png'), name: '挥挥爪', sound: 'meowWave' },
  { image: require('../assets/art/cat-wash.png'), name: '舔舔爪', sound: 'meowWash' },
  { image: require('../assets/art/cat-rice.png'), name: '抱饭团', sound: 'meowRice' },
] as const;

export function Kitten({
  moving,
  height,
  night,
}: {
  moving: boolean;
  height: number;
  night: boolean;
}) {
  const { play } = useSound();
  const [index, setIndex] = useState(() => Math.floor(Math.random() * poses.length));
  const pose = poses[index];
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
      style={{ height, aspectRatio: 0.8 }}
    >
      <View style={s.shadow} />
      <Image source={pose.image} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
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
