import * as Haptics from 'expo-haptics';
import { type ReactNode, useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from './theme';

const native = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A light tap on phones. Does nothing on the web. */
export function tapFeedback(kind: 'light' | 'select' | 'success' = 'light') {
  if (!native) return;
  if (kind === 'select') void Haptics.selectionAsync().catch(() => undefined);
  else if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

/** A Pressable that shrinks a little while held and taps the phone on press. */
export function PressScale({
  children,
  style,
  onPress,
  disabled,
  haptic = 'light',
  scaleTo = 0.97,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  haptic?: 'light' | 'select' | 'success' | 'none';
  scaleTo?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.spring(scale, { toValue: value, useNativeDriver: native, speed: 40, bounciness: value === 1 ? 6 : 0 }).start();
  return (
    <AnimatedPressable
      {...rest}
      style={[style, { transform: [{ scale }] }, disabled ? { opacity: 0.45 } : null]}
      disabled={disabled}
      onPressIn={(event) => {
        to(scaleTo);
        rest.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        to(1);
        rest.onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic !== 'none') tapFeedback(haptic);
        onPress?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Fades and lifts its children in once, when the screen opens. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(value, { toValue: 1, duration: 320, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [value, delay]);
  const translateY = value.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });
  return <Animated.View style={[style, { opacity: value, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** A grey block that gently pulses while content loads. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const value = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(value, { toValue: 0.45, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);
  return <Animated.View style={[{ backgroundColor: colors.bgSunken, borderRadius: 12 }, style, { opacity: value }]} />;
}
