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

export type WeightTrend = "increasing" | "decreasing" | "stable";

// A change of more than this (kg) across the window counts as a trend.
const TREND_THRESHOLD_KG = 0.5;

export interface WeightSummary {
  currentWeight: number;
  weightTrend: WeightTrend;
  avgWeight7d: number;
}

/**
 * Compares the newest and oldest weight in the window.
 * @param weights newest first
 */
export function calcTrend(weights: number[]): WeightTrend {
  if (weights.length < 2) return "stable";
  // Round away floating point noise: 64.4 - 63.9 is 0.5000000000000071
  const delta = Math.round((weights[0] - weights[weights.length - 1]) * 100) / 100;
  if (delta > TREND_THRESHOLD_KG) return "increasing";
  if (delta < -TREND_THRESHOLD_KG) return "decreasing";
  return "stable";
}

export function averageWeight(weights: number[]): number {
  const sum = weights.reduce((total, w) => total + w, 0);
  return Math.round((sum / weights.length) * 100) / 100;
}

/**
 * Builds the dashboard aggregates from the most recent logs.
 * Returns null when there are no logs left.
 * @param weights newest first
 */
export function summarizeWeights(weights: number[]): WeightSummary | null {
  if (weights.length === 0) return null;
  return {
    currentWeight: weights[0],
    weightTrend: calcTrend(weights),
    avgWeight7d: averageWeight(weights),
  };
}
