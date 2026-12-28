import { MONTH_TURNS_ON } from "../config.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface Day { d: number; m: number; y: number }

/** Day first, always: 03/04/2026 is 3 April. A month written as a word wins over any guess. */
export function readDate(text: string): Day | null {
  const word = /(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/.exec(text);
  if (word) {
    const m = MONTHS.findIndex((name) => name.toLowerCase() === word[2].toLowerCase()) + 1;
    return m > 0 ? { d: Number(word[1]), m, y: Number(word[3]) } : null;
  }
  const digits = /(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})/.exec(text);
  if (!digits) return null;
  const [d, m, y] = digits.slice(1).map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { d, m, y: y < 100 ? 2000 + y : y };
}

const two = (n: number) => String(n).padStart(2, "0");

/** DD/MM/YYYY, as text, so the sheet can't turn it round. */
export const writeDate = (day: Day | null): string => (day ? `${two(day.d)}/${two(day.m)}/${day.y}` : "");

/** "Apr 2026". No date goes on "No date". */
export function tabFor(day: Day | null): string {
  if (!day) return "No date";
  const at = day.d > MONTH_TURNS_ON ? day.m : day.m - 1;
  return `${MONTHS[at % 12]} ${day.y + Math.floor(at / 12)}`;
}
