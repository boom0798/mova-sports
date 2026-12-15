import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from './components';
import { tapFeedback } from './motion';
import { colors, glow, heading, text } from './theme';

const native = Platform.OS !== 'web';
const PIECES = 28;
const CONFETTI = [colors.brand, colors.onDark, colors.warn, colors.limeInk];

/** A full-screen burst: a lime check that pops in, confetti flying out, and a big line. Taps the phone once. */
export function Celebration({ title, body, onDone, duration = 2800 }: { title: string; body?: string; onDone: () => void; duration?: number }) {
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, index) => {
        const angle = (index / PIECES) * Math.PI * 2 + (index % 3) * 0.2;
        const distance = 120 + ((index * 37) % 90);
        return {
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance - 30,
          spin: `${((index * 53) % 360) + 180}deg`,
          color: CONFETTI[index % CONFETTI.length],
          wide: index % 2 === 0,
        };
      }),
    [],
  );

  useEffect(() => {
    tapFeedback('success');
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: native }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 14 }),
      Animated.timing(burst, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]).start();
    const timer = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 260, useNativeDriver: native }).start(() => onDone());
    }, duration);
    return () => clearTimeout(timer);
  }, [burst, duration, fade, onDone, pop]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, { opacity: fade }]} accessibilityViewIsModal accessibilityLiveRegion="assertive">
      <Pressable style={styles.center} onPress={onDone} accessibilityRole="button" accessibilityLabel={`${title}. ${body ?? ''} Tap to close.`}>
        <View style={styles.stage}>
          {pieces.map((piece, index) => (
            <Animated.View
              key={index}
              style={[
                styles.piece,
                piece.wide ? styles.pieceWide : null,
                {
                  backgroundColor: piece.color,
                  opacity: burst.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, piece.x] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, piece.y + 60] }) },
                    { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', piece.spin] }) },
                  ],
                },
              ]}
            />
          ))}
          <Animated.View style={[styles.badge, glow, { transform: [{ scale: pop }] }]}>
            <Icon name="checkmark" size={64} color={colors.primaryInk} />
          </Animated.View>
        </View>
        <Animated.Text style={[styles.title, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>{title}</Animated.Text>
        {body ? <Text style={styles.body}>{body}</Text> : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(5,6,5,0.88)', zIndex: 50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  stage: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', width: 8, height: 8, borderRadius: 2 },
  pieceWide: { width: 14, height: 6 },
  badge: { width: 128, height: 128, borderRadius: 64, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  title: { ...heading(46, colors.onDark), textAlign: 'center' },
  body: { ...text(16, '600', colors.onDarkMuted), textAlign: 'center', lineHeight: 22, maxWidth: 320 },
});
