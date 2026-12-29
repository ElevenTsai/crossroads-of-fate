import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

export const weathers = [
  { kind: 'clear', sky: 0, name: '晴天', tint: undefined },
  { kind: 'cloud', sky: 1, name: '多云', tint: '#8fb8e341' },
  { kind: 'overcast', sky: 2, name: '阴天', tint: '#52618668' },
  { kind: 'fog', sky: 3, name: '雾天', tint: '#dfebea80' },
  { kind: 'rain', sky: 4, name: '雨天', tint: '#35679669' },
  { kind: 'storm', sky: 5, name: '雷雨', tint: '#30285793' },
  { kind: 'snow', sky: 6, name: '雪天', tint: '#deefff80' },
] as const;
export type Atmosphere = { weather?: string; night: boolean; reduced: boolean };
export const midnight = '#232641';

// Each sheet contains four complete square paintings, read left to right.
// The last cell is a neutral sky for unavailable or disabled weather.
const skies = {
  day: [require('../assets/art/sky-day.png'), require('../assets/art/sky-day-wet.png')],
  night: [require('../assets/art/sky-night.png'), require('../assets/art/sky-night-wet.png')],
};

export function Sky({
  weather,
  night,
  overlap,
}: Pick<Atmosphere, 'weather' | 'night'> & { overlap: number }) {
  const cell = weathers.find((w) => w.kind === weather)?.sky ?? 7;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  // Fit the larger dimension and inset the crop to keep neighbouring art
  // outside the viewport, including on fractional display scales.
  const side = Math.max(width, height) * 1.02;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { bottom: -overlap, overflow: 'hidden' }]}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      <Image
        accessible={false}
        source={skies[night ? 'night' : 'day'][Math.floor(cell / 4)]}
        fadeDuration={0}
        style={{
          position: 'absolute',
          width: 2 * side,
          height: 2 * side,
          left: (width - side) / 2 - (cell % 2) * side,
          top: (height - side) * 0.36 - (cell % 4 >= 2 ? side : 0),
        }}
      />
    </View>
  );
}

// Cast the same moonlight on the painted houses and wooden signs.
// Continue the same tint under the caption at the foot of the street.
export const streetTint = '#24275552';
export function Moonlight() {
  return <View pointerEvents="none" style={styles.moonlight} />;
}

const styles = StyleSheet.create({
  moonlight: {
    ...StyleSheet.absoluteFill,
    backgroundImage: `linear-gradient(to bottom, #24275500, ${streetTint} 9%, #24275540 53%, ${streetTint} 89%)`,
  },
});

export function AtmosphereLayer({ weather, night }: Atmosphere) {
  const tint = weathers.find((w) => w.kind === weather)?.tint;
  return (
    <>
      {tint && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: night ? 0.22 : 1,
              backgroundImage: `linear-gradient(to bottom, ${tint.slice(0, 7)}00, ${tint} 18%)`,
            },
          ]}
        />
      )}
      {weather === 'fog' && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: night ? 0.65 : 1,
              backgroundImage:
                'linear-gradient(174deg, #ffffff00 9%, #f9ffffcf 25%, #ffffff00 43%, #ffffff00 52%, #f9ffffc9 72%, #ffffff00 87%)',
            },
          ]}
        />
      )}
    </>
  );
}
