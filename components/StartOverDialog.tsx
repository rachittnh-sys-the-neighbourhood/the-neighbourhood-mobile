import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius, spacing, typeScale } from "../lib/theme";

/**
 * The confirmation for permanently deleting a family — a real Modal rather
 * than Alert.alert, because react-native-web's Alert.alert is a no-op.
 *
 * One dialog for both cases because the server does the same thing in
 * each; only the wording and the "keep it safe" way out differ. It closes
 * only once the server has confirmed, so it can never claim data is gone
 * when it isn't.
 */
export function StartOverDialog({
  visible,
  childName,
  accountLinked,
  onCancel,
  onKeepSafe,
  onDelete,
}: {
  visible: boolean;
  childName: string;
  accountLinked: boolean;
  onCancel: () => void;
  /** Omit when there is no working way to save the family. */
  onKeepSafe?: () => void;
  onDelete: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (visible) setFailed(false);
  }, [visible]);

  const cancel = () => {
    if (!deleting) onCancel();
  };

  const remove = async () => {
    setDeleting(true);
    setFailed(false);
    try {
      await onDelete();
    } catch {
      setFailed(true);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cancel}>
      <View style={styles.veil}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={cancel}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">
            {accountLinked ? "Delete your account?" : "Delete everything and start over?"}
          </Text>
          <Text style={styles.body}>
            This permanently deletes {childName}&rsquo;s milestones, vaccination records and plans,
            your own profile, your conversations with Ask, and anything you&rsquo;ve posted in
            Community along with its replies. It can&rsquo;t be undone.
          </Text>

          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              We couldn&rsquo;t delete it just now, and nothing has been removed. Check your
              connection and try again.
            </Text>
          )}

          {onKeepSafe && (
            <Pressable
              onPress={onKeepSafe}
              disabled={deleting}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>Keep it safe instead</Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => void remove()}
            disabled={deleting}
            style={({ pressed }) => [styles.eraseButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Delete permanently"
            accessibilityState={{ busy: deleting, disabled: deleting }}
          >
            {deleting ? (
              <ActivityIndicator color={colors.error} />
            ) : (
              <Text style={styles.eraseButtonText}>Delete permanently</Text>
            )}
          </Pressable>

          <Pressable
            onPress={cancel}
            disabled={deleting}
            style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  veil: {
    flex: 1,
    backgroundColor: "rgba(44, 44, 44, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: typeScale.h3,
    color: colors.charcoal,
    marginBottom: spacing.sm,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: typeScale.bodySmall,
    lineHeight: typeScale.bodySmall * 1.5,
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  error: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.bodySmall,
    lineHeight: typeScale.bodySmall * 1.5,
    color: colors.error,
    marginBottom: spacing.md,
  },
  primaryButton: {
    paddingVertical: spacing.sm + 4,
    borderRadius: radius.pill,
    backgroundColor: colors.charcoal,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  primaryButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.bodySmall,
    color: colors.white,
  },
  eraseButton: {
    paddingVertical: spacing.sm + 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.error,
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  eraseButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.bodySmall,
    color: colors.error,
  },
  cancelButton: {
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  cancelButtonText: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.bodySmall,
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.72,
  },
});
