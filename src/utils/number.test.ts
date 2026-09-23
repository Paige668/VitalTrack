// src/utils/number.test.ts
import { describe, expect, it } from "vitest";
import { parseDecimalInput } from "./number";

describe("parseDecimalInput", () => {
  it("accepts a dot or a comma as decimal separator", () => {
    expect(parseDecimalInput("75.5")).toBe(75.5);
    expect(parseDecimalInput("75,5")).toBe(75.5);
    expect(parseDecimalInput(" 172 ")).toBe(172);
  });

  it.each(["", "   ", "abc", "75kg", "7,5,5"])("returns NaN for %j", (input) => {
    expect(parseDecimalInput(input)).toBeNaN();
  });
});
