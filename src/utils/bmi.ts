// src/utils/bmi.ts

export type BMICategory = "underweight" | "normal" | "overweight" | "obese";

/**
 * BMI rounded to one decimal place, the precision it is usually reported with.
 * Computed on the client from the latest weight and the stored height, so a
 * height change is reflected immediately without another server round trip.
 */
export function calculateBMI(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

// WHO adult cut-offs
export function getBMICategory(bmi: number): BMICategory {
  if (bmi < 18.5) return "underweight";
  if (bmi < 25) return "normal";
  if (bmi < 30) return "overweight";
  return "obese";
}
