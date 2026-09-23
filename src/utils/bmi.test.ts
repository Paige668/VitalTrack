// src/utils/bmi.test.ts
import { describe, expect, it } from "vitest";
import { calculateBMI, getBMICategory } from "./bmi";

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
