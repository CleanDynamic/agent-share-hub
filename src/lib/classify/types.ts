/* CA-16 P2, CL-04: the shape of `builds.classification`.

   `declared` is what the maker chose. `derived` is read from the build's tiles, list by list, each list with the tile
   ids it came from and what it describes (`scope`, Decision 8). `disputes` is where the maker corrected a derived list,
   with a reason; any derived list can be corrected (Decision 10). Nothing here is a secret; a custom entry is the maker's
   own words, kept for review and never put in `facets`.

   VERSION 2 (CL-04). Version 1 is upgraded on read, in memory (`readClassification`), and written as version 2 only when
   the builder saves. Version 1's `setting`, `age` and `data` stay readable; they move to a new list only where the
   register's `migration.csv` gives one successor. */

import type { ActionFact } from "./actionFacts";
import type { AnswerState } from "./states";
import type { List } from "./taxonomy";

/** The record's version. Version 1 is CA-16's. */
export const CLASSIFICATION_VERSION = 2;

/** A value from a list, or the maker's own text. Task entries carry `primary: true` on the first. */
export type Entry = { id: string; primary?: true } | { custom: string; primary?: true };

export const isCustomEntry = (entry: Entry): entry is { custom: string; primary?: true } => "custom" in entry;

/** CL-04 (Decision 15): how a tool stands to the build. Only `mentioned` is never counted. */
export const TOOL_RELATIONS = ["mentioned", "used", "required", "optional", "made_here"] as const;
export type ToolRelation = (typeof TOOL_RELATIONS)[number];

/** A tool the builder named: a value in Tools and stack (or their own words), what it did and how it stands to the build. */
export type ToolEntry = Entry & {
  /** A `tool-role` id: what the tool did in this build ("Supabase · Authentication"). */
  role?: string;
  relation?: ToolRelation;
  /** One of the two tools on the card line (Decision 13). At most two are pinned. */
  pinned?: true;
};

/** A deployment answer, for one deployable result (CL-05 says which). */
export type DeploymentEntry = Entry & { result?: string };

/** A reuse-terms answer, for one file or result. */
export type ReuseTermsEntry = Entry & { of?: string };

/** What the build is based on (Decision 3): the kind, the target (a link or a name) and what the builder changed. No result status. */
export type BasedOnEntry = Entry & { target?: string; changed?: string };

/** CL-04 Part 3 (Decision 16): what a cost estimate is for. */
export const COST_STAGES = ["rebuild", "run", "use"] as const;
export type CostStage = (typeof COST_STAGES)[number];

export const COST_UNITS = ["per_month", "per_run", "per_1m_tokens", "one_off"] as const;
export type CostUnit = (typeof COST_UNITS)[number];

/** A dated cost estimate. The GBP bands are worked out from it for display (`cost.ts`) and never stored. */
export interface CostEstimate {
  stage: CostStage;
  /** A number, or a range. */
  amount: number | { min: number; max: number };
  /** ISO 4217, upper case ("GBP", "USD"). */
  currency: string;
  unit: CostUnit;
  /** How many units. */
  quantity: number | null;
  /** The builder's words: the workload the estimate assumes. */
  workload: string;
  required: boolean;
  /** ISO date. */
  checked: string;
  /** A link, or "builder". */
  source: string;
  /** The builder's words: what it leaves out. */
  excludes: string;
}

/** CL-04: the declared answers that hold values from one list, by their key in `declared`, and the list they come from. */
export const DECLARED_LISTS = {
  use_context: "use-context",
  audience: "audience",
  research_context: "research-context",
  organisation_type: "organisation-type",
  app_pattern: "app-pattern",
  stage: "stage",
  deployment: "deployment",
  reuse_terms: "reuse-terms",
  content_notices: "content-notices",
  sensitive_use: "sensitive-use",
  information: "information",
  information_sources: "information-sources",
  code_changes: "code-changes",
  setup: "setup",
  payment: "payment",
  ai_making: "ai-making",
  ai_when_used: "ai-when-used",
  where_it_ran: "where-it-ran",
  based_on: "based-on",
  rebuild_time: "rebuild-time",
  accessibility: "accessibility",
  review: "review",
} as const satisfies Record<string, List>;
export type DeclaredListKey = keyof typeof DECLARED_LISTS;

/** How many values an answer may hold, where it is limited. */
export const DECLARED_MAX: Readonly<Partial<Record<DeclaredListKey, number>>> = { use_context: 2, stage: 1 };

/** Every key of `declared` that is an answer, and so can hold one of the four states instead. */
export type AnswerKey = "field" | "task" | "stack" | DeclaredListKey | "organisation_size" | "cost_estimates" | "language";

export interface Declared {
  /** Shown as Subject. */
  field: Entry[];
  task: Entry[];
  stack: ToolEntry[];
  /** Version 1, readable: upgraded where `migration.csv` gives one successor, otherwise "Choose again" (CL-07). */
  setting: Entry[];
  /** Version 1, readable, as `setting`. */
  data: Entry[];
  /** Version 1, readable, as `setting`. */
  age: string | null;

  use_context: Entry[];
  audience: Entry[];
  research_context: Entry[];
  organisation_type: Entry[];
  /** A number of people; optional. */
  organisation_size: number | null;
  app_pattern: Entry[];
  stage: Entry[];
  deployment: DeploymentEntry[];
  reuse_terms: ReuseTermsEntry[];
  content_notices: Entry[];
  sensitive_use: Entry[];
  information: Entry[];
  information_sources: Entry[];
  /** The route a reader takes. */
  code_changes: Entry[];
  /** The route a reader takes. */
  setup: Entry[];
  /** Several can apply. */
  payment: Entry[];
  cost_estimates: CostEstimate[];
  ai_making: Entry[];
  ai_when_used: Entry[];
  where_it_ran: Entry[];
  /** BCP 47 tags: the content's language, not a programming language. */
  language: string[];
  based_on: BasedOnEntry[];
  rebuild_time: Entry[];
  accessibility: Entry[];
  review: Entry[];

  /** An answer given as one of the four states (Decision 5): never a value in a list, never in `facets`. */
  states: Partial<Record<AnswerKey, AnswerState>>;
}

/** CL-04 (Decision 8): what a worked-out value describes. */
export const SCOPES = ["made_with", "result", "to_rebuild"] as const;
export type Scope = (typeof SCOPES)[number];

export interface DerivedFacet {
  /** List ids; a name the lists do not know is `custom:<text>`. */
  values: string[];
  /** The ids of the tiles the values came from. */
  from: string[];
  /** What the values describe. `readClassification` and `deriveClassification` always set it. */
  scope?: Scope;
  /** Tools and stack only: how each tool stands to the build. A `mentioned` tool is never counted. */
  relations?: Record<string, ToolRelation>;
  /** CL-10, Tools and stack only: the registry ids of the models used whose size is known, for the line that says it. */
  models?: string[];
  /** CL-09, Result only: the builder has said which results count, so the values are results they marked. */
  marked?: true;
  /** CL-06, Actions without approval only: what the result can do and whether a person approves it. Absent on a value the old rule guessed. */
  actions?: ActionFact[];
  /** CL-06, Actions without approval only: every tool of the result is recorded and none sends. */
  sends_nothing?: true;
  /** CL-06: the tiles answer with a state in place of a value: a report acts on nothing, so Not applicable. */
  state?: AnswerState;
  /** CL-06 Part 3: an old guess the steps can't work out again. The builder's window asks; readers see nothing. */
  choose_again?: true;
}

export interface Dispute {
  values: string[];
  reason: string;
  /** ISO time. */
  at: string;
}

export type DerivedMap = Partial<Record<List, DerivedFacet>>;
export type DisputeMap = Partial<Record<List, Dispute>>;

export interface Classification {
  version: number;
  declared: Declared;
  derived: DerivedMap;
  disputes: DisputeMap;
  questions_dismissed: string[];
}

/** Where a shown value came from. */
export type Provenance = "derived" | "stated" | "none";
