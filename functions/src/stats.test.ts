// functions/src/stats.test.ts
import { describe, expect, it } from "vitest";
import { averageWeight, calcTrend, calculateBMI, getBMICategory, summarizeWeights } from "./stats";

describe("calcTrend", () => {
  it("is stable with fewer than two weights", () => {
    expect(calcTrend([])).toBe("stable");
    expect(calcTrend([70])).toBe("stable");
  });

  it("treats a change of exactly 0.5 kg as stable", () => {
    expect(calcTrend([70.5, 70])).toBe("stable");
    expect(calcTrend([70, 70.5])).toBe("stable");
  });

  it("is not tipped over the threshold by floating point error", () => {
    // 64.4 - 63.9 === 0.5000000000000071 in IEEE 754
    expect(calcTrend([64.4, 63.9])).toBe("stable");
    expect(calcTrend([63.9, 64.4])).toBe("stable");
  });

  it("detects a change larger than 0.5 kg", () => {
    expect(calcTrend([70.6, 70])).toBe("increasing");
    expect(calcTrend([70, 70.6])).toBe("decreasing");
  });

  it("compares only the newest and the oldest weight", () => {
    expect(calcTrend([70, 75, 65, 70.2])).toBe("stable");
  });
});

describe("averageWeight", () => {
  it("returns the mean rounded to two decimals", () => {
    expect(averageWeight([70, 71, 72])).toBe(71);
    expect(averageWeight([70.1, 70.2, 70.2])).toBe(70.17);
  });
});

describe("summarizeWeights", () => {
  it("returns null when there are no logs", () => {
    expect(summarizeWeights([])).toBeNull();
  });

  it("uses the newest weight as the current weight", () => {
    expect(summarizeWeights([72, 71, 70])).toEqual({
      currentWeight: 72,
      weightTrend: "increasing",
      avgWeight7d: 71,
    });
  });

  it("handles a single log", () => {
    expect(summarizeWeights([68.4])).toEqual({
      currentWeight: 68.4,
      weightTrend: "stable",
      avgWeight7d: 68.4,
    });
  });
});

describe("calculateBMI", () => {
  it("uses height in centimetres and rounds to one decimal", () => {
    expect(calculateBMI(60, 160)).toBe(23.4);
    expect(calculateBMI(80, 180)).toBe(24.7);
  });
});

describe("getBMICategory", () => {
  it.each([
    [18.4, "underweight"],
    [18.5, "normal"],
    [24.9, "normal"],
    [25, "overweight"],
    [29.9, "overweight"],
    [30, "obese"],
  ])("classifies %s as %s", (bmi, category) => {
    expect(getBMICategory(bmi)).toBe(category);
  });
});
