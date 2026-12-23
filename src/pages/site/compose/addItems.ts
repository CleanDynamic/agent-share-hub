/* The Add menu's entries and the node type each creates, out of `SandboxView` so a page that only lists them (SW-03a's suggestion
   box) does not load the composer. `SandboxView` re-exports them under the same names. */

export type AddKey = "prompt" | "agent" | "decision" | "retrieval" | "system_prompt" | "file" | "dataset" | "tool" | "repo" | "manual" | "approval" | "code" | "check" | "result" | "library" | "code_prompt" | "text" | "command" | "workflow";

/**
 * CONCEPT §5's seven, in order, with their one line each, and Code after Manual step (CA-02 P7). `ready` is false
 * until the prompt that writes that kind has run: the item is listed but
 * disabled. UI-P76 turns the switch on only once they are all true.
 */
export const ADD_ITEMS: readonly { key: AddKey; name: string; line: string; ready: boolean }[] = [
  /* CA-12 P4: sessions are not in this menu: a session is a group of tiles, added with "+ Add a session" under the last one.
     CA-15: the twelve, with the terms the modals use. System prompt, Dataset and GitHub repository are ready only once their
     node type is live (`addEntries`). */
  { key: "prompt", name: "Prompt", line: "Message sent to a model", ready: true },
  { key: "agent", name: "Agent", line: "One agent or a team", ready: true },
  { key: "decision", name: "Decision", line: "Structured answer from a model", ready: true },
  /* SV-29 P2: the registry's `retrieval_config`; ready once its node type is live. */
  { key: "retrieval", name: "Retrieval", line: "Finds candidates by similarity search", ready: false },
  { key: "system_prompt", name: "System prompt", line: "Instructions for several prompts", ready: false },
  { key: "file", name: "File", line: "File the model read", ready: true },
  { key: "dataset", name: "Dataset", line: "Data for training, evaluation or retrieval", ready: false },
  { key: "tool", name: "Tool", line: "External app the model used", ready: true },
  { key: "repo", name: "Repository", line: "Repository used in this build", ready: false },
  { key: "manual", name: "Manual step", line: "Something you did by hand", ready: true },
  /* SV-28 P4: a manual step that holds a gate; no new node type. */
  { key: "approval", name: "Approval", line: "A person approves before work continues", ready: true },
  /* TR-10: code sent as the instruction is a step of its own; Code is a piece inside one. */
  { key: "code_prompt", name: "Code prompt", line: "Code sent as the instruction", ready: true },
  { key: "code", name: "Code", line: "Source code written or used", ready: true },
  { key: "check", name: "Check", line: "How you tested part of the build", ready: true },
  /* TR-10: listed only while there is a step for them to go inside. Text and Command also wait for their node types. */
  { key: "text", name: "Text", line: "A plan, a report or an answer it gave", ready: true },
  { key: "command", name: "Command", line: "Sent to a terminal during it", ready: true },
  { key: "workflow", name: "Workflow", line: "n8n, Make or Zapier export", ready: true },
  { key: "result", name: "Result", line: "Output the build produced", ready: true },
  /* SV-18: saved steps and sessions, copied in with their source. Listed after the twelve; it opens its own window. */
  { key: "library", name: "From Library", line: "Steps and collections you saved", ready: true },
];

/** UX-02 P6: the node type each Add entry creates, read from its handler (`onAddAgentOrTeam`, `addFile`, `addCheckStep`…). Agent makes an `agent_config` or a `team`, both Configuration. */
export const ADD_TYPE: Record<AddKey, string | null> = {
  prompt: "prompt",
  agent: "agent_config",
  decision: "decision",
  retrieval: "retrieval_config",
  system_prompt: "system_prompt",
  file: "document",
  dataset: "dataset",
  tool: "integration",
  repo: "repo",
  manual: "manual_step",
  approval: "manual_step",
  code: "code",
  code_prompt: "code",
  text: "text",
  command: "command",
  workflow: "document",
  check: "eval_run",
  result: "result",
  library: null,
};

/** TR-10: the pieces "Inside Step n" lists, in its order. */
export const INSIDE_KEYS = ["text", "file", "code", "command", "workflow", "dataset", "repo"] as const satisfies readonly AddKey[];
export type InsideKey = (typeof INSIDE_KEYS)[number];
export const isInsideKey = (key: string): key is InsideKey => (INSIDE_KEYS as readonly string[]).includes(key);
/** TR-10: what a piece is called by inside a step, where that is not what it is on its own. */
export const INSIDE_LINE: Partial<Record<InsideKey, string>> = {
  file: "Sent with it or made by it",
  code: "Sent with it or made by it",
  dataset: "Data sent with it",
  repo: "A repository at a commit",
};

/** TR-10: the step a new piece goes inside, and why it cannot take some of them. */
export interface InsideTarget {
  id: string;
  number: string;
  /** Under an entry it cannot take, why; the entry is listed and does nothing. */
  refuses: Partial<Record<InsideKey, string>>;
}

/**
 * SW-03a P1: what a suggestion can add to a step: the Add menu's entries, without the kinds a step does not carry. A manual step,
 * an approval and a check stay steps of their own (README Decision 3); setup sits on the session (a system prompt, a repository);
 * a prompt, an agent and a decision are instructions, and a Result is an output; From Library is not a kind.
 */
export const NOT_CARRIED: ReadonlySet<AddKey> = new Set<AddKey>(["manual", "approval", "check", "system_prompt", "repo", "prompt", "agent", "decision", "result", "library", "code_prompt", "text", "command", "workflow"]);

export const suggestableItems = (): { key: AddKey; name: string; line: string; type: string }[] =>
  ADD_ITEMS.flatMap((item) => (NOT_CARRIED.has(item.key) || !ADD_TYPE[item.key] ? [] : [{ key: item.key, name: item.name, line: item.line, type: ADD_TYPE[item.key] as string }]));
