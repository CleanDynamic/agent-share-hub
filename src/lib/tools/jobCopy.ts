// RT-02: the words a picker row says under a tool's name: its jobs, short, joined by " · ". Higgsfield reads
// "Video and image · MCP, API, CLI": what its models make (job 2), then how another harness reaches it (jobs 3 to 5). Then,
// while there is room for two, the rest in the order a maker is likely to look for them. Every word is in `JOB_COPY`.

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
  /** "Video", "Video and image", "Text, image and video". */
  list: (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`),
} as const;

/** The most parts a line has: it stays short. */
const PARTS = 2;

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
  return words.length ? words.join(", ") : null;
}

/** RT-02: a tool's jobs as the short line a picker row shows under its name, or "" when it lists none. */
export function jobLine(tool: Pick<Tool, "jobs" | "kind" | "models">): string {
  const has = (job: JobNumber) => tool.jobs.some((each) => each.job === job);
  const parts = [
    has(2) ? modelsPart(tool) : null,
    connectionPart(tool),
    has(1) ? JOB_COPY.sessions : null,
    has(8) ? JOB_COPY.hosts : null,
    has(7) ? JOB_COPY.runsWork : null,
    has(6) ? JOB_COPY.routes : null,
    has(9) ? JOB_COPY.partOfProduct : null,
  ].filter((part): part is string => Boolean(part));
  return parts.slice(0, PARTS).join(JOB_COPY.join);
}
