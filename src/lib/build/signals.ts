// What the record itself is still missing (CS-14: the reproduction and freshness
// signals that used to live here are gone). Whether enough of the record is
// written down to follow it at all.
//
// COMPLETENESS IS SHAPE-RELATIVE. A prompt that lands its outcome, the prompt
// itself and one result is a finished record. An app with those three and
// nothing else is missing the link, the cost and the prerequisites. So the
// rule table below is data, one entry per shape, and every shape's rule set
// clears MINIMUM_PUBLISHABLE_SCORE on the same three items: an outcome line,
// one instruction or artefact node, one evidence node.
//
// WHAT THIS FILE WILL NOT DO. It reports a number and a list of instructions.
// It does not judge the build, and it does not judge the person: `missing`
// reads "add what it costs to run", never "no cost information". The number is
// how much of the shape's record is filled in, nothing more.

import {
  type Build,
  type BuildShape,
  type NodeCategory,
  type NodeTree,
  type NodeType,
} from "./types";

// =============================================================================
// Completeness
// =============================================================================

export type RequirementKey =
  | "outcome"
  | "instruction_or_artefact"
  | "evidence"
  | "made_for"
  | "made_with"
  | "cost"
  | "time_to_first_result"
  | "prerequisite"
  | "link"
  | "comparison"
  | "dataset";

/** One thing the record does not have yet, and what to do about it. */
export interface MissingItem {
  key: RequirementKey;
  /** An instruction to the creator. Always an action, never a verdict. */
  copy: string;
}

export interface Completeness {
  /** 0-100: how much of this shape's record is filled in. */
  score: number;
  /** In rule order, so the first item is the one worth doing first. */
  missing: MissingItem[];
}

/** The columns computeCompleteness reads, so a caller can pass a stub. */
export type CompletenessSource = Pick<
  Build,
  | "shape"
  | "outcome"
  | "made_for"
  | "made_with"
  | "cost_setup"
  | "cost_monthly"
  | "time_to_first_result"
  | "live_url"
  | "repo_url"
>;

/**
 * The three items the minimum publishable record is made of. Every shape's
 * rules weight these so that having them, and nothing else, clears
 * MINIMUM_PUBLISHABLE_SCORE.
 */
const CORE_WEIGHT = 20;

/** A header field that makes a record followable rather than merely readable. */
const CONTEXT_WEIGHT = 6;

/** The one node or link a particular shape is not itself without. */
const ANCHOR_WEIGHT = 10;

/** Three core items out of any shape's rules land at or above this. */
export const MINIMUM_PUBLISHABLE_SCORE = 60;

/**
 * The three items a record cannot be published without.
 *
 * PUBLICATION IS NOT GATED ON THE SCORE, and this list is why it does not have
 * to be. MINIMUM_PUBLISHABLE_SCORE is what the weights above are calibrated
 * against; these keys are what the publish control actually tests, one at a
 * time, so it can name the missing piece instead of reporting a number a
 * creator cannot act on. Every shape's rules open with exactly these three, so
 * the two never disagree.
 */
export const MINIMUM_PUBLISHABLE_KEYS: readonly RequirementKey[] = [
  "outcome",
  "instruction_or_artefact",
  "evidence",
] as const;

export interface ShapeRequirement {
  key: RequirementKey;
  weight: number;
}

/** What each shape asks for. Shared by every shape, in this order, first. */
const CORE: ShapeRequirement[] = MINIMUM_PUBLISHABLE_KEYS.map((key) => ({
  key,
  weight: CORE_WEIGHT,
}));

const AUDIENCE: ShapeRequirement[] = [
  { key: "made_for", weight: CONTEXT_WEIGHT },
  { key: "made_with", weight: CONTEXT_WEIGHT },
];

const RUNNING_COST: ShapeRequirement[] = [
  { key: "cost", weight: CONTEXT_WEIGHT },
  { key: "time_to_first_result", weight: CONTEXT_WEIGHT },
];

/**
 * The rule table. One entry per shape, each a list of weighted requirements.
 *
 * The three shapes that ship something runnable ask for nine things, weighted
 * to total 100. A prompt asks for five, weighted to total 72. That is what
 * "shape-relative" means in practice: the same three core items earn 60 of an
 * app's 100 and 60 of a prompt's 72, and both records are publishable.
 */
export const SHAPE_RULES: Record<BuildShape, ShapeRequirement[]> = {
  app: [
    ...CORE,
    ...AUDIENCE,
    ...RUNNING_COST,
    { key: "prerequisite", weight: CONTEXT_WEIGHT },
    { key: "link", weight: ANCHOR_WEIGHT },
  ],
  agent: [
    ...CORE,
    ...AUDIENCE,
    ...RUNNING_COST,
    { key: "prerequisite", weight: CONTEXT_WEIGHT },
    { key: "link", weight: ANCHOR_WEIGHT },
  ],
  workflow: [
    ...CORE,
    ...AUDIENCE,
    ...RUNNING_COST,
    { key: "prerequisite", weight: CONTEXT_WEIGHT },
    { key: "link", weight: ANCHOR_WEIGHT },
  ],
  // A prompt is the artefact. There is nothing to deploy, nothing to stand up
  // first, and no monthly bill.
  prompt: [...CORE, ...AUDIENCE],
  // The dataset node is the thing itself; without it the record describes
  // something the reader cannot get hold of.
  dataset: [...CORE, ...AUDIENCE, { key: "dataset", weight: ANCHOR_WEIGHT }],
  // A study is its comparison. The finding without the run behind it is a
  // claim.
  study: [...CORE, ...AUDIENCE, { key: "comparison", weight: ANCHOR_WEIGHT }],
  media: [...CORE, ...AUDIENCE, { key: "cost", weight: CONTEXT_WEIGHT }],
  technique: [...CORE, ...AUDIENCE, { key: "prerequisite", weight: CONTEXT_WEIGHT }],
  other: [...CORE, ...AUDIENCE],
};

interface NodePresence {
  types: Set<string>;
  categories: Set<NodeCategory>;
}

interface Requirement {
  copy: string;
  met: (build: CompletenessSource, present: NodePresence) => boolean;
}

/**
 * Every requirement, with the sentence shown when it is not met yet.
 *
 * The copy is an instruction addressed to the creator. Read them as a list and
 * they should sound like a colleague pointing at the next thing to do.
 */
const REQUIREMENTS: Record<RequirementKey, Requirement> = {
  outcome: {
    copy: "add the one line that says what this does for someone",
    met: (build) => hasText(build.outcome),
  },
  instruction_or_artefact: {
    copy: "add the prompt, configuration or artefact someone would run",
    met: (_build, present) =>
      present.categories.has("instruction") || present.categories.has("artefact"),
  },
  evidence: {
    copy: "add one piece of evidence, such as a result, a screenshot or an eval run",
    met: (_build, present) => present.categories.has("evidence"),
  },
  made_for: {
    copy: "say who this is for",
    met: (build) => hasEntries(build.made_for),
  },
  made_with: {
    copy: "list the models and tools this was made with",
    met: (build) => hasEntries(build.made_with),
  },
  cost: {
    copy: "add what it costs to run",
    met: (build) => isNumber(build.cost_setup) || isNumber(build.cost_monthly),
  },
  time_to_first_result: {
    copy: "add how long it takes to get a first result",
    met: (build) => isNumber(build.time_to_first_result),
  },
  prerequisite: {
    copy: "add what someone needs in place before they start",
    met: (_build, present) => present.types.has("prerequisite"),
  },
  link: {
    copy: "add a link to the live thing, or to the repository",
    met: (build) => hasText(build.live_url) || hasText(build.repo_url),
  },
  comparison: {
    copy: "add the comparison table or eval run the finding rests on",
    met: (_build, present) =>
      present.types.has("comparison_table") || present.types.has("eval_run"),
  },
  dataset: {
    copy: "add the dataset itself, not only a description of it",
    met: (_build, present) => present.types.has("dataset"),
  },
};

/**
 * How much of this shape's record is filled in, and what to do next.
 *
 * `tree` is the PLACED tree, as getNodeTree returns it. Tray nodes never count
 * — unplaced material is not part of the record — and nodes flagged is_gap do
 * not count either, since a gap is an admitted hole rather than a filled one.
 *
 * `nodeTypes` is the registry, as getNodeTypes returns it. It is what maps a
 * node's type to its category; a node whose type is not in the registry passed
 * in cannot be classified and is skipped.
 */
/**
 * The instruction attached to one requirement.
 *
 * BG-P19. The gallery page names outstanding items to a creator looking at
 * their own below-threshold build, and the sentence it uses has to be the SAME
 * sentence the compose checklist uses — a second copy of "say who this is for"
 * written at a call site is a copy that goes stale the first time either moves.
 * REQUIREMENTS above stays the single source; this is the only way to read it.
 */
export function requirementCopy(key: RequirementKey): string {
  return REQUIREMENTS[key].copy;
}

export function computeCompleteness(
  build: CompletenessSource,
  tree: NodeTree[],
  nodeTypes: NodeType[]
): Completeness {
  const rules = SHAPE_RULES[build.shape as BuildShape] ?? SHAPE_RULES.other;
  const present = collectPresence(tree, nodeTypes);

  let total = 0;
  let earned = 0;
  const missing: MissingItem[] = [];

  for (const rule of rules) {
    const requirement = REQUIREMENTS[rule.key];
    total += rule.weight;
    if (requirement.met(build, present)) {
      earned += rule.weight;
    } else {
      missing.push({ key: rule.key, copy: requirement.copy });
    }
  }

  const score = total === 0 ? 100 : Math.round((earned / total) * 100);
  return { score, missing };
}

/** Which node types and categories the placed tree actually contains. */
function collectPresence(
  tree: NodeTree[],
  nodeTypes: NodeType[]
): NodePresence {
  const categoryOf = new Map<string, NodeCategory>(
    nodeTypes.map((type) => [type.key, type.category as NodeCategory])
  );
  const types = new Set<string>();
  const categories = new Set<NodeCategory>();

  const walk = (nodes: NodeTree[]): void => {
    for (const node of nodes) {
      // A gap is the creator saying "this part is missing". Counting it would
      // read that admission as the thing it admits to lacking.
      if (!node.is_gap) {
        types.add(node.type);
        const category = categoryOf.get(node.type);
        if (category) categories.add(category);
      }
      walk(node.children ?? []);
    }
  };

  walk(tree);
  return { types, categories };
}

// =============================================================================
// Shared predicates
// =============================================================================

function hasText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function hasEntries(value: string[] | null | undefined): boolean {
  return Array.isArray(value) && value.some((entry) => hasText(entry));
}

/** 0 is a stated cost, not an absent one, so truthiness is the wrong test. */
function isNumber(value: number | null | undefined): boolean {
  return typeof value === "number" && Number.isFinite(value);
}

function trimToNull(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : null;
}
