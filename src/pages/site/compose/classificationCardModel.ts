/* CA-16 P5, CL-07: what the Classification window is given, and how its answers become a classification. PURE.

   The window holds the builder's answers and corrections and saves each change at once. The worked-out values, the results and
   the gap questions are not part of them: they are read from the build every time (`derive.ts`, `results.ts`). */

import type { GapQuestion, QuestionAction } from "@/lib/classify/derive";
import { emptyClassification } from "@/lib/classify/facets";
import { answerOf, declaredKeyOf } from "@/lib/classify/answers";
import type { ResultRow } from "@/lib/classify/results";
import type { AnswerState } from "@/lib/classify/states";
import { valueOf, type List } from "@/lib/classify/taxonomy";
import { CLASSIFICATION_VERSION, DECLARED_MAX, isCustomEntry, type AnswerKey, type Classification, type CostEstimate, type Declared, type DeclaredListKey, type DerivedMap, type DisputeMap, type Entry } from "@/lib/classify/types";
import { ancestorsOf, FIELD_MAX, TASK_MAX } from "@/lib/classify/taxonomy";

export interface ClassificationDraft {
  declared: Declared;
  disputes: DisputeMap;
  dismissed: string[];
}

export interface ClassificationSaved {
  /** The classification reached the database. False while the columns are not there yet. */
  written: boolean;
  missing: boolean;
}

/** What the page hands the window. Absent: the window shows no classification (an old test, a dev page). */
export interface ClassificationCardData {
  /** The build's id: what is hidden in the window is kept under it for the visit. */
  buildId?: string;
  /** The two new columns exist. While they do not, the window says so and saves everything else. */
  live: boolean;
  /** What is stored now. */
  stored: Classification;
  /** Read from the build's tiles. */
  derived: DerivedMap;
  /** Every gap question the tiles raise, dismissed or not: the draft says which are dismissed. */
  questions: readonly GapQuestion[];
  /** The title, the summary and the prompt texts, for suggestions. */
  texts: readonly string[];
  /** CL-05's results, in the build's order. */
  results?: readonly ResultRow[];
  /** Who built it: the window's place line. */
  maker?: { id: string | null; name: string | null; handle: string | null; avatar: string | null };
  onSave: (draft: ClassificationDraft) => Promise<ClassificationSaved>;
  /** Whether a result counts; a kind the builder chose; the main result. */
  onResultCounts?: (id: string, counts: boolean) => void;
  onResultKind?: (id: string, kind: string) => void;
  onResultMain?: (id: string) => void;
  onAddResult?: () => void;
  /** Selects the tile a derived value came from. */
  onSelectSource?: (tileId: string) => void;
  /** A gap question's action ("Add code"). */
  onAction?: (action: QuestionAction, question: GapQuestion) => void;
}

export const draftOf = (c: Classification): ClassificationDraft => ({ declared: c.declared, disputes: c.disputes, dismissed: c.questions_dismissed });

/** The classification a draft makes: the answers and corrections from the draft, the latest derived values from the build. */
export function applyDraft(base: Classification | null, derived: DerivedMap, draft: ClassificationDraft): Classification {
  return { ...(base ?? emptyClassification()), version: CLASSIFICATION_VERSION, declared: draft.declared, derived, disputes: draft.disputes, questions_dismissed: draft.dismissed };
}

/* ── the lists ── */

/** A list that holds one answer. The rest hold several. */
const ONE: readonly List[] = ["ai-making", "ai-when-used", "autonomy", "code-changes", "setup", "stage", "deployment", "where-it-ran"];
export const isOne = (list: List): boolean => ONE.includes(list);

export const maxOf = (list: List): number | undefined => (list === "field" ? FIELD_MAX : list === "task" ? TASK_MAX : (DECLARED_MAX[declaredKeyOf(list) as DeclaredListKey] ?? undefined));

/** "None reported" and its kind: chosen alone, never beside another value of the list. */
const isNone = (id: string): boolean => /^(no|not)-/.test(id) && id !== "no-setup-beyond-an-account";

const same = (a: Entry, b: Entry): boolean => (isCustomEntry(a) ? isCustomEntry(b) && a.custom.toLowerCase() === b.custom.toLowerCase() : !isCustomEntry(b) && a.id === b.id);

/** One value pressed: on, off, or in place of the one there. At the limit a new value is not added. */
export function pressed(list: List, chosen: readonly Entry[], entry: Entry): Entry[] {
  if (chosen.some((have) => same(have, entry))) return chosen.filter((have) => !same(have, entry));
  if (isOne(list) || (!isCustomEntry(entry) && isNone(entry.id))) return [entry];
  const kept = chosen.filter((have) => isCustomEntry(have) || !isNone(have.id));
  const max = maxOf(list);
  return max !== undefined && kept.length >= max ? [...chosen] : [...kept, entry];
}

const withoutState = (states: Declared["states"], key: AnswerKey): Declared["states"] => {
  const { [key]: _gone, ...rest } = states;
  void _gone;
  return rest as Declared["states"];
};

/** The old answers a new one replaces (Decision 7): they stay readable until the builder chooses again. */
const replaced = (list: List): Partial<Declared> => (list === "use-context" ? { setting: [] } : list === "information" ? { data: [] } : list === "content-notices" ? { age: null } : {});

/** The builder's answer for a list, with its state gone and the old answer it replaces. A list with nowhere to say it keeps it as a correction. */
export function setAnswer(draft: ClassificationDraft, list: List, entries: readonly Entry[], at = new Date().toISOString()): ClassificationDraft {
  const key = declaredKeyOf(list);
  if (!key) return correct(draft, list, entries.map((entry) => (isCustomEntry(entry) ? `custom:${entry.custom}` : entry.id)), "", at);
  return { ...draft, declared: { ...draft.declared, ...(entries.length > 0 ? replaced(list) : null), [key]: entries, states: withoutState(draft.declared.states, key as AnswerKey) } };
}

/** A state in place of an answer: Unknown, Not applicable, Not shared; null takes it off. */
export function setState(draft: ClassificationDraft, list: List, state: AnswerState | null): ClassificationDraft {
  const key = declaredKeyOf(list);
  if (!key) return draft;
  const states = withoutState(draft.declared.states, key as AnswerKey);
  return { ...draft, declared: { ...draft.declared, ...(state ? { [key]: [], ...replaced(list) } : null), states: state ? { ...states, [key]: state } : states } };
}

/** Decision 10: a correction of what the steps say, with the builder's reason. No values: the correction goes. */
export function correct(draft: ClassificationDraft, list: List, values: readonly string[], reason: string, at = new Date().toISOString()): ClassificationDraft {
  const disputes = { ...draft.disputes };
  if (values.length > 0) disputes[list] = { values: [...values], reason, at };
  else delete disputes[list];
  return { ...draft, disputes };
}

/** One dated estimate: the one shown. Null takes it off. */
export const setCost = (draft: ClassificationDraft, estimate: CostEstimate | null): ClassificationDraft => {
  const disputes = { ...draft.disputes };
  delete disputes.cost;
  return { ...draft, disputes, declared: { ...draft.declared, cost_estimates: estimate ? [estimate, ...draft.declared.cost_estimates.slice(1)] : draft.declared.cost_estimates.slice(1), states: withoutState(draft.declared.states, "cost_estimates") } };
};

/* ── what the window suggests ── */

/** The Subjects that may touch a sensitive use. A suggestion for the builder only; it says nothing about the build. */
const SENSITIVE_FROM: Readonly<Record<string, string>> = {
  medicine: "health-or-care-decisions",
  law: "legal-rights-or-legal-advice",
  finance: "finance-credit-or-insurance-decisions",
  education: "education-admissions-or-assessment",
  "business.hr-and-recruitment": "employment-or-recruitment-decisions",
};

/** The sensitive use the Subject points at, while the builder has not answered. */
export function suggestedSensitiveUse(c: Classification): string | null {
  if (answerOf(c, "sensitive-use").source !== "none") return null;
  for (const entry of c.declared.field) {
    if (isCustomEntry(entry)) continue;
    for (const id of [entry.id, ...ancestorsOf(entry.id, "field")]) {
      const use = SENSITIVE_FROM[id];
      if (use && valueOf("sensitive-use", use)) return use;
    }
  }
  return null;
}
