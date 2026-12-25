import * as AppleAuthentication from "expo-apple-authentication";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, Eyebrow, GhostButton, PrimaryButton, TextField, Title } from "../components/ui";
import { useAuth } from "../lib/AuthProvider";
import * as expertsDb from "../lib/db/experts";
import * as sessionDb from "../lib/db/session";
import { expertErrorMessage, formProblem, type ExpertForm } from "../lib/expertRules";
import { colors, fonts, radius, spacing, typeScale } from "../lib/theme";

const EMPTY: ExpertForm = { fullName: "", registration: "", council: "", contact: "" };
const HELP = "founders@theneighbourhood.co.in";

/**
 * Where an invited professional lands: sign in, fill in one short form, then
 * see where their application has got to. The same address serves all three,
 * so the link in their WhatsApp keeps working as a status page.
 */
export default function ExpertPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ invite?: string }>();
  const { loading, familyLoading, session, child, accountLinked, refreshFamily, signOut } = useAuth();

  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [invite, setInvite] = useState<expertsDb.InviteState | null>(null);
  const [application, setApplication] = useState<expertsDb.MyApplication | null>(null);
  const [form, setForm] = useState<ExpertForm>(EMPTY);
  const [busy, setBusy] = useState<"google" | "apple" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  const userId = session?.user?.id ?? null;

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const code = params.invite || (await expertsDb.rememberedInvite());
      const [state, mine] = await Promise.all([
        code ? expertsDb.checkInvite(code) : Promise.resolve(null),
        userId && accountLinked ? expertsDb.myApplication() : Promise.resolve(null),
      ]);
      if (code && state === "open") await expertsDb.rememberInvite(code);
      else await expertsDb.forgetInvite();
      setToken(code || null);
      setInvite(state);
      setApplication(mine);
      if (mine) {
        setForm({
          fullName: mine.full_name,
          registration: mine.registration_number,
          council: mine.council,
          contact: mine.contact,
        });
      }
    } catch {
      setLoadFailed(true);
    } finally {
      setReady(true);
    }
  }, [params.invite, userId, accountLinked]);

  useEffect(() => {
    if (!loading) void load();
  }, [loading, load]);

  const signIn = async (provider: "google" | "apple") => {
    setBusy(provider);
    setError(null);
    try {
      await (provider === "google" ? sessionDb.signInWithGoogle() : sessionDb.signInWithApple());
      await refreshFamily();
    } catch {
      setError("Sign-in didn't go through. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const edit = (change: Partial<ExpertForm>) => {
    setError(null);
    setForm((f) => ({ ...f, ...change }));
  };

  const send = async () => {
    const problem = formProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy("send");
    setError(null);
    try {
      await expertsDb.submitApplication(form, token);
      await expertsDb.forgetInvite();
      await load();
    } catch (err) {
      setError(expertErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  // Otherwise an invite they chose not to use would reopen on every launch.
  const leave = () => {
    void expertsDb.forgetInvite().then(() => router.replace("/home"));
  };

  const status = application?.status;
  const canReapply = invite === "open" && (status === "declined" || status === "withdrawn");
  const showForm = accountLinked && !child && (status === "needs_info" || (invite === "open" && !status) || canReapply);

  const content = () => {
    if (loading || familyLoading || !ready) return <ActivityIndicator color={colors.warmTaupe} />;

    if (loadFailed) {
      return (
        <>
          <Title>We couldn&rsquo;t load this page.</Title>
          <Body muted>Check your connection and try again.</Body>
          <PrimaryButton title="Try again" onPress={() => void load()} />
        </>
      );
    }

    if (showForm) {
      return (
        <>
          <Title>Tell us about your practice</Title>
          {status === "needs_info" && application?.note ? (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>We need a little more</Text>
              <Body>{application.note}</Body>
            </View>
          ) : (
            <Body muted>
              It takes about two minutes. We check every registration ourselves before anyone
              answers as an expert.
            </Body>
          )}
          <View>
            <TextField
              label="Full name, as registered"
              value={form.fullName}
              onChangeText={(fullName) => edit({ fullName })}
              autoComplete="name"
              maxLength={80}
            />
            <TextField
              label="Medical registration number"
              value={form.registration}
              onChangeText={(registration) => edit({ registration })}
              autoCapitalize="characters"
              maxLength={40}
            />
            <TextField
              label="Registered with"
              placeholder="For example, Karnataka Medical Council"
              value={form.council}
              onChangeText={(council) => edit({ council })}
              maxLength={80}
            />
            <TextField
              label="Clinic phone or work email"
              value={form.contact}
              onChangeText={(contact) => edit({ contact })}
              autoCapitalize="none"
              maxLength={160}
            />
          </View>
          <Body muted>
            Parents will see your name, that you&rsquo;re a paediatrician, and when we checked your
            registration. Your number and contact details stay with us. Your name appears on
            everything you reply, so please use this account only for answering as an expert.
          </Body>
          {error && <Text style={styles.error}>{error}</Text>}
          <PrimaryButton title="Send for checking" onPress={() => void send()} loading={busy === "send"} />
        </>
      );
    }

    if (status === "approved") {
      return (
        <>
          <Title>You&rsquo;re all set, {application?.full_name}.</Title>
          <Body muted>
            Your replies now show your name and that we&rsquo;ve checked your registration. We
            check again once a year.
          </Body>
          <PrimaryButton title="Open Community" onPress={() => router.replace("/community")} />
        </>
      );
    }

    if (status) {
      const text = {
        pending: [
          "Thank you. We're checking your details.",
          "This usually takes up to 3 working days. We may call your clinic. Open this page again any time to see where things are.",
        ],
        declined: ["We couldn't confirm your registration.", `If you think that's a mistake, write to ${HELP}.`],
        withdrawn: ["You're no longer listed as an expert.", `Questions? Write to ${HELP}.`],
        expired: [
          "It's time for your yearly check.",
          `Your badge is paused until we've checked your registration again. Write to ${HELP} if you haven't heard from us.`,
        ],
        needs_info: ["", ""],
      }[status];
      return (
        <>
          <Title>{text[0]}</Title>
          <Body muted>{text[1]}</Body>
        </>
      );
    }

    if (invite !== "open") {
      return (
        <>
          <Title>{invite ? "This invite can't be used." : "Experts join by invitation."}</Title>
          <Body muted>
            {invite === "used"
              ? accountLinked
                ? "It has already been used. If that was you, sign in with the same account you used before."
                : "It has already been used. If that was you, sign in to see where your application is."
              : `Please write to ${HELP} for a new link.`}
          </Body>
          {invite === "used" && !accountLinked && !child && signInButtons()}
        </>
      );
    }

    if (accountLinked && child) return separateAccount();

    // Signing in here would replace a family that only this device can open.
    if (session && !accountLinked && child) {
      return (
        <>
          <Title>Please open this link somewhere else.</Title>
          <Body muted>
            {child.name}&rsquo;s record is saved only in this app, and signing in here would lose
            it. Open your invite in a different browser or on another phone. The link will still work.
          </Body>
        </>
      );
    }

    return (
      <>
        <Title>Answer parents&rsquo; questions as a paediatrician</Title>
        <Body muted>
          You&rsquo;ve been invited to join The Neighbourhood. Sign in, tell us where you&rsquo;re
          registered, and we&rsquo;ll check it before you start.
        </Body>
        {signInButtons()}
      </>
    );
  };

  const separateAccount = () => (
    <>
      <Title>Please use a separate account.</Title>
      <Body muted>
        You&rsquo;re signed in with your family&rsquo;s account. As an expert your name appears on
        everything you write, so the two need to stay apart. Open your invite in a different
        browser and sign in with another Google account.
      </Body>
    </>
  );

  const signInButtons = () => (
    <View style={styles.buttons}>
      {appleAvailable && (
        <PrimaryButton
          title="Continue with Apple"
          onPress={() => void signIn("apple")}
          loading={busy === "apple"}
          disabled={busy !== null}
        />
      )}
      <PrimaryButton
        title="Continue with Google"
        onPress={() => void signIn("google")}
        loading={busy === "google"}
        disabled={busy !== null}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <Eyebrow>The Neighbourhood</Eyebrow>
        {content()}
        {ready && child ? (
          <GhostButton title="Back to the app" onPress={leave} />
        ) : ready && accountLinked ? (
          <GhostButton title="Sign out" onPress={() => void signOut()} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  inner: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  buttons: { gap: spacing.sm },
  notice: {
    backgroundColor: colors.softSandLighter,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  noticeTitle: { fontFamily: fonts.bodySemiBold, fontSize: typeScale.body, color: colors.charcoal },
  error: { fontFamily: fonts.bodyMedium, fontSize: typeScale.bodySmall, color: colors.error },
});
