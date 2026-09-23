// src/utils/reminders.test.ts
import { describe, expect, it } from "vitest";
import { getReminderTimes } from "./reminders";

const at = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute);

describe("getReminderTimes", () => {
  it("starts today when the reminder time is still ahead", () => {
    const times = getReminderTimes(at(9, 23, 7), 8, 30, false, 7);
    expect(times).toHaveLength(7);
    expect(times[0]).toEqual(at(9, 23, 8, 30));
    expect(times[6]).toEqual(at(9, 29, 8, 30));
  });

  it("starts tomorrow when today's time has passed", () => {
    const times = getReminderTimes(at(9, 23, 20), 8, 0, false, 7);
    expect(times).toHaveLength(6);
    expect(times[0]).toEqual(at(9, 24, 8));
  });

  it("leaves out today once the user has logged", () => {
    const times = getReminderTimes(at(9, 23, 7), 8, 0, true, 7);
    expect(times).toHaveLength(6);
    expect(times[0]).toEqual(at(9, 24, 8));
  });

  it("rolls over the end of the month and year", () => {
    const times = getReminderTimes(at(12, 30, 9), 20, 0, false, 4);
    expect(times).toEqual([at(12, 30, 20), at(12, 31, 20), new Date(2027, 0, 1, 20), new Date(2027, 0, 2, 20)]);
  });
});
