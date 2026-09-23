// src/utils/notifications.ts
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";

// How notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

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

/**
 * Schedules a daily local reminder at the given hour and minute.
 * Cancels any previously scheduled reminders first.
 */
export async function scheduleDailyReminder(
  hour: number,
  minute: number
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "VitalTrack",
      body: "Time to log your weight! Keep your streak going 💪",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
  console.log(`[Notifications] Daily reminder set for ${hour}:${String(minute).padStart(2, "0")}`);
}

/**
 * Cancels all scheduled local notifications.
 */
export async function cancelDailyReminder(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  console.log("[Notifications] Daily reminder cancelled");
}
