import { useRouter, type ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { reportError } from "../lib/reportError";
import { colors, spacing } from "../lib/theme";
import { GhostButton, PrimaryButton } from "./ui";

/** What a parent sees if a screen crashes, instead of a blank page. Uses
 *  system fonts: it may render before the app's own fonts have loaded. */
export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const router = useRouter();
  useEffect(() => {
    reportError(error, "screen crash");
  }, [error]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title} accessibilityRole="header">
        Something went wrong on our side.
      </Text>
      <Text style={styles.body}>Anything you&rsquo;ve already saved is safe. Let&rsquo;s try that again.</Text>
      <PrimaryButton title="Try again" onPress={() => void retry()} />
      <GhostButton
        title="Go to Home"
        onPress={() => {
          router.replace("/");
          void retry();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.cream,
  },
  title: { fontSize: 22, fontWeight: "700", color: colors.charcoal },
  body: { fontSize: 16, lineHeight: 24, color: colors.textMuted },
});
