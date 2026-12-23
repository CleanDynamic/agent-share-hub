/* CN-12: what rebuilds put in place of a step's variables. "1 variable" says a step has a gap to fill; this says what people filled
   it with. Pure.

   A value is read only where the words round the variable are still there: the line the variable is on, in the rebuild's text, with
   everything but the variables unchanged. A line someone rewrote says nothing certain, so it says nothing. */

import type { StepRebuild } from "./stepRebuilds";
import { VARIABLE } from "./tileExtras";

export const FILLED_COPY = { filled: (values: readonly string[]) => `Filled in by rebuilds: ${values.join(", ")}` } as const;

/** The most values said, and the longest one. */
const SHOWN = 3;
const LONGEST = 24;

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What `filled` has where `line` has variables, or none when the rest of the line changed. */
function valuesIn(line: string, filled: readonly string[]): string[] {
  const parts = line.trim().split(VARIABLE);
  // split keeps the captured names at the odd places; a line that is only variables has no words to be found by.
  if (parts.length < 2 || !parts.some((part, at) => at % 2 === 0 && part.trim())) return [];
  const shape = new RegExp(`^${parts.map((part, at) => (at % 2 === 0 ? escape(part) : "(.+?)")).join("")}$`);
  for (const one of filled) {
    const hit = shape.exec(one.trim());
    if (hit) return hit.slice(1).map((value) => value.trim());
  }
  return [];
}

/** The values rebuilds gave the variables of `text`, each once, oldest rebuild first. */
export function filledIn(text: string, rebuilds: readonly Pick<StepRebuild, "snapshot">[]): string[] {
  const lines = text.split(/\r?\n/).filter((line) => line.search(VARIABLE) >= 0);
  if (lines.length === 0) return [];
  const out: string[] = [];
  for (const rebuild of rebuilds) {
    const theirs = (rebuild.snapshot.payload.text ?? "").split(/\r?\n/);
    for (const line of lines)
      for (const value of valuesIn(line, theirs)) if (value.length <= LONGEST && !/[{}]/.test(value) && !out.includes(value)) out.push(value);
  }
  return out.slice(0, SHOWN);
}
