// src/utils/notifications.ts
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { getReminderTimes } from "./reminders";

// How notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// How many days of reminders are scheduled ahead. The window moves forward
// every time the dashboard is opened.
const REMINDER_DAYS_AHEAD = 7;

/**
 * Shows the system permission prompt if the user has not decided yet.
 * Call it only in response to a user action, such as turning reminders on.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const { granted } = await Notifications.requestPermissionsAsync();
  return granted;
}

/**
 * Returns the Expo Push Token without prompting for permission.
 * Returns null if permission has not been granted or the token cannot be
 * obtained (e.g. no EAS project ID, or Expo Go on Android).
 */
export async function getPushTokenIfPermitted(): Promise<string | null> {
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return null;

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenData = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    return tokenData.data;
  } catch (error) {
    console.error("[Notifications] Failed to get push token:", error);
    return null;
  }
}

// Scheduling is async and can be triggered again before the previous run has
// finished (settings and logs arrive in separate snapshots). Chaining the runs
// stops them from interleaving and leaving duplicate or stale reminders.
let scheduleQueue: Promise<void> = Promise.resolve();

function runExclusive(task: () => Promise<void>): Promise<void> {
  scheduleQueue = scheduleQueue.then(task, task);
  return scheduleQueue;
}

/**
 * Schedules a one-off reminder at hour:minute for each of the next few days.
 * A repeating daily trigger cannot skip a single day, so separate reminders
 * are used and today's is left out once the user has logged.
 */
export function scheduleReminders(
  hour: number,
  minute: number,
  skipToday: boolean
): Promise<void> {
  return runExclusive(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();

    const times = getReminderTimes(new Date(), hour, minute, skipToday, REMINDER_DAYS_AHEAD);
    for (const date of times) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "VitalTrack",
          body: "Time to log your weight! Keep your streak going 💪",
          sound: true,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  });
}

/**
 * Cancels all scheduled reminders.
 */
export function cancelReminders(): Promise<void> {
  return runExclusive(() => Notifications.cancelAllScheduledNotificationsAsync());
}
