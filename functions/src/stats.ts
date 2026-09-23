// functions/src/stats.ts
// Pure helpers with no Firebase dependency, so they can be unit tested
// without the emulator.

export type BMICategory = "underweight" | "normal" | "overweight" | "obese";

// Same formula as src/utils/bmi.ts in the app. The two packages are built and
// deployed separately, so the few lines are duplicated rather than shared.
export function calculateBMI(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function getBMICategory(bmi: number): BMICategory {
  if (bmi < 18.5) return "underweight";
  if (bmi < 25) return "normal";
  if (bmi < 30) return "overweight";
  return "obese";
}
