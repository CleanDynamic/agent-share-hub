// RT-02: the words a picker row says under a tool's name: its jobs, short, joined by " · ". First the job the picker asks for,
// so it never drops off; then the product's main job, when that is different; then how another harness reaches it (jobs 3
// to 5). Higgsfield reads "Sessions · Video and image · MCP, API, CLI" as a session's harness, and "Video and image · MCP,
// API, CLI" in Add a tool, which asks for a connection, so the connections stay last. A retired tool reads "Retired 2026".
// Every word is in `JOB_COPY`.

import { normaliseModel, type Modality } from "@/lib/models/registry";

import type { JobNumber } from "./jobs";
import type { JobConnection, Tool } from "./registry";

export const JOB_COPY = {
  /** Between the parts of a line. */
  join: " · ",
  /** Job 1. */
  sessions: "Sessions",
  /** Job 2, by what its models make, in lower case: the line capitalises the first. */
  makes: { text: "text", image: "image", video: "video", audio: "audio" } as Record<"text" | "image" | "video" | "audio", string>,
  /** Job 2, for a tool that runs any model the maker brings. */
  anyModel: "Any model",
  /** Job 2, for a tool whose models are not listed. */
  models: "Models",
  /** Job 4: an official MCP server. */
  mcp: "MCP",
  /** Job 3 without job 4: it connects to MCP servers. */
  mcpClient: "MCP client",
  /** Job 5, each way in. */
  connection: { api: "API", cli: "CLI", plugin: "Plugin", extension: "Extension", sdk: "SDK" } as Record<JobConnection, string>,
  /** Job 6. */
  routes: "Routes to other models",
  /** Job 7. */
  runsWork: "Sandbox and compute",
  /** Job 8. */
  hosts: "Hosts results",
  /** Job 9. */
  partOfProduct: "Part of a product",
  /** A retired tool, found by its typed name: the year it was retired. */
  retired: (date: string): string => `Retired ${date.slice(0, 4)}`,
  /** RT-02: a tool's line in a picker that asks for `asked` (the call site's jobs, `PICKER_JOBS`). */
  line: (tool: LineTool, asked: readonly JobNumber[]): string => lineOf(tool, asked),
  /** "Video", "Video and image", "Text, image and video". */
  list: (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`),
} as const;

type LineTool = Pick<Tool, "jobs" | "kind" | "models" | "status" | "retired">;

/** The order a product's main job is found in: what its models make, then sessions, then the rest. */
const MAIN_ORDER: readonly JobNumber[] = [2, 1, 8, 7, 6, 9];

/** The connection jobs, which always come last. */
const CONNECTION_JOBS: readonly JobNumber[] = [3, 4, 5];

/** RT-09: a row stays short, however many ways in a product has. */
const CONNECTIONS_SHOWN = 3;

type Made = keyof typeof JOB_COPY.makes;

const MADE_ORDER: readonly Made[] = ["text", "image", "video", "audio"];

const madeOf = (modality: Modality): Made | null => (modality === "music" ? "audio" : modality === "decision" ? null : modality);

/** Job 2's words: what the tool's own models make, its own kind first ("Video and image"). */
function modelsPart(tool: Pick<Tool, "kind" | "models">): string {
  if (tool.models.mode === "any") return JOB_COPY.anyModel;
  if (tool.models.mode !== "fixed") return JOB_COPY.models;
  const made = new Set<Made>();
  for (const id of tool.models.ids) {
    const modality = normaliseModel(id)?.modality;
    const each = modality ? madeOf(modality) : null;
    if (each) made.add(each);
  }
  if (!made.size) return JOB_COPY.models;
  const own = MADE_ORDER.find((each) => each === tool.kind);
  const ordered = [...(own && made.has(own) ? [own] : []), ...MADE_ORDER.filter((each) => each !== own && made.has(each))];
  const line = JOB_COPY.list(ordered.map((each) => JOB_COPY.makes[each]));
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Jobs 3 to 5 as one part: "MCP, API, CLI". */
function connectionPart(tool: Pick<Tool, "jobs">): string | null {
  const has = (job: JobNumber) => tool.jobs.find((each) => each.job === job);
  const words: string[] = [];
  if (has(4)) words.push(JOB_COPY.mcp);
  else if (has(3)) words.push(JOB_COPY.mcpClient);
  for (const way of has(5)?.connections ?? []) words.push(JOB_COPY.connection[way]);
  return words.length ? words.slice(0, CONNECTIONS_SHOWN).join(", ") : null;
}

/** One job's words, or null for a connection job (those are `connectionPart`'s). */
function jobPart(tool: LineTool, job: JobNumber): string | null {
  switch (job) {
    case 1: return JOB_COPY.sessions;
    case 2: return modelsPart(tool);
    case 6: return JOB_COPY.routes;
    case 7: return JOB_COPY.runsWork;
    case 8: return JOB_COPY.hosts;
    case 9: return JOB_COPY.partOfProduct;
    default: return null;
  }
}

/** RT-02: the job asked for first (unless it is a connection), the main job when different, then the connections. */
function lineOf(tool: LineTool, asked: readonly JobNumber[]): string {
  if (tool.status === "retired") return tool.retired ? JOB_COPY.retired(tool.retired) : "";
  const has = (job: JobNumber) => tool.jobs.some((each) => each.job === job);
  const wanted = asked.find((job) => has(job) && !CONNECTION_JOBS.includes(job));
  // RT-09: a product with a model list of its own (Higgsfield) says what it makes, not that it also routes.
  const first = wanted === 6 && has(2) && tool.models.mode === "fixed" ? 2 : wanted;
  const main = MAIN_ORDER.find(has);
  const parts = [first, main].filter((job, at, all): job is JobNumber => job !== undefined && all.indexOf(job) === at).map((job) => jobPart(tool, job));
  return [...parts, connectionPart(tool)].filter((part): part is string => Boolean(part)).join(JOB_COPY.join);
}
