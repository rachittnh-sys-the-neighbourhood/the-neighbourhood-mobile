import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "../components/Logo";
import { ReplayTourDialog } from "../components/ReplayTourDialog";
import { StartOverDialog } from "../components/StartOverDialog";
import { GhostButton } from "../components/ui";
import { useAuth } from "../lib/AuthProvider";
import { ACCOUNT_SAVING_READY } from "../lib/authMode";
import { computeAge } from "../lib/childAge";
import { colors, fonts, radius, spacing, typeScale } from "../lib/theme";

const PRIVACY_URL = "https://www.theneighbourhood.co.in/privacy";
const TERMS_URL = "https://www.theneighbourhood.co.in/terms";

/**
 * Family + account settings. Reached from the avatar in the top-right of
 * every tab, presented as a modal — deliberately not a fourth tab, and
 * not on Today's Plan, which shouldn't make room for account chrome
 * every single day.
 */
export default function Profile() {
  const router = useRouter();
  const { parentName, child, signOut, deleteAccount, accountLinked, accountEmail } = useAuth();
  const age = child ? computeAge(child.date_of_birth) : null;
  const canOpenAccount = accountLinked || ACCOUNT_SAVING_READY;
  const [showReplayDialog, setShowReplayDialog] = useState(false);
  const [showStartOverDialog, setShowStartOverDialog] = useState(false);

  const replayTour = () => {
    setShowReplayDialog(false);
    router.replace("/home?guidedTour=1&step=0&replay=1");
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.inner} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.close} accessibilityRole="button">
          <Text style={styles.closeLabel}>Done</Text>
        </Pressable>

        <View style={styles.brand}>
          <LogoMark size={30} />
        </View>

        <Text style={styles.eyebrow}>FAMILY</Text>
        <Text style={styles.title}>{parentName ?? "You"}</Text>

        {child && (
          <View style={styles.card}>
            <Text style={styles.childName}>{child.name}</Text>
            <Text style={styles.childMeta}>{age ? `${age.label} old` : "Age not set"}</Text>
          </View>
        )}

        <View style={styles.settingsList}>
          {/* Account safety, stated plainly. An unlinked account is one
              reinstall away from losing everything, and the parent has no
              way to know that unless we say so. */}
          <Pressable
            onPress={() => router.push("/secure-account")}
            disabled={!canOpenAccount}
            style={[styles.settingRow, !accountLinked && styles.settingRowAlert]}
            accessibilityRole={canOpenAccount ? "button" : undefined}
          >
            <View>
              <Text style={styles.settingTitle}>
                {accountLinked ? "Account" : canOpenAccount ? "Keep this family safe" : "Saved on this phone only"}
              </Text>
              <Text style={styles.settingBody}>
                {accountLinked
                  ? `Saved to ${accountEmail}. Sign in anywhere to find your family.`
                  : canOpenAccount
                    ? "Right now this family can only be opened from this phone. Attach a sign-in so it follows you to a new one."
                    : "Your family can only be opened from this phone for now, so please don't remove the app or clear its data. Saving it to an account is coming."}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push("/child/edit")}
            style={styles.settingRow}
            accessibilityRole="button"
          >
            <View>
              <Text style={styles.settingTitle}>Child details</Text>
              <Text style={styles.settingBody}>Name, birthday, and gender.</Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => router.push("/recovery-settings")}
            style={styles.settingRow}
            accessibilityRole="button"
          >
            <View>
              <Text style={styles.settingTitle}>Recovery profile</Text>
              <Text style={styles.settingBody}>Your role, birth method, and feeding method.</Text>
            </View>
          </Pressable>
          {/* Phone app only: the web version has no way to schedule one. */}
          {Platform.OS !== "web" && (
            <Pressable
              onPress={() => router.push("/child/vaccinations")}
              style={styles.settingRow}
              accessibilityRole="button"
            >
              <View>
                <Text style={styles.settingTitle}>Vaccine reminders</Text>
                <Text style={styles.settingBody}>
                  A reminder on the morning a vaccine is due. Open Vaccinations once and allow
                  notifications to turn them on.
                </Text>
              </View>
            </Pressable>
          )}
          <Pressable onPress={() => setShowReplayDialog(true)} style={styles.settingRow} accessibilityRole="button">
            <View>
              <Text style={styles.settingTitle}>Take the tour again</Text>
              <Text style={styles.settingBody}>A quick refresher whenever you need it.</Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.signOut}>
          {/* Signing out is only offered when signing back in is possible.
              Without a sign-in attached it would destroy the only key to
              the family, so that case gets deletion, named as such. */}
          {accountLinked && <GhostButton title="Sign out" onPress={signOut} />}
          <GhostButton
            title={accountLinked ? "Delete account" : "Delete everything and start over"}
            onPress={() => setShowStartOverDialog(true)}
          />
          <View style={styles.legalRow}>
            <GhostButton title="Privacy" onPress={() => void Linking.openURL(PRIVACY_URL)} />
            <GhostButton title="Terms" onPress={() => void Linking.openURL(TERMS_URL)} />
          </View>
        </View>
      </ScrollView>
      <ReplayTourDialog
        visible={showReplayDialog}
        onDismiss={() => setShowReplayDialog(false)}
        onConfirm={replayTour}
      />
      <StartOverDialog
        visible={showStartOverDialog}
        childName={child?.name ?? "your child"}
        onCancel={() => setShowStartOverDialog(false)}
        accountLinked={accountLinked}
        onKeepSafe={
          !accountLinked && ACCOUNT_SAVING_READY
            ? () => {
                setShowStartOverDialog(false);
                router.push("/secure-account");
              }
            : undefined
        }
        onDelete={deleteAccount}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  inner: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  close: {
    alignSelf: "flex-end",
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  closeLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.body,
    color: colors.warmTaupe,
  },
  brand: {
    marginBottom: spacing.md,
  },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.caption,
    letterSpacing: 1.5,
    color: colors.warmTaupe,
    marginBottom: spacing.sm,
  },
  title: {
    fontFamily: fonts.bodyBold,
    fontSize: typeScale.h1,
    color: colors.charcoal,
  },
  card: {
    marginTop: spacing.xl,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  tourHighlight: {
    borderWidth: 1,
    borderColor: colors.warmTaupe,
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4,
  },
  childName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.h3,
    color: colors.charcoal,
  },
  childMeta: {
    fontFamily: fonts.body,
    fontSize: typeScale.bodySmall,
    color: colors.textMuted,
    marginTop: 2,
  },
  signOut: {
    marginTop: "auto",
    paddingTop: spacing.xl,
    marginBottom: spacing.lg,
    alignItems: "center",
    gap: spacing.md,
  },
  legalRow: {
    flexDirection: "row",
    gap: spacing.lg,
  },
  settingsList: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  settingRow: {
    backgroundColor: "rgba(255, 255, 255, 0.58)",
    borderRadius: radius.md,
    padding: spacing.md,
  },
  // Warm, not alarming — this is a nudge, not an error state.
  settingRowAlert: {
    backgroundColor: "rgba(201, 165, 142, 0.20)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(139, 116, 91, 0.30)",
  },
  settingTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: typeScale.bodySmall,
    color: colors.charcoal,
  },
  settingBody: {
    fontFamily: fonts.body,
    fontSize: typeScale.caption,
    lineHeight: typeScale.caption * 1.45,
    color: colors.textMuted,
    marginTop: 2,
  },
});
