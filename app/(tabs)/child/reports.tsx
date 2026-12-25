import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { PrimaryButton } from "../../../components/ui";
import { useAuth } from "../../../lib/AuthProvider";
import * as activityLog from "../../../lib/db/activityLog";
import * as growth from "../../../lib/db/growth";
import { DOMAIN_LABEL, DOMAINS, type ActivityLogEntry } from "../../../lib/db/types";
import { colors, radius, spacing, type } from "../../../lib/theme";
import { useScreenFocus } from "../../../lib/useScreenFocus";

const RECENT_DAYS = 28;
const LIST_LENGTH = 10;
const LOG_LIMIT = 200;

type Discovery = { id: string; description: string; on: string };

/** A DATE ("2026-12-01") is a calendar day; a timestamp is an instant. */
function dayLabel(value: string): string {
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/**
 * Progress — what this family has actually done together, from
 * activity_log and child_milestones. Deliberately no scores, streaks or
 * comparison, and it says so plainly when there's nothing yet.
 */
export default function Progress() {
  const router = useRouter();
  const isFocused = useScreenFocus();
  const { child } = useAuth();
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);
  const [discoveries, setDiscoveries] = useState<Discovery[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  const childId = child?.id;
  const load = useCallback(async () => {
    if (!childId) return;
    try {
      const [log, achieved, library] = await Promise.all([
        activityLog.getRecentLog(childId, LOG_LIMIT),
        growth.getAchievedMilestones(childId),
        growth.getAllMilestones(),
      ]);
      const byId = new Map(library.map((m) => [m.id, m.description]));
      setActivities(log);
      setDiscoveries(
        achieved.flatMap((m) => {
          const description = byId.get(m.milestone_id);
          return description ? [{ id: m.id, description, on: m.achieved_at }] : [];
        })
      );
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, [childId]);

  useEffect(() => {
    setStatus("loading");
  }, [childId]);

  useEffect(() => {
    if (isFocused) void load();
  }, [isFocused, load]);

  const name = child?.name ?? "your child";

  if (status === "loading") {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.warmTaupe} />
      </View>
    );
  }

  if (status === "error") {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>We couldn&rsquo;t load this just now.</Text>
        <Text style={styles.body}>Anything you&rsquo;ve recorded is safe.</Text>
        <PrimaryButton title="Try again" onPress={() => void load()} />
      </View>
    );
  }

  const since = Date.now() - RECENT_DAYS * 86_400_000;
  const recent = activities.filter(
    (entry) => entry.completed_at && new Date(entry.completed_at).getTime() >= since
  );
  const areas = DOMAINS.map((domain) => ({
    domain,
    count: recent.filter((entry) => entry.domain === domain).length,
  })).filter((area) => area.count > 0);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>PROGRESS</Text>
      <Text style={styles.title}>What you and {name} have done together.</Text>

      {activities.length === 0 && discoveries.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.body}>
            Nothing here yet, and that&rsquo;s fine. When you finish an activity or mark something{" "}
            {name} has started doing, it will be kept here.
          </Text>
          <PrimaryButton title="See today's activities" onPress={() => router.push("/home")} />
        </View>
      ) : (
        <>
          <Text style={styles.section}>LAST FOUR WEEKS</Text>
          <View style={styles.card}>
            {recent.length === 0 ? (
              <Text style={styles.body}>A quieter stretch. Pick up again whenever it suits.</Text>
            ) : (
              <>
                <Text style={styles.lead}>
                  {recent.length} {recent.length === 1 ? "activity" : "activities"} together
                </Text>
                {areas.map((area) => (
                  <View key={area.domain} style={styles.row}>
                    <Text style={styles.rowText}>{DOMAIN_LABEL[area.domain]}</Text>
                    <Text style={styles.rowMeta}>{area.count}</Text>
                  </View>
                ))}
              </>
            )}
          </View>

          {discoveries.length > 0 && (
            <>
              <Text style={styles.section}>DISCOVERIES YOU&rsquo;VE NOTICED</Text>
              <View style={styles.card}>
                {discoveries.slice(0, LIST_LENGTH).map((item) => (
                  <View key={item.id} style={styles.row}>
                    <Text style={styles.rowText}>{item.description}</Text>
                    <Text style={styles.rowMeta}>{dayLabel(item.on)}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {activities.length > 0 && (
            <>
              <Text style={styles.section}>RECENT ACTIVITIES</Text>
              <View style={styles.card}>
                {activities.slice(0, LIST_LENGTH).map((entry) => (
                  <View key={entry.id} style={styles.row}>
                    <Text style={styles.rowText}>{entry.title}</Text>
                    <Text style={styles.rowMeta}>{dayLabel(entry.completed_at ?? "")}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  centered: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.cream,
  },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  eyebrow: { ...type.eyebrow, color: colors.warmTaupe, marginBottom: spacing.sm },
  title: { ...type.display, color: colors.charcoal },
  section: {
    ...type.eyebrow,
    color: colors.warmTaupe,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  card: {
    marginTop: spacing.sm,
    padding: spacing.md,
    gap: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
  },
  body: { ...type.lead, color: colors.textMuted },
  lead: { ...type.title, color: colors.charcoal },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  rowText: { ...type.lead, flex: 1, color: colors.charcoal },
  rowMeta: { ...type.body, color: colors.textMuted },
});
