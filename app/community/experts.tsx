import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, GhostButton, PrimaryButton, Subtitle, TextField, Title } from "../../components/ui";
import * as expertsDb from "../../lib/db/experts";
import { expertErrorMessage, inviteMessage, inviteUrl, PROFESSION_LABEL } from "../../lib/expertRules";
import { colors, fonts, radius, spacing, typeScale } from "../../lib/theme";

const REGISTER_URL = "https://www.nmc.org.in/information-desk/indian-medical-register/";
const LIVE_ORIGIN = "https://the-neighbourhood-mobile-orcin.vercel.app";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/**
 * Admin only. Anyone else who finds this address gets the refusal the
 * database gives them; hiding the way in is a courtesy, not the lock.
 */
export default function ExpertAdmin() {
  const router = useRouter();
  const [data, setData] = useState<Awaited<ReturnType<typeof expertsDb.listForAdmin>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [link, setLink] = useState<{ url: string; label: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await expertsDb.listForAdmin());
    } catch (err) {
      setError(expertErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createInvite = async () => {
    setCreating(true);
    setError(null);
    try {
      const token = await expertsDb.createInvite(label.trim());
      const origin = Platform.OS === "web" ? window.location.origin : LIVE_ORIGIN;
      setLink({ url: inviteUrl(origin, token), label: label.trim() });
      setCopied(false);
      setLabel("");
      await load();
    } catch (err) {
      setError(expertErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const copyOrShare = async () => {
    if (!link) return;
    try {
      if (Platform.OS === "web") {
        await navigator.clipboard.writeText(link.url);
        setCopied(true);
      } else {
        await Share.share({ message: inviteMessage(link.url) });
      }
    } catch {
      setError("Copying didn't work. Press and hold the link to copy it.");
    }
  };

  const cancelInvite = async (id: string) => {
    try {
      await expertsDb.cancelInvite(id);
      setLink(null);
      await load();
    } catch (err) {
      setError(expertErrorMessage(err));
    }
  };

  const by = (...statuses: expertsDb.AdminExpert["status"][]) =>
    (data?.experts ?? []).filter((e) => statuses.includes(e.status));
  const waiting = by("pending");
  const approved = by("approved");
  const asked = by("needs_info");
  const past = by("declined", "withdrawn");

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <GhostButton
          title="‹ Community"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/community"))}
        />
        <Title>Experts</Title>
        {error && <Text style={styles.error}>{error}</Text>}

        {!data ? (
          error ? (
            <PrimaryButton title="Try again" onPress={() => void load()} />
          ) : (
            <ActivityIndicator color={colors.warmTaupe} />
          )
        ) : (
          <>
            <Subtitle>To review ({waiting.length})</Subtitle>
            {waiting.length === 0 && <Body muted>Nobody is waiting.</Body>}
            {waiting.map((e) => (
              <ReviewCard key={e.user_id + e.submitted_at} expert={e} onDone={load} />
            ))}

            <View style={styles.card}>
              <Subtitle>Invite a paediatrician</Subtitle>
              <TextField
                label="Who is it for? Only you see this."
                placeholder="Dr Rao, Indiranagar clinic"
                value={label}
                onChangeText={setLabel}
                maxLength={80}
              />
              <PrimaryButton
                title="Create invite link"
                onPress={() => void createInvite()}
                disabled={!label.trim()}
                loading={creating}
              />
              {link && (
                <View style={styles.linkBox}>
                  <Text style={styles.strong}>Link for {link.label}</Text>
                  <Text style={styles.small} selectable>
                    {link.url}
                  </Text>
                  <Text style={styles.small}>
                    Works once, for 14 days. You won&rsquo;t be able to see it again after leaving
                    this page.
                  </Text>
                  <PrimaryButton
                    title="Send on WhatsApp"
                    tone="accent"
                    onPress={() =>
                      void Linking.openURL(
                        `https://wa.me/?text=${encodeURIComponent(inviteMessage(link.url))}`
                      )
                    }
                  />
                  <GhostButton
                    title={Platform.OS === "web" ? (copied ? "Copied" : "Copy link") : "Share another way"}
                    onPress={() => void copyOrShare()}
                  />
                </View>
              )}
            </View>

            {data.invites.length > 0 && (
              <>
                <Subtitle>Invites not used yet ({data.invites.length})</Subtitle>
                {data.invites.map((i) => (
                  <View key={i.id} style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.strong}>{i.label}</Text>
                      <Text style={styles.small}>Until {day(i.expires_at)}</Text>
                    </View>
                    <GhostButton title="Cancel" onPress={() => void cancelInvite(i.id)} />
                  </View>
                ))}
              </>
            )}

            {asked.length > 0 && (
              <>
                <Subtitle>Waiting for their answer ({asked.length})</Subtitle>
                {asked.map((e) => (
                  <ReviewCard key={e.user_id + e.submitted_at} expert={e} onDone={load} />
                ))}
              </>
            )}

            <Subtitle>Approved ({approved.length})</Subtitle>
            {approved.length === 0 && <Body muted>No experts yet.</Body>}
            {approved.map((e) => (
              <ReviewCard key={e.user_id + e.submitted_at} expert={e} onDone={load} />
            ))}

            {past.length > 0 && (
              <>
                <Subtitle>Declined or removed ({past.length})</Subtitle>
                {past.map((e) => (
                  <View key={e.user_id} style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.strong}>{e.full_name}</Text>
                      <Text style={styles.small}>
                        {e.status === "declined" ? "Declined" : "Removed"}
                        {e.decided_at ? ` on ${day(e.decided_at)}` : ""}
                        {e.note ? `: ${e.note}` : ""}
                      </Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const CHECKS = [
  "I found this name and number on the council's register",
  "I spoke to them using a clinic number or email I found myself",
];

function ReviewCard({ expert, onDone }: { expert: expertsDb.AdminExpert; onDone: () => Promise<void> }) {
  const [ticked, setTicked] = useState<boolean[]>(CHECKS.map(() => false));
  const [asking, setAsking] = useState<"needs_info" | "decline" | "withdraw" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expired = expert.status === "approved" && !!expert.expires_at && new Date(expert.expires_at) <= new Date();
  const canApprove = expert.status === "pending" || expert.status === "approved";

  const decide = async (action: expertsDb.Decision) => {
    setBusy(true);
    setError(null);
    try {
      await expertsDb.decide(expert, action, note);
      setAsking(null);
      setNote("");
      setTicked(CHECKS.map(() => false));
      await onDone();
    } catch (err) {
      setError(expertErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const facts: [string, string | null][] = [
    ["Registration", expert.registration_number],
    ["Council", expert.council],
    ["Contact they gave", expert.contact],
    ["Signs in as", expert.email],
    ["Invited as", expert.invited_as],
    ["Sent", day(expert.submitted_at)],
    ...(expert.status === "approved" && expert.expires_at
      ? ([[expired ? "Expired" : "Check again by", day(expert.expires_at)]] as [string, string][])
      : []),
  ];

  const confirm = {
    needs_info: { label: "What do you need from them? They'll see this.", button: "Ask them", needsNote: true },
    decline: { label: "Reason, for your records. They won't see this.", button: "Decline", needsNote: false },
    withdraw: {
      label: "Reason, for your records. Their badge goes from all their replies.",
      button: "Remove as expert",
      needsNote: false,
    },
  };

  return (
    <View style={styles.card}>
      <View>
        <Text style={styles.name}>{expert.full_name}</Text>
        <Text style={styles.small}>{PROFESSION_LABEL[expert.profession] ?? expert.profession}</Text>
      </View>
      {facts.map(([k, v]) =>
        v ? (
          <View key={k} style={styles.fact}>
            <Text style={styles.factLabel}>{k}</Text>
            <Text style={styles.factValue} selectable>
              {v}
            </Text>
          </View>
        ) : null
      )}
      {expert.same_registration && (
        <Text style={styles.error}>
          Another account has given the same registration number. Check carefully who is real.
        </Text>
      )}
      {expert.status === "needs_info" && expert.note && (
        <Text style={styles.small}>You asked: {expert.note}</Text>
      )}
      {expired && <Text style={styles.error}>Their badge is paused until you check them again.</Text>}

      {canApprove && (
        <>
          <Pressable
            onPress={() => void Linking.openURL(REGISTER_URL)}
            accessibilityRole="link"
            hitSlop={8}
          >
            <Text style={styles.link}>Open the Indian Medical Register</Text>
          </Pressable>
          {CHECKS.map((text, i) => (
            <Pressable
              key={text}
              style={styles.check}
              onPress={() => setTicked((t) => t.map((v, j) => (j === i ? !v : v)))}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ticked[i] }}
              aria-checked={ticked[i]}
            >
              <View style={[styles.box, ticked[i] && styles.boxOn]}>
                {ticked[i] && <Text style={styles.tick}>✓</Text>}
              </View>
              <Text style={styles.checkText}>{text}</Text>
            </Pressable>
          ))}
          <PrimaryButton
            title={expert.status === "approved" ? "Renew for a year" : "Approve"}
            tone="accent"
            onPress={() => void decide("approve")}
            disabled={!ticked.every(Boolean) || asking !== null}
            loading={busy && asking === null}
          />
        </>
      )}

      {asking ? (
        <View>
          <TextField label={confirm[asking].label} value={note} onChangeText={setNote} multiline maxLength={500} />
          <PrimaryButton
            title={confirm[asking].button}
            onPress={() => void decide(asking)}
            disabled={confirm[asking].needsNote && !note.trim()}
            loading={busy}
          />
          <View style={styles.cancel}>
            <GhostButton title="Cancel" onPress={() => setAsking(null)} />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          {expert.status === "pending" && (
            <GhostButton title="Ask for more" onPress={() => setAsking("needs_info")} />
          )}
          {expert.status === "approved" ? (
            <GhostButton title="Remove as expert" onPress={() => setAsking("withdraw")} />
          ) : (
            <GhostButton title="Decline" onPress={() => setAsking("decline")} />
          )}
        </View>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  inner: {
    width: "100%",
    maxWidth: 640,
    alignSelf: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  name: { fontFamily: fonts.bodyBold, fontSize: typeScale.h3, color: colors.charcoal },
  strong: { fontFamily: fonts.bodySemiBold, fontSize: typeScale.body, color: colors.charcoal },
  small: { fontFamily: fonts.body, fontSize: typeScale.bodySmall, lineHeight: 20, color: colors.textMuted },
  fact: { flexDirection: "row", gap: spacing.sm },
  factLabel: { width: 120, fontFamily: fonts.body, fontSize: typeScale.bodySmall, color: colors.textMuted },
  factValue: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: typeScale.bodySmall, color: colors.charcoal },
  link: {
    fontFamily: fonts.bodyMedium,
    fontSize: typeScale.bodySmall,
    color: colors.sageDark,
    textDecorationLine: "underline",
  },
  check: { flexDirection: "row", gap: spacing.sm, alignItems: "center", minHeight: 44 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.warmTaupe,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.sageDark, borderColor: colors.sageDark },
  tick: { color: colors.white, fontFamily: fonts.bodyBold, fontSize: 14 },
  checkText: { flex: 1, fontFamily: fonts.body, fontSize: typeScale.bodySmall, color: colors.charcoal },
  actions: { flexDirection: "row", justifyContent: "space-around", paddingTop: spacing.xs },
  cancel: { alignItems: "center", paddingTop: spacing.sm },
  linkBox: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  rowText: { flex: 1 },
  error: { fontFamily: fonts.bodyMedium, fontSize: typeScale.bodySmall, color: colors.error },
});
