import { StyleSheet, Switch, type SwitchProps } from 'react-native';

const trackColor = { true: '#e75336', false: '#c6ab93' };

// iOS sets alignSelf to flex-start on Switch, overriding the parent row's alignment.
export function AppSwitch({ style, ...props }: SwitchProps) {
  return <Switch trackColor={trackColor} {...props} style={[style, styles.centered]} />;
}

const styles = StyleSheet.create({
  centered: { alignSelf: 'center', flexShrink: 0 },
});
