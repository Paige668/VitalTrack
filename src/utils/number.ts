// src/utils/number.ts

/**
 * Parses a decimal typed into a numeric keyboard.
 * Accepts both "75.5" and "75,5" (locales such as sv-SE use a comma),
 * and returns NaN for empty or partially numeric input like "75kg",
 * which parseFloat would silently accept.
 */
export function parseDecimalInput(input: string): number {
  const normalized = input.trim().replace(",", ".");
  if (normalized === "") return NaN;
  return Number(normalized);
}
