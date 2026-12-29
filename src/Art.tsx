import { Image, StyleSheet } from 'react-native';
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
