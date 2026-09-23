// src/hooks/useReminderSchedule.ts
import { useEffect } from "react";
import { UserProfile } from "../types";
import { cancelReminders, scheduleReminders } from "../utils/notifications";

/**
 * Keeps the local reminder schedule in line with the saved settings and with
 * whether the user has already logged today. Used by the dashboard, so the
 * schedule is also rolled forward each time the app is opened.
 */
export function useReminderSchedule(
  profile: UserProfile | null,
  loggedToday: boolean,
  ready: boolean
) {
  const enabled = profile?.notificationsEnabled ?? false;
  const hour = profile?.reminderHour ?? 8;
  const minute = profile?.reminderMinute ?? 0;

  useEffect(() => {
    if (!ready) return;
    const update = enabled ? scheduleReminders(hour, minute, loggedToday) : cancelReminders();
    update.catch((error) => console.error("[Notifications] Failed to update reminders:", error));
  }, [ready, enabled, hour, minute, loggedToday]);
}
