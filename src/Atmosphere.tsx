import { Image, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

export const weathers = [
  { kind: 'clear', name: '晴天', tint: '#ffb62f26' },
  { kind: 'cloud', name: '多云', tint: '#8fb8e341' },
  { kind: 'overcast', name: '阴天', tint: '#52618668' },
  { kind: 'fog', name: '雾天', tint: '#dfebea80' },
  { kind: 'rain', name: '雨天', tint: '#35679669' },
  { kind: 'storm', name: '雷雨', tint: '#30285793' },
  { kind: 'snow', name: '雪天', tint: '#deefff80' },
] as const;
export type Atmosphere = { weather?: string; night: boolean; reduced: boolean };
export const midnight = '#232641';
export const horizon = '#49476a';

function Motif({
  icon,
  right = false,
  wispy = false,
}: {
  icon: 'sun' | 'moon' | 'cloud' | 'bolt';
  right?: boolean;
  wispy?: boolean;
}) {
  return (
    <View
      style={{
        position: 'absolute',
        width: wispy ? '14%' : '18%',
        opacity: wispy ? 0.55 : 1,
        maxWidth: 106,
        aspectRatio: 1,
        overflow: 'hidden',
        bottom: '-4%',
        ...(right ? { right: '6%' } : { left: '6%' }),
      }}
    >
      <Image
        source={require('../assets/art/weather.png')}
        accessible={false}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          width: '200%',
          height: '200%',
          left: icon === 'moon' || icon === 'cloud' ? '-100%' : 0,
          top: icon === 'moon' || icon === 'bolt' ? '-100%' : 0,
        }}
      />
    </View>
  );
}

export function Sky({ weather, night }: Pick<Atmosphere, 'weather' | 'night'>) {
  const tint = weathers.find((w) => w.kind === weather)?.tint;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Image
        accessible={false}
        source={night ? require('../assets/art/night-sky.jpg') : require('../assets/art/town.png')}
        resizeMode="stretch"
        style={{ width: '100%', height: night ? '100%' : '940%' }}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: night ? undefined : tint,
            backgroundImage: night
              ? `linear-gradient(to bottom, ${horizon}00 74%, ${horizon} 100%)`
              : 'linear-gradient(to bottom, #fff7e700 20%, #fff7e7 100%)',
          },
        ]}
      />
      {night && <Motif icon="moon" />}
      {!night && weather === 'clear' && <Motif icon="sun" />}
      {weather === 'cloud' && <Motif icon="cloud" right wispy={night} />}
      {!night && weather === 'cloud' && <Motif icon="cloud" />}
      {weather === 'storm' && <Motif icon="bolt" right />}
    </View>
  );
}

// Two copies of a tile travel exactly one tile per loop, so the seam is invisible.
function Precipitation({ weather, reduced }: Pick<Atmosphere, 'weather' | 'reduced'>) {
  const snow = weather === 'snow',
    storm = weather === 'storm';
  const count = snow ? 38 : storm ? 60 : 36;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      {[0, 1].map((layer) => (
        <View
          key={layer}
          style={{
            position: 'absolute',
            width: '200%',
            height: '160%',
            left: '-50%',
            top: '-30%',
            transform: [{ rotate: snow ? '0deg' : storm ? '30deg' : '10deg' }],
          }}
        >
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              !reduced && {
                animationName: {
                  from: { transform: [{ translateY: '-100%' }, { translateX: 0 }] },
                  '50%': {
                    transform: [
                      { translateY: '-50%' },
                      { translateX: snow ? (layer ? 18 : -24) : 0 },
                    ],
                  },
                  to: { transform: [{ translateY: '0%' }, { translateX: 0 }] },
                },
                animationDuration: (snow ? 9900 : storm ? 840 : 1550) * (layer ? 1 : 1.42),
                animationTimingFunction: 'linear',
                animationIterationCount: 'infinite',
              },
            ]}
          >
            {Array.from({ length: count * (reduced ? 1 : 2) }, (_, i) => {
              const seed = (i % count) + layer * 53;
              const size = 3 + layer * 2 + (seed % 3);
              const left = `${10 + ((seed * seed * 13.71 + seed * 23.39) % 80)}%` as const;
              const top = `${((seed * 61.803) % 100) + (i >= count ? 100 : 0)}%` as const;
              if (snow && layer && seed % 4 === 0)
                return (
                  <Text
                    key={i}
                    accessible={false}
                    style={{
                      position: 'absolute',
                      left,
                      top,
                      fontSize: 16,
                      color: 'white',
                      textShadowColor: '#6694ba99',
                      textShadowRadius: 3,
                    }}
                  >
                    ❄︎
                  </Text>
                );
              return (
                <View
                  key={i}
                  style={{
                    position: 'absolute',
                    left,
                    top,
                    width: snow ? size : layer ? 2 : 1,
                    height: snow ? size : (storm ? 17 : 10) + (seed % 8),
                    borderRadius: 6,
                    backgroundColor: '#fff',
                    opacity: layer ? 0.8 : 0.52,
                  }}
                />
              );
            })}
          </Animated.View>
        </View>
      ))}
    </View>
  );
}

// Cast the same moonlight on the painted houses and wooden signs.
// Leave the edges clear where the illustration meets the sky and footer.
export function Moonlight() {
  return <View pointerEvents="none" style={styles.moonlight} />;
}

const styles = StyleSheet.create({
  moonlight: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(to bottom, #24275500, #24275552 9%, #24275540 53%, #24275552 89%, #24275500)',
  },
});

export function AtmosphereLayer({ weather, night, reduced }: Atmosphere) {
  const tint = weathers.find((w) => w.kind === weather)?.tint;
  const bottom = night ? midnight : '#fff7e7';
  return (
    <>
      {tint && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: night ? 0.22 : 1,
              backgroundImage: `linear-gradient(to bottom, ${tint.slice(0, 7)}00, ${tint} 5%)`,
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
      {weather === 'clear' && !night && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundImage: 'linear-gradient(120deg, #ffec8990, #fff8ae00 48%)' },
          ]}
        />
      )}
      {['snow', 'rain', 'storm'].includes(weather ?? '') && (
        <Precipitation key={weather} weather={weather} reduced={reduced} />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundImage: `linear-gradient(to bottom, ${bottom}00 84%, ${bottom} 100%)`,
          },
        ]}
      />
    </>
  );
}
