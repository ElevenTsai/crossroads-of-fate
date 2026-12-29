import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
const art = {
  selected: require('../assets/art/selected.png'),
  paint: require('../assets/art/paint.png'),
  grain: require('../assets/art/grain.png'),
  paper: require('../assets/art/paper.png'),
  sign: require('../assets/art/sign.png'),
  book: require('../assets/art/book.png'),
  pawNight: require('../assets/art/paw-night.png'),
  gearNight: require('../assets/art/gear-night.png'),
  paw: require('../assets/art/paw.png'),
  gear: require('../assets/art/gear.png'),
};
export function Art({
  name,
  size,
  light = false,
}: {
  name: keyof typeof art;
  size?: number;
  light?: boolean;
}) {
  return (
    <Image
      accessible={false}
      pointerEvents="none"
      source={art[name]}
      resizeMode={size ? 'contain' : 'stretch'}
      style={[
        size
          ? { width: size, height: size }
          : { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
        light && { tintColor: '#fff9e9' },
      ]}
    />
  );
}

// Keep the whole title on the top quarter of the 864 × 1152 paper.
// Stretch only the middle 9/16, overlapping the edges to avoid pixel seams.
export function PaperFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.sheet}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.top}>
          <Image
            accessible={false}
            source={art.paper}
            resizeMode="stretch"
            style={styles.topImage}
          />
        </View>
        <View style={styles.middle}>
          <Image accessible={false} source={art.paper} resizeMode="stretch" style={styles.strip} />
        </View>
        <View style={styles.bottom}>
          <Image
            accessible={false}
            source={art.paper}
            resizeMode="stretch"
            style={styles.bottomImage}
          />
        </View>
      </View>
      <View style={styles.sheetContent}>{children}</View>
    </View>
  );
}
const styles = StyleSheet.create({
  sheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
    minHeight: 256,
    overflow: 'hidden',
  },
  sheetContent: {
    marginHorizontal: '8%',
    marginTop: '17%',
    marginBottom: '17%',
    flexShrink: 1,
    minHeight: 0,
    overflow: 'hidden',
  },
  top: { width: '100%', aspectRatio: 3, overflow: 'hidden' },
  topImage: { position: 'absolute', width: '100%', height: '400%', top: 0 },
  middle: { flex: 1, marginVertical: -1, overflow: 'hidden' },
  strip: { position: 'absolute', width: '100%', height: '177.777778%', top: '-44.444444%' },
  bottom: { width: '100%', aspectRatio: 4, overflow: 'hidden' },
  bottomImage: { position: 'absolute', width: '100%', height: '533.333333%', bottom: 0 },
});
