// =============================================================================
// buildgallery — a session's place beside others, and what went round (LP-07)
// =============================================================================
// Three facts a session's record can hold about more than itself: which copy of
// the project it worked in, what started it, and what started another turn of it
// without the person asking. The composer proposes groups from them, and the
// builder confirms each one (`src/lib/build/linkProposals.ts`).
//
// A branch name says neither that a session had a copy of its own nor that it
// ran beside another, so `worktree` is read from the folder alone. A folder is
// kept as its last name: no path leaves here.
//
// Pure. Nothing recorded here is run.
// =============================================================================

import type { ProposedEvent, ProposedNode, ProposedPlace, ProposedRepeat, ProposedStart } from "../envelope.ts";
import { entryText, type SourceBundle } from "../bundle.ts";
import { noteLoss } from "../reader.ts";
import type { SessionDraft } from "./pieces.ts";

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);

const NAME_CHARS = 200;
const named = (value: string | null | undefined): string | undefined => value?.trim().slice(0, NAME_CHARS) || undefined;
const foldersOf = (path: string): string[] => path.split(/[\\/]/).filter(Boolean);

/** The worktree a folder is in, by the places the harnesses put them; the project's own name when it is in none. */
export function worktreeOf(cwd: string | null): Pick<ProposedPlace, "repository" | "worktree"> {
  const parts = foldersOf(cwd ?? "");
  for (let at = 0; at < parts.length; at += 1) {
    const [here, next, name, after] = parts.slice(at);
    // <repository>/.claude/worktrees/<name>
    if (here === ".claude" && next === "worktrees" && name && at > 0) return { repository: parts[at - 1], worktree: name };
    // ~/.codex/worktrees/<name>/<repository>
    if (here === ".codex" && next === "worktrees" && name && after) return { repository: after, worktree: name };
    // ~/.cursor/worktrees/<repository>/<name>
    if (here === ".cursor" && next === "worktrees" && name && after) return { repository: name, worktree: after };
    // <repository>/.worktrees/<name>
    if (here === ".worktrees" && next && at > 0) return { repository: parts[at - 1], worktree: next };
  }
  return { repository: named(parts.pop()) };
}

interface Worktree {
  path: string;
  branch: string | null;
}

/** The worktrees `git worktree list --porcelain` printed, the repository's own folder first. None for any other text. */
export function worktreesIn(text: string): Worktree[] {
  if (!/^worktree \S/.test(text)) return [];
  return text.trim().split(/\r?\n\s*\r?\n/).flatMap((record) => {
    const lines = record.split(/\r?\n/);
    const path = lines[0].match(/^worktree (.+)$/)?.[1].trim();
    if (!path || !lines.some((line) => /^(HEAD [0-9a-f]{7,}|bare)$/i.test(line.trim()))) return [];
    return [{ path: path.replace(/[\\/]+$/, ""), branch: lines.map((line) => line.match(/^branch refs\/heads\/(.+)$/)?.[1].trim()).find(Boolean) ?? null }];
  });
}

/** The lists an import holds: sent as a file, or printed by a command the session ran. */
function listsIn(entries: SourceBundle["entries"], nodes: readonly ProposedNode<string>[]): Worktree[][] {
  const printed = nodes.flatMap(({ type, payload }) => {
    const output = isRec(payload.output) ? str(payload.output.text) : null;
    return type === "command" && output && /\bgit\b[^\n]*\bworktree\s+list\b[^\n]*--porcelain/.test(str(payload.command) ?? "") ? [output] : [];
  });
  const sent = entries.filter((entry) => !/\.jsonl?$/i.test(entry.name)).map(entryText);
  return [...sent, ...printed].map(worktreesIn).filter((list) => list.length > 0);
}

/** The copy a folder is in, as git listed it. Null when no list names the folder. */
function listedCopy(cwd: string | null, lists: readonly Worktree[][]): Pick<ProposedPlace, "repository" | "worktree" | "branch"> | null {
  const folder = (cwd ?? "").replace(/[\\/]+$/, "");
  if (!folder) return null;
  for (const list of lists) {
    // The deepest one: a worktree can stand inside the repository's own folder.
    const at = list.filter(({ path }) => folder === path || folder.startsWith(`${path}/`) || folder.startsWith(`${path}\\`)).sort((a, b) => b.path.length - a.path.length)[0];
    if (!at) continue;
    return { repository: named(foldersOf(list[0].path).pop()), ...(at === list[0] ? {} : { worktree: named(foldersOf(at.path).pop()) }), ...(at.branch ? { branch: named(at.branch) } : {}) };
  }
  return null;
}

/** The first and last of a record's times, as UTC. None when one does not say its zone: then nobody can say what it overlapped. */
export function clockOf(times: readonly (string | null)[]): Pick<ProposedPlace, "from" | "to"> {
  const given = times.filter((at): at is string => Boolean(at));
  if (given.length === 0 || given.some((at) => !/(?:Z|[+-]\d\d:?\d\d)$/i.test(at.trim()) || Number.isNaN(Date.parse(at)))) return {};
  const sorted = given.map((at) => new Date(at).toISOString()).sort();
  return { from: sorted[0], to: sorted[sorted.length - 1] };
}

/**
 * `repository`: the name its remote gives, when the record has one. A list of worktrees says which copy a folder is; without one, the
 * places the harnesses put them do. `lagging`: the log was sent by a hook, which may be ahead of it, so its last time is not its end.
 */
export function placeOf(said: { cwd: string | null; log?: string | null; branch?: string | null; agent?: string | null; launched_from?: string | null; repository?: string | null; times?: readonly (string | null)[]; bundle?: SourceBundle; nodes?: readonly ProposedNode<string>[] }): ProposedPlace | undefined {
  const listed = listedCopy(said.cwd, listsIn(said.bundle?.entries ?? [], said.nodes ?? []));
  const folder = listed ?? worktreeOf(said.cwd);
  const clock = clockOf(said.times ?? []);
  const place: ProposedPlace = said.bundle && isLagging(said.bundle) ? {} : clock;
  const put = (key: keyof ProposedPlace, value: string | null | undefined) => {
    const words = named(value);
    if (words) place[key] = words;
  };
  put("log", said.log);
  put("repository", named(said.repository) ?? folder.repository);
  put("worktree", folder.worktree);
  put("branch", named(said.branch) ?? listed?.branch);
  put("agent", said.agent);
  put("launched_from", said.launched_from);
  return Object.keys(place).length > 0 ? place : undefined;
}

/** A hook sends the log while the session is still being written to it, so its last messages may not be there yet. */
export const isLagging = (bundle: Pick<SourceBundle, "acquisition">): boolean => bundle.acquisition.method === "hook";
/** Says so once, for the person importing. */
export function noteLag(bundle: SourceBundle, draft: SessionDraft<string>): void {
  if (!isLagging(bundle)) return;
  noteLoss(draft.reading, "log_may_lag");
  draft.reading.grouping_doubts.push("A hook sent this log while the session was open: its last turn may not be complete.");
}

/** "typed-config" from git@github.com:mira/typed-config.git. */
export const remoteName = (url: string | null): string | null => url?.split(/[/:]/).filter(Boolean).pop()?.replace(/\.git$/, "") || null;

/** What sets a loop up, as `ProposedRepeat.defined_by` says it, or a file of the import not yet a piece. */
type Setup = { turn: number } | { entry: string };

/** What a session's record says started another turn, gathered as the log is walked. */
export class RepeatLog {
  #found = new Map<string, ProposedRepeat>();
  /** Prompts set to be sent again: by the harness's own loop or on a schedule. */
  #set: { by: "loop" | "schedule"; name: string; words: string; from: Setup | null }[] = [];
  #from = new Map<ProposedRepeat, Setup>();

  /** Another turn was started in the step at `turn`. One before the first prompt has no step to stand in. */
  turn(by: ProposedRepeat["by"], name: string | null, turn: number | null): ProposedRepeat | null {
    if (turn === null) return null;
    const key = `${by}:${name ?? ""}`;
    const held = this.#found.get(key) ?? { by, name, turns: [], times: 0 };
    held.times += 1;
    if (!held.turns.includes(turn)) held.turns.push(turn);
    this.#found.set(key, held);
    return held;
  }

  /** The harness was told to send these words again, in the step at a turn or by a file of the import. */
  set(by: "loop" | "schedule", name: string, words: string | null | undefined, from: Setup | null): void {
    if (words?.trim()) this.#set.push({ by, name, words: words.trim(), from });
  }

  /** Counts a message that is, word for word, one set to be sent again. */
  sent(text: string, turn: number | null): boolean {
    const found = this.#set.find(({ words }) => words === text.trim());
    const held = found ? this.turn(found.by, found.name, turn) : null;
    if (held && found?.from && !this.#from.has(held)) this.#from.set(held, found.from);
    return Boolean(found);
  }

  /** The tasks a harness keeps on a schedule, from the file it keeps them in. */
  scheduled(entries: SourceBundle["entries"]): void {
    for (const entry of entries.filter(({ name }) => /(^|\/)scheduled_tasks\.json$/.test(name))) {
      const root = jsonOf(entryText(entry));
      for (const task of Array.isArray(root?.tasks) ? root.tasks.filter(isRec) : []) {
        if (task.recurring !== false) this.set("schedule", "scheduled_tasks.json", str(task.prompt), { entry: entry.name });
      }
    }
  }

  /**
   * What went round, each with what set it up: the newest version of a settings file or script the session had by then, or else the one sent
   * with the log. A file sent with it that defines one of them becomes a piece of the session.
   */
  found(draft: SessionDraft<string>, bundle: SourceBundle): ProposedRepeat[] {
    const own = new Set(bundle.selected);
    const entries = bundle.entries.filter((entry) => !own.has(entry.name));
    for (const { name, text } of scriptsIn(entries.map((entry) => ({ name: entry.name, text: () => entryText(entry) })), draft.nodes)) {
      const sent = promptsOfScript(text);
      for (const event of draft.events) if (sent.includes(event.payload.text.trim())) this.turn("script", foldersOf(name).pop() ?? name, event.source_ref.index);
    }
    return [...this.#found.values()].map((repeat) => {
      const from = this.#from.get(repeat);
      if (from && "turn" in from) return { ...repeat, defined_by: from };
      const holds = (name: string, text: string): boolean =>
        from ? "entry" in from && name === from.entry : repeat.by === "hook" ? hooksOf(text).includes(repeat.name ?? "") : repeat.by === "script" && foldersOf(name).pop() === repeat.name;
      const last = Math.max(...repeat.turns);
      const written = draft.nodes.filter(({ type, payload, source_ref }) => type === "code" && source_ref.index <= last && !(isRec(payload.completeness) && payload.completeness.unknown) && holds(str(payload.filename) ?? "", str(payload.source) ?? "")).pop();
      if (written) return { ...repeat, defined_by: { piece: written.local_id } };
      const entry = entries.find((one) => !/\.jsonl$/i.test(one.name) && holds(one.name, entryText(one)));
      if (!entry) return repeat;
      const held = draft.nodes.find((node) => node.type === "code" && node.source_ref.entry === entry.name);
      const piece = held?.local_id ?? draft.within(null, () => draft.code({ path: entry.name, source: entryText(entry), tool: "sent with the log", at: null, ref: { entry: entry.name } }));
      return { ...repeat, defined_by: { piece } };
    });
  }
}

function jsonOf(text: string): Rec | null {
  if (!/^\s*\{/.test(text)) return null;
  try {
    const root: unknown = JSON.parse(text);
    return isRec(root) ? root : null;
  } catch {
    return null;
  }
}

/** The events a settings file starts something at. Read, never run. */
export function hooksOf(text: string): string[] {
  const root = jsonOf(text);
  return root && isRec(root.hooks) ? Object.entries(root.hooks).filter(([, set]) => Array.isArray(set) && set.length > 0).map(([event]) => event) : [];
}

const SCRIPT = /\.(?:sh|bash|zsh)$/i;

/** The prompts a shell script sends to a harness from inside a loop, word for word. */
export function promptsOfScript(text: string): string[] {
  if (!/^\s*(?:while|until|for)\b/m.test(text)) return [];
  return [...text.matchAll(/\b(?:claude|codex\s+exec)\b[^\n"']*(["'])((?:\\.|(?!\1)[^\\])+)\1/g)].map((found) => found[2].trim());
}

/** The scripts an import holds: the ones sent with it, and the ones it wrote. */
export function scriptsIn(entries: readonly { name: string; text: () => string }[], nodes: readonly ProposedNode<string>[]): { name: string; text: string }[] {
  const written = nodes.flatMap((node) => {
    const { filename, source } = node.payload as { filename?: unknown; source?: unknown };
    return node.type === "code" && typeof filename === "string" && typeof source === "string" && SCRIPT.test(filename) ? [{ name: filename, text: source }] : [];
  });
  return [...entries.filter((entry) => SCRIPT.test(entry.name)).map((entry) => ({ name: entry.name, text: entry.text() })), ...written];
}

/** The agents each step started, by the setup its call named. */
export class StartLog {
  #found = new Map<string, ProposedStart>();
  /** The steps a plan was written in, so far. */
  #planned = new Set<number>();

  plan(turn: number | null): void {
    if (turn !== null) this.#planned.add(turn);
  }

  add(turn: number | null, setup: string | null): void {
    if (turn === null) return;
    const name = named(setup) ?? null;
    const key = `${turn}:${name ?? ""}`;
    const held = this.#found.get(key);
    const start = held ?? { turn, setup: name, agents: 0 };
    start.agents += 1;
    if (this.#planned.has(turn)) start.after_plan = (start.after_plan ?? 0) + 1;
    this.#found.set(key, start);
  }

  found(): ProposedStart[] {
    return [...this.#found.values()];
  }
}
