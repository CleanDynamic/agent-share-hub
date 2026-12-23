/* CL-04: reading `builds.classification`, version 1 or 2, as version 2. PURE.

   Anything that is not a classification reads as an empty one, and what is malformed is dropped. A version 1 record is
   upgraded here, in memory, and written as version 2 only when the builder saves (`writeClassification` is the only
   writer). The upgrade keeps every value version 1 held; it adds:
   - the version 2 answers, empty;
   - a Setting, Data or Age value moved to its new list, only where `migration.csv` gives it one successor there. Otherwise
     it is left as it is, for the builder's window to ask again (CL-07);
   - a `scope` on every derived list (Decision 8), the one `deriveClassification` writes for it;
   - `relation: "used"` on every derived tool: version 1 read tools only from steps. */

import { ACTION_GROUPS, APPROVALS, type ActionFact } from "./actionFacts";
import { successorsOf } from "./oldIds";
import { ANSWER_STATES, type AnswerState } from "./states";
import { isList, type Facet, type List } from "./taxonomy";
import {
  CLASSIFICATION_VERSION,
  COST_STAGES,
  COST_UNITS,
  DECLARED_LISTS,
  DECLARED_MAX,
  SCOPES,
  TOOL_RELATIONS,
  type AnswerKey,
  type BasedOnEntry,
  type Classification,
  type CostEstimate,
  type Declared,
  type DeclaredListKey,
  type DeploymentEntry,
  type DerivedFacet,
  type DerivedMap,
  type Entry,
  type ReuseTermsEntry,
  type Scope,
  type ToolEntry,
  type ToolRelation,
} from "./types";

/** What each worked-out list describes (Decision 8). A list not named here describes the result. */
export const SCOPE_OF: Readonly<Partial<Record<List, Scope>>> = {
  built: "result",
  modality: "result",
  autonomy: "result",
  role: "made_with",
  technique: "made_with",
  method: "made_with",
  stack: "made_with",
  oversight: "made_with",
  "ai-making": "made_with",
  "where-it-ran": "made_with",
  // CL-10: the models, training and machines behind it.
  lifecycle: "made_with",
  compute: "made_with",
  "model-access": "made_with",
  backbone: "made_with",
  "generative-process": "made_with",
  "sequence-structure": "made_with",
  "parameter-organisation": "made_with",
  skill: "to_rebuild",
  cost: "to_rebuild",
  "code-changes": "to_rebuild",
  setup: "to_rebuild",
  payment: "to_rebuild",
  "rebuild-time": "to_rebuild",
};

export const scopeOf = (list: List): Scope => SCOPE_OF[list] ?? "result";

/** The two tools a builder may pin to the card line (Decision 13). */
export const PINNED_MAX = 2;

const DECLARED_KEYS = Object.keys(DECLARED_LISTS) as DeclaredListKey[];

export function emptyDeclared(): Declared {
  const lists = Object.fromEntries(DECLARED_KEYS.map((key) => [key, []])) as unknown as Pick<Declared, DeclaredListKey>;
  return { field: [], task: [], stack: [], setting: [], data: [], age: null, ...lists, organisation_size: null, cost_estimates: [], language: [], states: {} };
}

export function emptyClassification(): Classification {
  return { version: CLASSIFICATION_VERSION, declared: emptyDeclared(), derived: {}, disputes: {}, questions_dismissed: [] };
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const oneOf = <T extends string>(values: readonly T[], raw: unknown): T | undefined => (values as readonly unknown[]).includes(raw) ? (raw as T) : undefined;

/** One entry: a list id or the maker's words, and `primary`. */
function entryOf(raw: unknown): Entry | null {
  if (!isRecord(raw)) return null;
  const primary = raw.primary === true ? ({ primary: true } as const) : null;
  if (typeof raw.id === "string" && raw.id) return { id: raw.id, ...primary };
  if (typeof raw.custom === "string" && raw.custom.trim()) return { custom: raw.custom.trim(), ...primary };
  return null;
}

/** Entries, each with the extra fields `extra` reads from its raw object. */
function entriesOf<E extends Entry>(value: unknown, extra: (raw: Record<string, unknown>) => Partial<E> = () => ({}), max?: number): E[] {
  if (!Array.isArray(value)) return [];
  const out: E[] = [];
  for (const raw of value) {
    const entry = entryOf(raw);
    if (!entry) continue;
    const more = Object.fromEntries(Object.entries(extra(raw as Record<string, unknown>)).filter(([, one]) => one !== undefined));
    out.push({ ...entry, ...more } as E);
  }
  return max === undefined ? out : out.slice(0, max);
}

function toolsOf(value: unknown): ToolEntry[] {
  let pinned = 0;
  return entriesOf<ToolEntry>(value, (raw) => {
    const pin = raw.pinned === true && pinned < PINNED_MAX;
    if (pin) pinned += 1;
    return { role: text(raw.role), relation: oneOf(TOOL_RELATIONS, raw.relation), ...(pin ? { pinned: true as const } : null) };
  });
}

function amountOf(raw: unknown): CostEstimate["amount"] | null {
  const one = finite(raw);
  if (one !== null && one >= 0) return one;
  if (!isRecord(raw)) return null;
  const min = finite(raw.min);
  const max = finite(raw.max);
  if (min === null || max === null || min < 0 || max < min) return null;
  return { min, max };
}

/** A cost estimate, or null when what it is for, its amount, its currency or its unit is missing. */
export function costEstimateOf(raw: unknown): CostEstimate | null {
  if (!isRecord(raw)) return null;
  const stage = oneOf(COST_STAGES, raw.stage);
  const unit = oneOf(COST_UNITS, raw.unit);
  const amount = amountOf(raw.amount);
  const currency = typeof raw.currency === "string" && /^[A-Za-z]{3}$/.test(raw.currency.trim()) ? raw.currency.trim().toUpperCase() : null;
  if (!stage || !unit || amount === null || !currency) return null;
  const quantity = finite(raw.quantity);
  return {
    stage,
    amount,
    currency,
    unit,
    quantity: quantity !== null && quantity > 0 ? quantity : null,
    workload: text(raw.workload) ?? "",
    required: raw.required === true,
    checked: text(raw.checked) ?? "",
    source: text(raw.source) ?? "",
    excludes: text(raw.excludes) ?? "",
  };
}

/** A BCP 47 tag, loosely: a 2 to 3 letter language and up to four subtags ("en", "en-GB", "zh-Hant-TW"). */
const BCP47 = /^[a-z]{2,3}(-[a-z0-9]{2,8}){0,4}$/i;

function statesOf(raw: unknown): Declared["states"] {
  if (!isRecord(raw)) return {};
  const out: Declared["states"] = {};
  for (const [key, value] of Object.entries(raw)) {
    const state = oneOf<AnswerState>(ANSWER_STATES, value);
    if (state) out[key as AnswerKey] = state;
  }
  return out;
}

const READ_EXTRA: Partial<Record<DeclaredListKey, (raw: Record<string, unknown>) => Record<string, string | undefined>>> = {
  deployment: (raw) => ({ result: text(raw.result) }) satisfies Partial<DeploymentEntry>,
  reuse_terms: (raw) => ({ of: text(raw.of) }) satisfies Partial<ReuseTermsEntry>,
  based_on: (raw) => ({ target: text(raw.target), changed: text(raw.changed) }) satisfies Partial<BasedOnEntry>,
};

function declaredOf(raw: Record<string, unknown>): Declared {
  const out = emptyDeclared();
  out.field = entriesOf(raw.field);
  out.task = entriesOf(raw.task);
  out.stack = toolsOf(raw.stack);
  out.setting = entriesOf(raw.setting);
  out.data = entriesOf(raw.data);
  out.age = typeof raw.age === "string" && raw.age ? raw.age : null;
  for (const key of DECLARED_KEYS) (out[key] as Entry[]) = entriesOf(raw[key], READ_EXTRA[key], DECLARED_MAX[key]);
  const size = finite(raw.organisation_size);
  out.organisation_size = size !== null && size > 0 ? Math.round(size) : null;
  out.cost_estimates = Array.isArray(raw.cost_estimates) ? raw.cost_estimates.map(costEstimateOf).filter((one): one is CostEstimate => one !== null) : [];
  out.language = [...new Set(strings(raw.language).map((tag) => tag.trim()).filter((tag) => BCP47.test(tag)))];
  out.states = statesOf(raw.states);
  // An answer with values is not also a state.
  for (const key of Object.keys(out.states) as AnswerKey[]) {
    const held = out[key];
    if (Array.isArray(held) ? held.length > 0 : held !== null) delete out.states[key];
  }
  return out;
}

/** The declared key that holds a list's values, for the lists a version 1 value can move to. */
const KEY_OF_LIST: ReadonlyMap<string, DeclaredListKey> = new Map(DECLARED_KEYS.map((key) => [DECLARED_LISTS[key], key]));

/** Version 1's Setting, Data and Age: a value with one successor in a declared list moves there; the rest stay as they are. */
function upgradeOldAnswers(declared: Declared): void {
  const move = (list: Facet, id: string): boolean => {
    const successors = successorsOf(list, id);
    if (successors.length !== 1) return false;
    const key = KEY_OF_LIST.get(successors[0].list);
    if (!key) return false;
    const into = declared[key] as Entry[];
    if (!into.some((entry) => "id" in entry && entry.id === successors[0].id)) into.push({ id: successors[0].id });
    return true;
  };
  declared.setting = declared.setting.filter((entry) => !("id" in entry) || !move("setting", entry.id));
  declared.data = declared.data.filter((entry) => !("id" in entry) || !move("data", entry.id));
  if (declared.age && move("age", declared.age)) declared.age = null;
}

function derivedOf(list: List, raw: Record<string, unknown>, upgrade: boolean): DerivedFacet {
  const values = strings(raw.values);
  const out: DerivedFacet = { values, from: strings(raw.from), scope: oneOf(SCOPES, raw.scope) ?? scopeOf(list) };
  if (list === "stack") {
    const relations: Record<string, ToolRelation> = {};
    const stored = isRecord(raw.relations) ? raw.relations : {};
    for (const id of values) {
      const relation = oneOf(TOOL_RELATIONS, stored[id]) ?? (upgrade ? "used" : undefined);
      if (relation) relations[id] = relation;
    }
    out.relations = relations;
    if (strings(raw.models).length > 0) out.models = strings(raw.models);
  }
  const state = oneOf<AnswerState>(ANSWER_STATES, raw.state);
  if (state && values.length === 0) out.state = state;
  if (raw.choose_again === true) out.choose_again = true;
  if (list === "built" && raw.marked === true) out.marked = true;
  if (list === "autonomy") {
    if (Array.isArray(raw.actions)) {
      out.actions = raw.actions.flatMap((one): ActionFact[] => {
        const group = isRecord(one) ? oneOf(ACTION_GROUPS, one.group) : undefined;
        const approval = isRecord(one) ? oneOf(APPROVALS, one.approval) : undefined;
        return isRecord(one) && group && approval ? [{ group, approval, from: strings(one.from) }] : [];
      });
      if (raw.sends_nothing === true) out.sends_nothing = true;
    } else if (values.length > 0) {
      // CL-06 Part 3: the old rule's guess, from before actions were read. Never shown again: the builder is asked.
      return { values: [], from: [], scope: out.scope, choose_again: true };
    }
  }
  return out;
}

/**
 * CL-06 Part 3: what the steps say now, over what is stored. An old guess the steps can't work out again stays "choose
 * again" until the builder answers (`disputes`), so it isn't lost the first time the composer writes.
 */
export function keepChooseAgain(stored: Classification, derived: DerivedMap): DerivedMap {
  const held = stored.derived.autonomy;
  if (!held?.choose_again || stored.disputes.autonomy || derived.autonomy?.state || (derived.autonomy?.values.length ?? 0) > 0) return derived;
  return { ...derived, autonomy: { values: [], from: [], ...derived.autonomy, scope: scopeOf("autonomy"), choose_again: true } };
}

/** What the column holds, read as version 2: anything that is not a classification reads as an empty one. */
export function readClassification(raw: unknown): Classification {
  const out = emptyClassification();
  if (!isRecord(raw)) return out;
  const stored = typeof raw.version === "number" ? raw.version : CLASSIFICATION_VERSION;
  const upgrade = stored < CLASSIFICATION_VERSION;
  if (isRecord(raw.declared)) out.declared = declaredOf(raw.declared);
  if (upgrade) upgradeOldAnswers(out.declared);
  if (isRecord(raw.derived)) {
    for (const [list, value] of Object.entries(raw.derived)) {
      if (isRecord(value) && isList(list)) out.derived[list] = derivedOf(list, value, upgrade);
    }
  }
  if (isRecord(raw.disputes)) {
    for (const [list, value] of Object.entries(raw.disputes)) {
      if (isRecord(value) && isList(list)) out.disputes[list] = { values: strings(value.values), reason: typeof value.reason === "string" ? value.reason : "", at: typeof value.at === "string" ? value.at : "" };
    }
  }
  out.questions_dismissed = strings(raw.questions_dismissed);
  return out;
}
