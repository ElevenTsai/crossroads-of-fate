import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PillFrame } from './Art';
import { useSound } from './Audio';
import { Text } from './Typography';

export function ChoicePill({
  label,
  selected = false,
  role = 'button',
  icon,
  onPress,
}: {
  label: string;
  selected?: boolean;
  role?: 'button' | 'radio' | 'checkbox';
  icon?: ReactNode;
  onPress: () => void;
}) {
  const { play } = useSound();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      aria-checked={role === 'button' ? undefined : selected}
      aria-selected={role === 'button' ? selected : undefined}
      onPress={() => {
        play('tap');
        onPress();
      }}
      style={({ pressed }) => [s.pill, role === 'radio' && s.column, pressed && s.pressed]}
    >
      <PillFrame />
      {selected && <View pointerEvents="none" style={s.selected} />}
      {icon}
      <Text
        numberOfLines={role === 'button' ? undefined : 1}
        adjustsFontSizeToFit={role !== 'button'}
        style={[s.text, selected && s.selectedText]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pill: {
    maxWidth: '100%',
    minHeight: 43,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    justifyContent: 'center',
  },
  column: { width: '48%', paddingHorizontal: 9 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  text: { color: '#502D1E', fontSize: 17, flexShrink: 1 },
  selected: {
    ...StyleSheet.absoluteFill,
    margin: 3,
    borderRadius: 24,
    backgroundColor: '#f9bb4b85',
  },
  selectedText: { color: '#863514' },
});
