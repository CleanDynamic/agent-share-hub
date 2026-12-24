/* LP-10: what Copy hands over for a group: the files that set it up, what a reader needs, and what stays behind. PURE: it reads text, and
   nothing in a file is run or followed.

   A definition keeps its own format and its own folder; nothing is turned from one harness's into another's. Recorded turns, replies,
   earlier task state and the builder's own folders never go. Keys are taken out before a text leaves here, so the preview, the clipboard
   and the download are one text. A file kept as an upload has its bytes read at the download, and `cleanText` goes over those too. */

import { redactAgentFile, REMOVED, removedFrom } from "@/lib/agents/agentFileRedact";
import { agentFileOf } from "@/lib/agents/agentSource";
import { redactSecrets } from "@/lib/secrets/scan";

import { countSaid } from "./agentCounts";
import { fence } from "./copyTogether";
import { CREDIT_COPY, type CopyCredit } from "./credit";
import { newestOf } from "./definitionVersions";
import { groupKey, stepTitle, type Step } from "./graph";
import { LINK_GROUP_COPY, type LinkGroup } from "./linkGroups";
import type { LinkPiece, LinkPieces } from "./linkPieces";
import { ISOLATION_LABEL } from "./sessionAccess";
import { variablesFor } from "./tileExtras";
import type { NodeTree } from "./types";
import { WORKFLOW_COPY } from "./workflowFacts";

export interface CopyFile {
  id: string;
  /** Where it goes, under the project's own folder: ".claude/agents/review.md". */
  path: string;
  /** "The review agent". */
  what: string;
  /** Null for a file kept as an upload, whose bytes the download reads. */
  text: string | null;
  mediaId?: string;
}

export interface CopyNeed {
  label: string;
  words: string;
}

export interface GroupCopy {
  id: string;
  name: string;
  credit: string | null;
  /** The definition's files, then the README. */
  files: CopyFile[];
  needs: CopyNeed[];
  leftOut: string;
  /** Files that set it up and that Copy cannot give, each with its reason. */
  absent: string[];
  /** A harness, a service or a shell starts it as it is. */
  runnable: boolean;
  /** What goes on the clipboard: every file by its name, the README last. */
  text: string;
}

const HOME = "home";
export const README = "README.md";

export const GROUP_COPY_COPY = {
  copy: "Copy",
  /** The button, by what the group is. */
  button: { loop: "Copy the loop", started: "Copy the setups", beside: "Copy the group", delegated: "Copy the group" } satisfies Record<LinkGroup["kind"], string>,
  instead: { loop: "Copy the loop instead", started: "Copy the setups instead", beside: "Copy the group instead", delegated: "Copy the group instead" } satisfies Record<LinkGroup["kind"], string>,
  get: "What you get",
  need: "What you need",
  left: "Left out",
  preview: "Preview",
  credit: "Credit kept",
  download: (n: number) => `Download ${n} ${n === 1 ? "file" : "files"}`,
  clipboard: "Copy to clipboard",
  readable: "Readable, not runnable as is",
  own: { loop: "Copy a turn on its own from its step.", started: "Copy a conversation on its own from its step.", beside: "Copy a session on its own from its menu.", delegated: "Copy a task on its own from its step." } satisfies Record<LinkGroup["kind"], string>,
  leftOut: {
    turns: (n: number) => (n === 0 ? "Its outputs and the builder's home folder." : n === 1 ? "The recorded turn, its outputs and the builder's home folder." : `The ${n.toLocaleString("en-GB")} recorded turns, their outputs and the builder's home folder.`),
    conversations: (n: number) => (n === 0 ? "What the agents returned and the builder's home folder." : `The ${n === 1 ? "conversation, what it" : `${n.toLocaleString("en-GB")} conversations, what they`} returned and the builder's home folder.`),
    sessions: (n: number) => `The steps of the ${n} sessions, their outputs and the builder's home folder.`,
    tasks: (n: number) => (n === 1 ? "The delegated task, what it returned and the builder's home folder." : `The ${n} delegated tasks, what they returned and the builder's home folder.`),
  },
  notShared: (name: string) => `${name}: the builder did not share it`,
  notKept: (name: string) => `${name}: its contents are not in the build`,
  inDownload: (path: string) => `${path} is in the download.`,
  readme: { loop: "How the loop starts and stops", started: "How the agents were set up", beside: "How the sessions were set up", delegated: "How the tasks were set up" } satisfies Record<LinkGroup["kind"], string>,
  what: {
    hook: (events: string) => `The ${events} hook`,
    settings: "The settings",
    agent: (name: string) => `The ${name} agent`,
    savedWorkflow: "The saved workflow",
    skill: (name: string) => `The ${name} skill`,
    command: (name: string) => `The ${name} command`,
    rule: (name: string) => `The ${name} rule`,
    instructions: "The project's instructions",
    workflow: (platform: string) => `The ${platform} workflow`,
    script: "The script",
    tasks: "The task file, with nothing done yet",
    progress: "The progress file, empty",
    prompt: "The prompt",
    startedBy: "The prompt that started them",
    setup: (name: string) => `${name}'s instructions`,
    code: "The code",
    file: "The file",
  },
  with: (features: string) => `With ${features}`,
  features: { hooks: "hooks", agents: "agents", skills: "skills", commands: "commands", workflows: "workflows", rules: "rules", settings: "its settings", instructions: "project instructions" },
  shell: "A shell",
  shellWords: "To start the script",
  account: "An account",
  replace: "Replace",
  supply: "Supply",
  inFile: (what: string, file: string) => `${what} in ${file}`,
  key: "The key taken out",
  homeSaid: "Your home folder",
} as const;

const list = (words: readonly string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : (words[0] ?? ""));
const baseOf = (path: string): string => path.split("/").pop() ?? path;
const stemOf = (path: string): string => baseOf(path).replace(/\.[a-z0-9]+$/i, "");
export const slugOf = (words: string): string => words.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "file";
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** A file's own name as a place under a folder of the reader's: never a way out of it, and never the builder's own folders. */
export function placeOf(name: string): string {
  const parts = name.replace(/\\/g, "/").split("/").filter((part) => part && part !== "." && part !== "..");
  const absolute = /^([a-z]:|[\\/~]|\{)/i.test(name.trim());
  if (!absolute) return parts.join("/") || "file";
  // A file kept in the builder's home still says which harness reads it: "/Users/maya/.claude/settings.json".
  const own = parts.findIndex((part) => /^\.(claude|codex|cursor|github)$/.test(part));
  return parts.slice(own < 0 ? -1 : own).join("/") || "file";
}

/** The builder's home folder, by any name, as something the reader replaces: "/Users/maya/code" is "{home}/code". */
const withoutHome = (text: string): string => text.replace(/(?:\/(?:Users|home)\/|\b[A-Za-z]:(?:\\\\?|\/)Users(?:\\\\?|\/))[^\s/\\"'`:;,)\]}<>|&]+/g, `{${HOME}}`);

/** A text with its keys and the builder's home folder taken out. A file of settings also loses every value it gives an environment or a header. */
export const cleanText = (path: string, text: string): string => withoutHome((/(^|\/)\.github\//.test(path) ? false : /\.(json|toml|ya?ml)$/i.test(path) || /(^|\/)agents\//.test(path)) ? redactAgentFile(text) : redactSecrets(text));

/* ── a task file goes with nothing done ── */

const TASK_FILE = /(^|[-_.])(tasks?|todos?|prd|plan)([-_.]|$)/i;
const PROGRESS_FILE = /(^|[-_.])progress([-_.]|$)/i;
const DONE_KEYS = new Set(["passes", "passed", "done", "completed", "complete"]);

function undone(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(undone);
  if (!isRecord(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, DONE_KEYS.has(key.toLowerCase()) && inner === true ? false : undone(inner)]));
}

/** Its boxes unticked, its "done" marks off, and a progress file empty. Any other file as it is. */
export function withoutState(path: string, text: string): { text: string; what: string | null } {
  const name = baseOf(path);
  if (!/\.(md|txt|json)$/i.test(name)) return { text, what: null };
  if (PROGRESS_FILE.test(name)) return { text: "", what: GROUP_COPY_COPY.what.progress };
  if (!TASK_FILE.test(name)) return { text, what: null };
  if (/\.json$/i.test(name)) {
    const read = parsed(text);
    return read === null ? { text, what: null } : { text: `${JSON.stringify(undone(read), null, 2)}\n`, what: GROUP_COPY_COPY.what.tasks };
  }
  return { text: text.replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)[xX](\])/gm, "$1 $2"), what: GROUP_COPY_COPY.what.tasks };
}

/* ── what a file is, by where it goes ── */

interface Read {
  what: string;
  /** Who reads it, and which of its features: "Claude Code", "hooks". Absent where the place does not say. */
  harness?: string;
  feature?: string;
}

const FOLDERS: readonly [RegExp, string][] = [[/(^|\/)\.claude\//, "Claude Code"], [/(^|\/)\.codex\//, "Codex"], [/(^|\/)\.cursor\//, "Cursor"], [/(^|\/)\.github\//, "GitHub"]];

/** What a file does, from its place and its own first lines. Null where neither says. */
function readFile(path: string, text: string): Read | null {
  const { what, features } = GROUP_COPY_COPY;
  const harness = FOLDERS.find(([folder]) => folder.test(path))?.[1];
  const name = stemOf(path);
  if (/(^|\/)CLAUDE\.md$/.test(path)) return { what: what.instructions, harness: "Claude Code", feature: features.instructions };
  if (/(^|\/)(AGENTS\.md|copilot-instructions\.md)$/.test(path)) return { what: what.instructions };
  if (/\.(sh|bash|zsh)$/i.test(path) || /^#!.*\b(ba|z)?sh\b/.test(text)) return { what: what.script, harness: GROUP_COPY_COPY.shell };
  if (!harness) return null;
  if (harness === "GitHub") return /\/workflows\//.test(path) ? { what: what.workflow("GitHub Actions"), harness: "GitHub Actions" } : null;
  if (/(^|\/)(settings(\.local)?|hooks)\.json$/.test(path)) {
    const root = parsed(text);
    const hooks = isRecord(root) && isRecord(root.hooks) ? Object.keys(root.hooks) : [];
    return hooks.length > 0 ? { what: what.hook(list(hooks)), harness, feature: features.hooks } : { what: what.settings, harness, feature: features.settings };
  }
  if (/\/hooks\//.test(path)) return { what: what.script, harness, feature: features.hooks };
  if (/\/agents\//.test(path)) return { what: what.agent(name), harness, feature: features.agents };
  if (/\/workflows\//.test(path)) return { what: what.savedWorkflow, harness, feature: features.workflows };
  if (/\/skills\//.test(path)) return { what: what.skill(/\/skills\/([^/]+)\//.exec(path)?.[1] ?? name), harness, feature: features.skills };
  if (/\/(commands|prompts)\//.test(path)) return { what: what.command(name), harness, feature: features.commands };
  if (/\/rules\//.test(path)) return { what: what.rule(name), harness, feature: features.rules };
  return { what: what.settings, harness, feature: features.settings };
}

/** A file whose braces are the reader's to fill in, and not the braces of a language. */
const WORDS_FILE = /\.(md|mdc|txt|toml)$/i;

/* ── the group ── */

interface Taken {
  files: CopyFile[];
  needs: CopyNeed[];
  absent: string[];
  runnable: boolean;
}

export interface GroupCopyContext {
  pieces: LinkPieces;
  /** The build's tiles, for an agent's own file. */
  tree?: readonly NodeTree[];
  credit?: CopyCredit | null;
}

const findNode = (tree: readonly NodeTree[], id: string): NodeTree | null => {
  for (const node of tree) {
    const found = node.id === id ? node : findNode(node.children ?? [], id);
    if (found) return found;
  }
  return null;
};

/** The pieces a group's design is in, in the order they are given, each with what a prompt among them is for. */
function sourcesOf(group: LinkGroup, pieces: LinkPieces): { piece: LinkPiece; prompt: string }[] {
  const { what } = GROUP_COPY_COPY;
  const out = new Map<string, { piece: LinkPiece; prompt: string }>();
  const add = (id: string | undefined, prompt: string = what.prompt) => {
    // Copy gives the version a file is at, whichever its turns used (LP-09 Part 4).
    const piece = id ? newestOf(id, pieces) : null;
    if (piece?.step && !out.has(piece.id)) out.set(piece.id, { piece, prompt });
  };
  if (group.kind === "started") for (const setup of group.setups) add(setup.id);
  add(group.link.definition?.node);
  for (const piece of pieces.definers(group.id)) add(piece.id);
  // The step that started them was asked to: its prompt is how.
  if ((group.kind === "started" || group.kind === "delegated") && group.step?.kind === "prompt") add(group.step.id, what.startedBy);
  return [...out.values()];
}

function takenOf(group: LinkGroup, { pieces, tree = [] }: GroupCopyContext): Taken {
  const { what } = GROUP_COPY_COPY;
  const files: CopyFile[] = [];
  const absent: string[] = [];
  const harnesses = new Map<string, Set<string>>();
  const accounts: CopyNeed[] = [];
  const said = new Map<string, string[]>();
  const say = (label: string, words: string) => said.set(label, [...new Set([...(said.get(label) ?? []), words])]);
  let runnable = false;

  const put = (id: string, name: string, raw: string | null, about: string, saved: Step["variables"] = [], mediaId?: string) => {
    const wanted = placeOf(name);
    let path = wanted;
    for (let n = 2; files.some((file) => file.path === path) || path === README; n += 1) path = wanted.replace(/(\.[a-z0-9]+)?$/i, (end) => `-${n}${end}`);
    const kept = raw === null ? null : withoutState(path, cleanText(path, raw));
    const read = readFile(path, kept?.text ?? "");
    if (read?.harness) {
      runnable = true;
      harnesses.set(read.harness, new Set([...(harnesses.get(read.harness) ?? []), ...(read.feature ? [read.feature] : [])]));
    }
    files.push({ id, path, what: kept?.what ?? read?.what ?? about, text: kept?.text ?? null, ...(kept === null && mediaId ? { mediaId } : null) });
    if (!kept) return;
    const file = baseOf(path);
    const names = WORDS_FILE.test(path) ? variablesFor(kept.text, saved).map((variable) => variable.name) : saved.map((variable) => variable.name).filter((variable) => kept.text.includes(`{${variable}}`));
    const replace = names.filter((variable) => variable !== HOME).map((variable) => `{${variable}}`);
    if (replace.length > 0) say(GROUP_COPY_COPY.replace, GROUP_COPY_COPY.inFile(list(replace), file));
    if (kept.text.includes(`{${HOME}}`)) say(`{${HOME}}`, GROUP_COPY_COPY.inFile(GROUP_COPY_COPY.homeSaid, file));
    if (kept.text.includes(REMOVED)) say(GROUP_COPY_COPY.supply, GROUP_COPY_COPY.inFile(list([...new Set(removedFrom(kept.text).map((one) => one ?? GROUP_COPY_COPY.key))]), file));
  };

  for (const { piece, prompt } of sourcesOf(group, pieces)) {
    const step = piece.step as Step;
    const title = stepTitle(step);
    if (step.codeView?.notShared) {
      absent.push(GROUP_COPY_COPY.notShared(baseOf(placeOf(step.filename ?? title))));
      continue;
    }
    if (step.kind === "agent") {
      const payload = findNode(tree, step.id)?.payload;
      const file = agentFileOf(payload);
      if (file?.text) put(step.id, file.path ?? `${slugOf(title)}${file.text.trimStart().startsWith("---") ? ".md" : ".txt"}`, file.text, what.agent(title));
      else if (step.text.trim()) put(step.id, `${slugOf(title)}.md`, step.text, what.setup(title), step.variables);
      else absent.push(GROUP_COPY_COPY.notKept(title));
      continue;
    }
    if (step.kind === "code") {
      put(step.id, step.filename ?? `${slugOf(title)}.txt`, step.text, what.code, step.variables);
      const needs = step.codeView?.rows.find((row) => row.key === "needs")?.value;
      if (needs) say(baseOf(placeOf(step.filename ?? title)), needs);
      continue;
    }
    if (step.kind === "file") {
      const { workflow, fileFacts } = step;
      const mediaId = workflow?.mediaId ?? fileFacts?.mediaId ?? undefined;
      const name = workflow?.filename || fileFacts?.name || step.filename || title;
      if (!workflow?.text && !mediaId) {
        absent.push(GROUP_COPY_COPY.notKept(baseOf(placeOf(name))));
        continue;
      }
      put(step.id, name, workflow?.text ?? null, workflow ? what.workflow(workflow.platformName) : what.file, [], mediaId);
      if (workflow) {
        runnable = true;
        harnesses.set(workflow.platformName, new Set(harnesses.get(workflow.platformName) ?? []));
        for (const row of workflow.toUse) accounts.push({ label: WORKFLOW_COPY.actions[row.action], words: [row.what, row.note].filter(Boolean).join(" · ") });
      }
      continue;
    }
    if (step.text.trim()) put(step.id, `${files.some((file) => file.path === "prompt.md") ? slugOf(title) : "prompt"}.md`, step.text, prompt, step.variables);
  }

  const reads = [...harnesses].map(([label, features]): CopyNeed => ({
    label,
    words: features.size > 0 ? GROUP_COPY_COPY.with(list([...features])) : label === GROUP_COPY_COPY.shell ? GROUP_COPY_COPY.shellWords : GROUP_COPY_COPY.account,
  }));
  return { files, absent, runnable, needs: [...reads, ...accounts, ...[...said].map(([label, words]) => ({ label, words: words.join(" · ") }))] };
}

/* ── the README ── */

/** How it was set up, in the group's own facts: nothing of what happened in it. */
function setUpLines(group: LinkGroup): string[] {
  if (group.kind === "loop") return group.lines.map((line) => `${line.label}: ${line.words}`);
  if (group.kind === "beside") {
    return group.members.map(({ session }) => {
      const { isolation } = session.extras ?? {};
      return `- ${[session.tool ?? `Session ${session.number}`, isolation ? ISOLATION_LABEL[isolation] : null].filter(Boolean).join(" · ")}`;
    });
  }
  if (group.kind === "started") return [...group.setups.map((setup) => `- ${setup.name}${setup.count === null ? "" : `: ${LINK_GROUP_COPY.agentsOf(setup.count)}`}`), ...(group.link.tasks === "chosen_during" ? [`- ${LINK_GROUP_COPY.tasksChosen}`] : []), ...(typeof group.link.counts?.atOnce === "number" ? [`- ${countSaid("ran", group.link.counts.atOnce)}`] : [])];
  return [];
}

function readmeOf(group: LinkGroup, { files, needs, absent, runnable }: Taken, credit: string | null): string {
  const lines = setUpLines(group);
  const section = (title: string, body: readonly string[]) => (body.length > 0 ? [`## ${title}`, "", ...body, ""] : []);
  return [
    `# ${group.name}`,
    "",
    ...(credit ? [credit, ""] : []),
    ...(runnable ? [] : [`${GROUP_COPY_COPY.readable}.`, ""]),
    ...section(GROUP_COPY_COPY.readme[group.kind], group.kind === "loop" ? lines.map((line) => `- ${line}`) : lines),
    ...section(GROUP_COPY_COPY.get, files.map((file) => `- ${file.path}: ${file.what}`)),
    ...section(GROUP_COPY_COPY.need, needs.map((need) => `- ${need.label}: ${need.words}`)),
    ...section(GROUP_COPY_COPY.left, absent.map((line) => `- ${line}`)),
  ].join("\n");
}

function leftOutOf(group: LinkGroup): string {
  const { leftOut } = GROUP_COPY_COPY;
  if (group.kind === "loop") return leftOut.turns(typeof group.reported === "number" ? group.reported : group.turns.length);
  if (group.kind === "started") return leftOut.conversations(group.conversations.length);
  if (group.kind === "beside") return leftOut.sessions(group.members.length);
  return leftOut.tasks(group.tasks.length);
}

const LANGUAGE: Record<string, string> = { md: "markdown", mdc: "markdown", json: "json", toml: "toml", yml: "yaml", yaml: "yaml", sh: "sh", bash: "sh", zsh: "sh", ts: "ts", js: "js", py: "python" };

/** Everything Copy says and gives for one group. */
export function groupCopyOf(group: LinkGroup, ctx: GroupCopyContext): GroupCopy {
  const taken = takenOf(group, ctx);
  const credit = ctx.credit?.build && ctx.credit.by ? CREDIT_COPY.from(ctx.credit.build, ctx.credit.by.replace(/^@/, "")) : null;
  const readme: CopyFile = { id: README, path: README, what: GROUP_COPY_COPY.readme[group.kind], text: readmeOf(group, taken, credit) };
  const text = [...taken.files.map((file) => (file.text === null ? GROUP_COPY_COPY.inDownload(file.path) : fence(file.text.replace(/\n$/, ""), [LANGUAGE[/\.([a-z0-9]+)$/i.exec(file.path)?.[1].toLowerCase() ?? ""], file.path].filter(Boolean).join(" ")))), readme.text as string].join("\n\n");
  return { id: group.id, name: group.name, credit, files: [...taken.files, readme], needs: taken.needs, leftOut: leftOutOf(group), absent: taken.absent, runnable: taken.runnable, text };
}

/** The group a piece's own Copy opens: the first it holds the design of. A turn copies as itself, whatever it defines. */
export function groupDefinedBy(step: Pick<Step, "id" | "defines"> | null | undefined, groups: { byId: ReadonlyMap<string, LinkGroup>; turnOf: ReadonlyMap<string, unknown> } | null): LinkGroup | null {
  if (!step?.defines || !groups || groups.turnOf.has(step.id)) return null;
  return step.defines.flatMap((id) => groups.byId.get(id) ?? [])[0] ?? null;
}

/** The group a recorded piece is one of: a turn of a loop, or a conversation or task an agent did. By a step's id or a session's key. */
export function groupRecording(id: string | null | undefined, groups: { all: readonly LinkGroup[] } | null): LinkGroup | null {
  if (!id || !groups) return null;
  return groups.all.find((group) => (group.kind === "loop" ? group.turns.some((turn) => (turn.session ? groupKey(turn.session) : turn.id) === id) : group.kind === "started" ? group.conversations.some((step) => step.id === id) : group.kind === "delegated" ? group.tasks.some((step) => step.id === id) : false)) ?? null;
}
