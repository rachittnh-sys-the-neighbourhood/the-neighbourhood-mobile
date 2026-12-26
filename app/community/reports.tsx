import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Body, GhostButton, PrimaryButton, Subtitle, Title } from "../../components/ui";
import { decideReported, listReported, type ReportDecision, type ReportedPost } from "../../lib/db/reports";
import { replyAuthorLabel } from "../../lib/expertRules";
import { reasonLabels, reportErrorMessage, separateTitle } from "../../lib/reportRules";
import { colors, fonts, radius, spacing, typeScale } from "../../lib/theme";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const DECIDED: Record<ReportDecision, string> = { hide: "Hidden", keep: "Kept", restore: "Put back" };

/** Admin only. As with Experts, the database is what refuses everyone else. */
export default function ReportedPosts() {
  const router = useRouter();
  const [posts, setPosts] = useState<ReportedPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setPosts(await listReported());
    } catch (err) {
      setError(reportErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = posts?.filter((p) => p.is_open) ?? [];
  const decided = posts?.filter((p) => !p.is_open) ?? [];

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.inner}>
        <GhostButton
          title="‹ Community"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/community"))}
        />
        <Title>Reported posts</Title>
        {error && <Text style={styles.error}>{error}</Text>}

        {!posts ? (
          error ? (
            <PrimaryButton title="Try again" onPress={() => void load()} />
          ) : (
            <ActivityIndicator color={colors.warmTaupe} />
          )
        ) : (
          <>
            <Subtitle>To review ({open.length})</Subtitle>
            {open.length === 0 && <Body muted>Nothing is waiting.</Body>}
            {open.map((p) => (
              <PostCard key={(p.reply_id ?? p.discussion_id) + p.last_reported_at} post={p} onDone={load} />
            ))}
            {decided.length > 0 && (
              <>
                <Subtitle>Already decided</Subtitle>
                {decided.map((p) => (
                  <PostCard key={(p.reply_id ?? p.discussion_id) + p.decided_at} post={p} onDone={load} />
                ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PostCard({ post, onDone }: { post: ReportedPost; onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState<ReportDecision | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (action: ReportDecision) => {
    setBusy(action);
    setError(null);
    try {
      await decideReported(post, action);
      await onDone();
    } catch (err) {
      setError(reportErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const isReply = post.reply_id !== null;
  const noun = isReply ? "reply" : "question";
  const people = `${post.reporters} ${post.reporters === 1 ? "person" : "people"}`;

  return (
    <View style={[styles.card, post.is_open && post.urgent && styles.cardUrgent]}>
      {post.is_open ? (
        <View>
          {post.urgent && <Text style={styles.urgent}>Urgent</Text>}
          <Text style={styles.strong}>{reasonLabels(post.reasons)}</Text>
          <Text style={styles.small}>
            Reported by {people}
            {post.last_reported_at ? `, last on ${day(post.last_reported_at)}` : ""}
          </Text>
        </View>
      ) : (
        <Text style={styles.strong}>
          {post.last_action ? DECIDED[post.last_action] : "Decided"}
          {post.decided_at ? ` on ${day(post.decided_at)}` : ""}
        </Text>
      )}

      <View style={styles.quote}>
        <Text style={styles.small}>{isReply ? `Reply to: ${post.question}` : "Question"}</Text>
        {!isReply && separateTitle(post.question, post.body) && (
          <Text style={styles.strong} selectable>
            {post.question}
          </Text>
        )}
        <Text style={styles.body} selectable>
          {post.body}
        </Text>
        <Text style={styles.small}>
          {post.expert_name ? `${post.expert_name}, approved expert` : replyAuthorLabel(post.child_age_months)}
          {` · ${day(post.posted_at)}`}
        </Text>
      </View>

      {post.author_hidden_before > 0 && (
        <Text style={styles.error}>
          {post.author_hidden_before === 1
            ? "Another post by this person is hidden."
            : `${post.author_hidden_before} other posts by this person are hidden.`}
        </Text>
      )}
      {isReply && post.question_hidden && (
        <Text style={styles.small}>The question it belongs to is hidden, so nobody can see this reply.</Text>
      )}
      {post.is_open && post.is_hidden && <Text style={styles.small}>This {noun} is hidden at the moment.</Text>}

      {post.is_open ? (
        <>
          <PrimaryButton
            title={isReply ? "Hide this reply" : "Hide this question and its replies"}
            onPress={() => void decide("hide")}
            loading={busy === "hide"}
            disabled={busy !== null}
          />
          <View style={styles.actions}>
            <GhostButton
              title={post.is_hidden ? "Put it back" : "Keep it"}
              onPress={() => void (busy ? undefined : decide(post.is_hidden ? "restore" : "keep"))}
            />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <GhostButton
            title={post.is_hidden ? `Put this ${noun} back` : `Hide this ${noun}`}
            onPress={() => void (busy ? undefined : decide(post.is_hidden ? "restore" : "hide"))}
          />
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
  cardUrgent: { borderColor: colors.error },
  urgent: { fontFamily: fonts.bodyBold, fontSize: typeScale.bodySmall, color: colors.error },
  strong: { fontFamily: fonts.bodySemiBold, fontSize: typeScale.body, color: colors.charcoal },
  small: { fontFamily: fonts.body, fontSize: typeScale.bodySmall, lineHeight: 20, color: colors.textMuted },
  body: {
    fontFamily: fonts.body,
    fontSize: typeScale.body,
    lineHeight: typeScale.body * 1.5,
    color: colors.charcoal,
  },
  quote: { backgroundColor: colors.cream, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  actions: { alignItems: "center", paddingTop: spacing.xs },
  error: { fontFamily: fonts.bodyMedium, fontSize: typeScale.bodySmall, color: colors.error },
});
