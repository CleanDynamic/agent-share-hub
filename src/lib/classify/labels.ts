/* CL-09: the labels a build can show on a Builds card and in the table, and where each came from. PURE.

   A label is one of the series' words over one or two lists. Its answer is the one a reader sees (`readerAnswer`), so an
   old build still reads as it was given, and the card, the table and the window cannot disagree. */

import { readerAnswer, type ReaderAnswer, type ShownValue } from "./answers";
import { CLASSIFICATION_COPY, costDate, costWords } from "./reader";
import { STATES_COPY } from "./states";
import type { List } from "./taxonomy";
import type { Classification } from "./types";

export type LabelId =
  | "field" | "task" | "use-context" | "built" | "ai-making" | "ai-when-used" | "technique" | "inputs-outputs" | "method"
  | "autonomy" | "stack" | "information" | "review" | "content-notices" | "code-changes" | "setup" | "payment";

interface Label {
  id: LabelId;
  name: string;
  lists: readonly List[];
}

/** Every label, in the order a card draws them. */
export const LABELS: readonly Label[] = [
  { id: "field", name: "Subject", lists: ["field"] },
  { id: "task", name: "Task", lists: ["task"] },
  { id: "use-context", name: "Use context", lists: ["use-context"] },
  { id: "built", name: "Result", lists: ["built"] },
  { id: "ai-making", name: "AI to make it", lists: ["ai-making"] },
  { id: "ai-when-used", name: "AI when used", lists: ["ai-when-used"] },
  { id: "technique", name: "Made with", lists: ["technique"] },
  { id: "inputs-outputs", name: "Inputs and outputs", lists: ["input", "output"] },
  { id: "method", name: "How it was built", lists: ["method"] },
  { id: "autonomy", name: "Actions", lists: ["autonomy"] },
  { id: "stack", name: "Tools", lists: ["stack"] },
  { id: "information", name: "Information", lists: ["information"] },
  { id: "review", name: "Review", lists: ["review"] },
  { id: "content-notices", name: "Content notices", lists: ["content-notices"] },
  { id: "code-changes", name: "Code changes", lists: ["code-changes"] },
  { id: "setup", name: "Setup", lists: ["setup"] },
  { id: "payment", name: "Paid service", lists: ["payment"] },
];

export const LABEL_IDS: readonly LabelId[] = LABELS.map((label) => label.id);
const BY_ID: ReadonlyMap<LabelId, Label> = new Map(LABELS.map((label) => [label.id, label]));
export const labelName = (id: LabelId): string => BY_ID.get(id)?.name ?? id;

/** Where a value came from, in the words under a card's label. */
export const SOURCE_COPY = { said: "You said", marked: "You marked", corrected: CLASSIFICATION_COPY.corrected, workedOut: "Worked out", from: CLASSIFICATION_COPY.from } as const;

/** The small mark, or null when nothing is recorded. */
function sourceOf(c: Classification, id: LabelId, answer: ReaderAnswer): string | null {
  if (answer.source === "corrected") return SOURCE_COPY.corrected;
  if (id === "built" && answer.source === "derived" && c.derived.built?.marked) return SOURCE_COPY.marked;
  if (answer.source === "stated") return SOURCE_COPY.said;
  if (answer.source === "derived") return answer.from.length > 0 ? SOURCE_COPY.from(answer.from.length) : SOURCE_COPY.workedOut;
  return null;
}

export interface LabelRow {
  id: LabelId;
  name: string;
  source: string | null;
  values: ShownValue[];
  /** What it says with no value: its state, or "Not recorded" (Decision 9). */
  state: string;
  /** A line under the value. */
  note: string | null;
}

function noteOf(c: Classification, id: LabelId): string | null {
  if (id === "technique") return CLASSIFICATION_COPY.techniques;
  const cost = id === "payment" ? c.declared.cost_estimates[0] : undefined;
  return cost ? [costWords(cost), costDate(cost)].filter(Boolean).join(" · ") : null;
}

/** One label of one build. */
export function labelRow(c: Classification | null | undefined, id: LabelId): LabelRow {
  const none = { id, name: labelName(id), source: null, values: [], state: STATES_COPY.not_recorded, note: null };
  if (!c) return none;
  const answers = (BY_ID.get(id)?.lists ?? []).map((list) => readerAnswer(c, list));
  const answered = answers.filter((answer) => answer.values.length > 0);
  if (answered.length === 0) {
    const held = answers.find((answer) => answer.state);
    return held?.state ? { ...none, state: STATES_COPY[held.state], source: sourceOf(c, id, held) } : none;
  }
  /* Two lists under one label: the steps behind either. */
  const first = answered[0];
  const together = { ...first, from: [...new Set(answered.flatMap((answer) => answer.from))] };
  return { ...none, source: sourceOf(c, id, together), values: answered.flatMap((answer) => answer.values), note: noteOf(c, id) };
}
