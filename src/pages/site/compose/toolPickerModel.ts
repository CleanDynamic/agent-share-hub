// The rows of the tool picker (TF-02), pure.
//
// RT-02: PICKERS SUGGEST, NEVER REFUSE. Every picker offers every current tool. The jobs the picker is for (`PICKER_JOBS`)
// only order it: with an empty query, "In this build" (the tools the build already uses), then "Suggested" (the tools that do
// one of those jobs, the old suggested lists first), then "More" (everything else), each six at most, then "Show all {n}
// tools", which opens all three in full. With a query: the tools whose name or other spelling starts with it, then those that
// contain it, in that same order, six at most, then "Show {n} more". A query that names no tool exactly adds a last row,
// Use "{query}", so any name is allowed. Nothing is drawn as unavailable, and no row says a tool belongs elsewhere. A
// retired tool is never suggested, so it is in none of the three parts; its typed name still finds it, last, to be picked
// like any other (its row reads "Retired 2026").
//
// Kept, because they are about the build and not the tool: the runtime subcategory (CA-13 rule 5) is offered, first and
// under its own heading, only where the picker asks for it (`runtime`), and left out everywhere else; the "No tool" and
// "Built in code" rows.
//
// RT-03: the maker's own custom entries (`own`, saved to their account) come under the build's own, headed "Yours", and match a
// query by name. A picker that offers its own rows (`extras`: Add a tool's "Add another MCP server" and "Paste an MCP config")
// ends with them, after a rule, with or without a query.

import { normalisedName, type CustomEntry } from "@/lib/build/customEntry";
import type { JobNumber } from "@/lib/tools/jobs";
import { RUNTIME_GROUPS, RUNTIME_HEADING, RUNTIME_TOOLS, SUGGESTED_APPS, SUGGESTED_TOOLS, TOOLS, excludeRuntime, isPickable, isSuggested, spellingsOf, toolFor, type Tool } from "@/lib/tools/registry";

/**
 * RT-02: the jobs each picker is for, in the order they rank (the Result's application asks for 8, then 9). The words of the
 * README's table; the code, repo and manual-step pickers were not in it and take the nearest one.
 */
export const PICKER_JOBS = {
  session: [1],
  prompt: [1],
  runsIn: [1],
  // RT-09: a server first: a tool that only connects to servers (3) is the least an agent can be given.
  agentTools: [4, 5, 9, 3],
  addTool: [4, 5, 6, 9],
  resultApplication: [8, 9],
  decisionProvider: [2],
  /** Code's "Written with", a repo's "Generated with": where the work was done, as a prompt. */
  code: [1],
  /** A manual step's "Where was it done?": a tool, as Add a tool. */
  manual: [4, 5, 6, 9],
  /** RT-05: a host on a route: what serves another company's models, or runs work for others. */
  routeHost: [6, 7],
} as const satisfies Record<string, readonly JobNumber[]>;

/** RT-02: the picker's headings. */
export const PICKER_COPY = {
  inBuild: "In this build",
  suggested: "Suggested",
  more: "More",
  /** RT-03: the maker's own custom entries. */
  yours: "Yours",
} as const;

/** Tool rows shown in each section before "Show all", and before "Show more". */
export const PICKER_LIMIT = 6;

/** The longest name a typed tool can have. */
export const TYPED_TOOL_MAX = 40;

export type PickerRow =
  | { kind: "none" }
  /** SV-27: an agent's "Built in code (no harness)", a choice of its own beside "Not sure" (the none row). */
  | { kind: "code" }
  | { kind: "heading"; label: string }
  | { kind: "tool"; tool: Tool }
  | { kind: "showAll"; count: number }
  | { kind: "showMore"; count: number }
  | { kind: "use"; name: string }
  /** RT-03: one of the maker's own custom entries. */
  | { kind: "own"; entry: CustomEntry }
  /** RT-03: one of the picker's own rows after the rule, by its id. */
  | { kind: "extra"; id: string; label: string };

export interface PickerInput {
  query: string;
  /** The tools the build uses: ids, names or any spelling `toolFor` knows. Others are left out. */
  inBuild: readonly string[];
  expanded: boolean;
  allowNone: boolean;
  /** RT-02: the jobs the picker is for, which order it (`PICKER_JOBS`). */
  jobs: readonly JobNumber[];
  /**
   * CA-13 rule 5: offer the Runtime models and services subcategory, first, under its own heading. Only the Decision dialog,
   * helpers, an agent's "Runs in" and answer shapes set it; every other picker leaves runtime models out (`excludeRuntime`).
   */
  runtime?: boolean;
  /** SV-27: offer "Built in code (no harness)" after the none row (an agent's Harness). */
  codeRow?: boolean;
  /** RT-03: the maker's own custom entries, under the build's own. */
  own?: readonly CustomEntry[];
  /** RT-03: the picker's own rows, last, after a rule. */
  extras?: readonly { id: string; label: string }[];
}

/** Lower case with spaces, `-`, `_` and `.` removed: the registry's own way of comparing spellings. */
const squash = (raw: string): string => raw.toLowerCase().replace(/[\s._-]+/g, "");

const spellings = (tool: Tool): string[] => [tool.id, ...spellingsOf(tool)].map(squash).filter(Boolean);

/** The build's tools, once each, in the order given. */
function buildTools(inBuild: readonly string[]): Tool[] {
  const seen = new Set<string>();
  const out: Tool[] = [];
  for (const raw of inBuild) {
    const tool = toolFor(raw);
    if (tool && !seen.has(tool.id)) {
      seen.add(tool.id);
      out.push(tool);
    }
  }
  return out;
}

function matches(query: string, from: readonly Tool[]): Tool[] {
  const wanted = squash(query);
  const starts: Tool[] = [];
  const contains: Tool[] = [];
  for (const tool of from) {
    const all = spellings(tool);
    if (all.some((spelling) => spelling.startsWith(wanted))) starts.push(tool);
    else if (all.some((spelling) => spelling.includes(wanted))) contains.push(tool);
  }
  return [...starts, ...contains];
}

/** The rank of the first of `jobs` a tool does, or -1 when it does none of them. */
const jobRank = (tool: Tool, jobs: readonly JobNumber[]): number => jobs.findIndex((job) => tool.jobs.some((each) => each.job === job));

/** The old suggested lists, which still lead the tools that do the job. */
const LEADS: readonly string[] = [...SUGGESTED_TOOLS, ...SUGGESTED_APPS];
/** RT-09: a picker for connections leads with the apps: some harnesses now have a server of their own too. */
const APP_LEADS: readonly string[] = [...SUGGESTED_APPS, ...SUGGESTED_TOOLS];
/** RT-09: what a host picker leads with: the ones whose work is serving other makers' models. */
const HOST_LEADS: readonly string[] = ["openrouter", "amazon-bedrock", "gemini-platform", "microsoft-foundry", "together-ai", "replicate"];
const leadRank = (tool: Tool, leads: readonly string[]): number => (leads.includes(tool.id) ? leads.indexOf(tool.id) : leads.length);

export interface ToolsForOptions {
  /** The build's tools, offered first. */
  inBuild?: readonly string[];
  /** The runtime subcategory, first; left out when absent. */
  runtime?: boolean;
}

/** RT-02: the three parts of a picker's list, each in order. */
function sections(jobs: readonly JobNumber[], { inBuild = [], runtime = false }: ToolsForOptions): { runtime: Tool[]; used: Tool[]; doing: Tool[]; rest: Tool[] } {
  const offered = excludeRuntime(TOOLS).filter(isPickable);
  const used = buildTools(inBuild).filter((tool) => isPickable(tool) && tool.category !== "runtime");
  const taken = new Set(used.map((tool) => tool.id));
  const left = offered.filter((tool) => !taken.has(tool.id));
  const leads = jobs[0] === PICKER_JOBS.routeHost[0] ? HOST_LEADS : jobs[0] === PICKER_JOBS.session[0] ? LEADS : APP_LEADS;
  const doing = left
    .map((tool, at) => ({ tool, at, rank: jobRank(tool, jobs) }))
    .filter((each) => each.rank >= 0 && isSuggested(each.tool))
    .sort((a, b) => a.rank - b.rank || leadRank(a.tool, leads) - leadRank(b.tool, leads) || a.at - b.at)
    .map((each) => each.tool);
  const doingIds = new Set(doing.map((tool) => tool.id));
  return { runtime: runtime ? RUNTIME_TOOLS.filter(isPickable) : [], used, doing, rest: left.filter((tool) => !doingIds.has(tool.id)) };
}

/**
 * RT-02: every current tool a picker offers, in its order: the runtime subcategory when asked for, the tools already in this
 * build, the tools that do one of `jobs` (in the order of `jobs`), then the rest. What "Show all {n} tools" counts.
 */
export function toolsFor(jobs: readonly JobNumber[], options: ToolsForOptions = {}): Tool[] {
  const parts = sections(jobs, options);
  return [...parts.runtime, ...parts.used, ...parts.doing, ...parts.rest];
}

/** CA-13: the subcategory first: its heading, then each of its four groups as a small subheading. */
export function runtimeRows(): PickerRow[] {
  return [
    { kind: "heading", label: RUNTIME_HEADING } as PickerRow,
    ...RUNTIME_GROUPS.flatMap((group) => [
      { kind: "heading", label: group.label } as PickerRow,
      ...RUNTIME_TOOLS.filter((tool) => tool.group === group.key).map((tool): PickerRow => ({ kind: "tool", tool })),
    ]),
  ];
}

export function pickerRows(input: PickerInput): PickerRow[] {
  const extras = (input.extras ?? []).map((extra): PickerRow => ({ kind: "extra", id: extra.id, label: extra.label }));
  return [...toolPickerRows(input), ...extras];
}

function toolPickerRows({ query, inBuild, expanded, allowNone, jobs, runtime = false, codeRow = false, own = [] }: PickerInput): PickerRow[] {
  const parts = sections(jobs, { inBuild, runtime });
  const toolRows = (tools: readonly Tool[]): PickerRow[] => tools.map((tool) => ({ kind: "tool", tool }));
  const rows: PickerRow[] = [...(allowNone ? [{ kind: "none" } as const] : []), ...(codeRow ? [{ kind: "code" } as const] : [])];
  const typed = query.trim();

  if (!typed) {
    const cut = (tools: readonly Tool[]) => (expanded ? tools : tools.slice(0, PICKER_LIMIT));
    const section = (label: string, tools: readonly Tool[]): PickerRow[] => (tools.length ? [{ kind: "heading", label }, ...toolRows(cut(tools))] : []);
    if (parts.runtime.length) rows.push(...runtimeRows());
    rows.push(...section(PICKER_COPY.inBuild, parts.used));
    if (own.length) rows.push({ kind: "heading", label: PICKER_COPY.yours }, ...(expanded ? own : own.slice(0, PICKER_LIMIT)).map((entry): PickerRow => ({ kind: "own", entry })));
    rows.push(...section(PICKER_COPY.suggested, parts.doing), ...section(PICKER_COPY.more, parts.rest));
    const hidden = [parts.used, parts.doing, parts.rest].some((tools) => cut(tools).length < tools.length);
    if (hidden) rows.push({ kind: "showAll", count: toolsFor(jobs, { inBuild, runtime }).length });
    return rows;
  }

  const found = [...matches(typed, [...parts.runtime, ...parts.used, ...parts.doing, ...parts.rest]), ...matches(typed, excludeRuntime(TOOLS).filter((tool) => !isPickable(tool)))];
  const shown = expanded ? found : found.slice(0, PICKER_LIMIT);
  rows.push(...toolRows(shown));
  if (shown.length < found.length) rows.push({ kind: "showMore", count: found.length - shown.length });
  const wanted = normalisedName(typed);
  const mine = own.filter((entry) => normalisedName(entry.name).includes(wanted));
  rows.push(...mine.map((entry): PickerRow => ({ kind: "own", entry })));
  if (typed.length <= TYPED_TOOL_MAX && !toolFor(typed) && !mine.some((entry) => normalisedName(entry.name) === wanted)) rows.push({ kind: "use", name: typed });
  return rows;
}
