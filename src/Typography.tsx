import type { ComponentPropsWithRef } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeInput } from 'react-native';

const styles = StyleSheet.create({
  ink: { fontFamily: 'Play' },
});

export function Text({ style, ...props }: ComponentPropsWithRef<typeof NativeText>) {
  return <NativeText {...props} style={[styles.ink, style]} />;
}

export function TextInput({ style, ...props }: ComponentPropsWithRef<typeof NativeInput>) {
  return <NativeInput {...props} style={[styles.ink, style]} />;
}
