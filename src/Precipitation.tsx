import { memo, useEffect, useState } from 'react';
import { rainSurface } from './rainSurface';
import { AppState, PixelRatio, Platform, StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import Animated from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

type Props = { weather?: string; reduced: boolean; skyHeight: number };

// Batch all drops of one thickness into a single path. Only the two layers
// translate, never the individual particles. No per-frame JS or layout work.
const Layer = memo(function Layer({
  width,
  height,
  weather,
  front,
  reduced,
}: {
  width: number;
  height: number;
  weather: string;
  front: boolean;
  reduced: boolean;
}) {
  const snow = weather === 'snow',
    storm = weather === 'storm';
  const angle = snow ? 0 : storm ? 30 : 10;
  const radians = (angle * Math.PI) / 180;
  const drift = snow ? (front ? 18 : -24) : 0;
  // Cover the viewport even at the corners after rotating the falling sheet.
  const w = Math.ceil(width * Math.cos(radians) + height * Math.sin(radians) + 2 * Math.abs(drift));
  const h = Math.ceil(height * Math.cos(radians) + width * Math.sin(radians));
  const count = Math.round(((snow ? 46 : storm ? 72 : 44) * w * h) / (3.2 * width * height));
  const fullHeight = reduced ? h : 2 * h;
  const surface = rainSurface(w, fullHeight, Platform.OS === 'web' ? 0 : PixelRatio.get());
  const strokes = new Map<number, string>();
  for (let i = 0; i < count; i++) {
    const seed = i + (front ? 53 : 0);
    const x = Math.round((((seed * seed * 13.71 + seed * 23.39) % 100) * w) / 100);
    const y = Math.round((((seed * 61.803) % 100) * h) / 100);
    const crystal = snow && front && seed % 4 === 0;
    const size = crystal ? 1.5 : snow ? 3 + (front ? 2 : 0) + (seed % 3) : front ? 2 : 1;
    const shape = crystal
      ? 'm0 -6v12m-5 -9l10 6m0 -6l-10 6'
      : snow
        ? 'v0.1'
        : 'v' + ((storm ? 17 : 10) + (seed % 8));
    strokes.set(size, (strokes.get(size) ?? '') + 'M' + x + ' ' + y + shape);
  }
  return (
    <View
      style={{
        position: 'absolute',
        width: w,
        height: h,
        left: (width - w) / 2,
        top: (height - h) / 2,
        transform: [{ rotate: `${angle}deg` }],
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            width: w,
            height: fullHeight,
            alignItems: 'center',
            justifyContent: 'center',
          },
          !reduced && {
            animationName: {
              from: { transform: [{ translateY: -h }, { translateX: 0 }] },
              '50%': { transform: [{ translateY: -h / 2 }, { translateX: drift }] },
              to: { transform: [{ translateY: 0 }, { translateX: 0 }] },
            },
            animationDuration:
              ((snow ? 9900 : storm ? 840 : 1550) * (front ? 1 : 1.42) * h) / (1.6 * height),
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
          },
        ]}
      >
        <View
          style={{
            width: surface.width,
            height: surface.height,
            transform: [{ scale: surface.scale }],
          }}
        >
          <Svg width={surface.width} height={surface.height} viewBox={`0 0 ${w} ${fullHeight}`}>
            {(reduced ? [0] : [0, h]).map((offset) => (
              <G
                key={offset}
                transform={`translate(0 ${offset})`}
                stroke="white"
                strokeOpacity={front ? 0.8 : 0.52}
                fill="none"
                strokeLinecap="round"
              >
                {Array.from(strokes, ([size, d]) => (
                  <Path key={size} d={d} strokeWidth={size} />
                ))}
              </G>
            ))}
          </Svg>
        </View>
      </Animated.View>
    </View>
  );
});

function Falling({ weather, skyHeight, reduced }: Props & { weather: string }) {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [{ width, height }, measure] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  if (!focused || !active) return null;
  return (
    <View
      pointerEvents="none"
      onLayout={({ nativeEvent: { layout } }) => measure(layout)}
      style={[StyleSheet.absoluteFill, { top: -skyHeight, overflow: 'hidden' }]}
    >
      {width > 0 &&
        height > 0 &&
        [false, true].map((front) => (
          <Layer key={Number(front)} {...{ front, width, height, weather, reduced }} />
        ))}
    </View>
  );
}
export const Precipitation = memo(function Precipitation({ weather, skyHeight, reduced }: Props) {
  if (weather !== 'rain' && weather !== 'storm' && weather !== 'snow') return null;
  return <Falling weather={weather} skyHeight={skyHeight} reduced={reduced} />;
});
