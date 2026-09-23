// src/utils/reminders.ts

/**
 * Local times for the next reminders: one per day at hour:minute, starting
 * today (or tomorrow if skipToday), leaving out times that have already
 * passed. Kept separate from expo-notifications so it can be unit tested.
 */
export function getReminderTimes(
  now: Date,
  hour: number,
  minute: number,
  skipToday: boolean,
  days: number
): Date[] {
  const times: Date[] = [];
  for (let day = skipToday ? 1 : 0; day < days; day++) {
    // The Date constructor rolls day overflow into the next month/year
    const time = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, minute);
    if (time > now) times.push(time);
  }
  return times;
}
