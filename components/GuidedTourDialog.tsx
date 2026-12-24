import { useEffect, useRef } from "react";
import { Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton } from "./ui";
import { colors, fonts, radius, spacing, typeScale } from "../lib/theme";

/** A horizontal drag past this many px counts as a deliberate swipe rather
 *  than an incidental touch. */
const SWIPE_THRESHOLD = 48;

export function GuidedTourDialog({
  eyebrow,
  title,
  body,
  focus,
  step,
  total,
  primaryTitle,
  onPrimary,
  onBack,
  onSkip,
}: {
  eyebrow: string;
  title: string;
  body: string;
  focus: string;
  step: number;
  total: number;
  primaryTitle: string;
  onPrimary: () => void;
  /** Omit on the first step — there is nothing before it to swipe back to. */
  onBack?: () => void;
  onSkip: () => void;
}) {
  const entrance = useRef(new Animated.Value(0)).current;
  const primaryRef = useRef(onPrimary);
  const backRef = useRef(onBack);
  const settledRef = useRef(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    primaryRef.current = onPrimary;
    backRef.current = onBack;
  }, [onPrimary, onBack]);

  const finish = (action?: () => void) => {
    if (settledRef.current || !action) return;
    settledRef.current = true;
    action();
  };

  // Swipe left to move on early (same as tapping the primary button),
  // swipe right to go back a step. Nothing advances on its own: a parent
  // reading one-handed with a baby should never have a card taken away.
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dx <= -SWIPE_THRESHOLD) {
          finish(primaryRef.current);
        } else if (gesture.dx >= SWIPE_THRESHOLD) {
          finish(backRef.current);
        }
      },
    })
  ).current;

  useEffect(() => {
    settledRef.current = false;
    entrance.setValue(0);
    Animated.timing(entrance, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [entrance, step]);

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => finish(onSkip)}
    >
      <View
        style={[
          styles.wrap,
          { paddingBottom: Math.max(insets.bottom + 104, spacing.lg) },
        ]}
      >
        <View style={styles.veil} />
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.card,
            {
              opacity: entrance,
              transform: [
                {
                  translateY: entrance.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.topRow}>
            <View style={styles.topRowLeft}>
              {onBack && (
                <Pressable onPress={() => finish(onBack)} hitSlop={10} accessibilityRole="button">
                  <Text style={styles.back}>‹ Back</Text>
                </Pressable>
              )}
              <Text style={styles.eyebrow}>{eyebrow}</Text>
            </View>
            <Pressable onPress={() => finish(onSkip)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.skip}>Skip</Text>
            </Pressable>
          </View>
          <Text style={styles.focus}>{focus}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.dots}>
            {Array.from({ length: total }).map((_, index) => (
              <View key={index} style={[styles.dot, index === step && styles.dotActive]} />
            ))}
          </View>
          <PrimaryButton title={primaryTitle} tone="accent" onPress={() => finish(onPrimary)} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: spacing.lg,
  },
  veil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(44, 44, 44, 0.28)",
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 26,
    elevation: 5,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  topRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.caption,
    letterSpacing: 1.3,
    textTransform: "uppercase",
    color: colors.warmTaupe,
  },
  back: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.bodySmall,
    color: colors.warmTaupe,
  },
  skip: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.bodySmall,
    color: colors.textMuted,
  },
  focus: {
    alignSelf: "flex-start",
    fontFamily: fonts.serifItalic,
    fontSize: typeScale.body,
    lineHeight: typeScale.body * 1.35,
    color: colors.warmTaupe,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: typeScale.h2,
    lineHeight: typeScale.h2 * 1.24,
    color: colors.charcoal,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: typeScale.bodySmall,
    lineHeight: typeScale.bodySmall * 1.5,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.warmTaupe,
  },
});
