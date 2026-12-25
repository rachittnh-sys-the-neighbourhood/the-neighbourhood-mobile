import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { planVisitReminders, visitReminderText } from "./vaccineReminders";

/**
 * Local notifications only: vaccination reminders, one per clinic visit.
 * No push pipeline. Web has no local scheduling, so everything is a no-op
 * there.
 */
const SUPPORTED = Platform.OS !== "web";
const CHANNEL_ID = "vaccinations";

if (SUPPORTED) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensurePermission(): Promise<boolean> {
  // Android 13+ only shows the permission prompt once a channel exists.
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Vaccination reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// Rescheduling is cancel-then-add, so two quick taps on the Vaccinations
// screen must not interleave.
let queue: Promise<void> = Promise.resolve();

/** Replaces every pending vaccination reminder for this child. */
export function scheduleVaccinationReminders(
  childId: string,
  childName: string,
  dateOfBirth: string,
  schedule: { id: string; vaccine_name: string; age_days: number }[],
  recordedIds: Set<string>
): Promise<void> {
  if (!SUPPORTED) return Promise.resolve();
  const run = async () => {
    // The prefix also matches the older one-per-dose ids.
    const prefix = `vaccine-${childId}-`;
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of pending) {
      if (n.identifier.startsWith(prefix)) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
    const visits = planVisitReminders(schedule, recordedIds, dateOfBirth);
    if (visits.length === 0 || !(await ensurePermission())) return;
    for (const visit of visits) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${prefix}visit-${visit.ageDays}`,
        content: visitReminderText(childName, visit.vaccines),
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: visit.date,
          ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
        },
      });
    }
  };
  queue = queue.catch(() => {}).then(run);
  return queue;
}

/** Reminders name the child, so they must not outlive the session. */
export async function cancelAllReminders(): Promise<void> {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
