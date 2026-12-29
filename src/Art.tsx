import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
const art = {
  paint: require('../assets/art/paint.png'),
  grain: require('../assets/art/grain.png'),
  paper: require('../assets/art/paper.png'),
  town: require('../assets/art/town.png'),
  sign: require('../assets/art/sign.png'),
  book: require('../assets/art/book.png'),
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

// Keep the illustrated ends at their native aspect ratio. Only the blank
// middle 62.5% of the 864 × 1152 sheet changes height with the dialog.
export function PaperFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.sheet}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.end}>
          <Image
            accessible={false}
            source={art.paper}
            resizeMode="stretch"
            style={[styles.edge, { top: 0 }]}
          />
        </View>
        <View style={styles.middle}>
          <Image accessible={false} source={art.paper} resizeMode="stretch" style={styles.strip} />
        </View>
        <View style={styles.end}>
          <Image
            accessible={false}
            source={art.paper}
            resizeMode="stretch"
            style={[styles.edge, { bottom: 0 }]}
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
    minHeight: 220,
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
  end: { width: '100%', aspectRatio: 4, overflow: 'hidden' },
  edge: { position: 'absolute', width: '100%', height: '533.333333%' },
  middle: { flex: 1, overflow: 'hidden' },
  strip: { position: 'absolute', width: '100%', height: '160%', top: '-30%' },
});
