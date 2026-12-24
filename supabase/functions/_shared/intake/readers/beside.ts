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

/** The first and last of a record's times, as UTC. None when one does not say its zone: then nobody can say what it overlapped. */
export function clockOf(times: readonly (string | null)[]): Pick<ProposedPlace, "from" | "to"> {
  const given = times.filter((at): at is string => Boolean(at));
  if (given.length === 0 || given.some((at) => !/(?:Z|[+-]\d\d:?\d\d)$/i.test(at.trim()) || Number.isNaN(Date.parse(at)))) return {};
  const sorted = given.map((at) => new Date(at).toISOString()).sort();
  return { from: sorted[0], to: sorted[sorted.length - 1] };
}

/** `repository`: the name its remote gives, when the record has one. */
export function placeOf(said: { cwd: string | null; log?: string | null; branch?: string | null; launched_from?: string | null; repository?: string | null; times?: readonly (string | null)[] }): ProposedPlace | undefined {
  const folder = worktreeOf(said.cwd);
  const place: ProposedPlace = clockOf(said.times ?? []);
  const put = (key: keyof ProposedPlace, value: string | null | undefined) => {
    const words = named(value);
    if (words) place[key] = words;
  };
  put("log", said.log);
  put("repository", named(said.repository) ?? folder.repository);
  put("worktree", folder.worktree);
  put("branch", said.branch);
  put("launched_from", said.launched_from);
  return Object.keys(place).length > 0 ? place : undefined;
}

/** "typed-config" from git@github.com:mira/typed-config.git. */
export const remoteName = (url: string | null): string | null => url?.split(/[/:]/).filter(Boolean).pop()?.replace(/\.git$/, "") || null;

/** What a session's record says started another turn, gathered as the log is walked. */
export class RepeatLog {
  #found = new Map<string, ProposedRepeat>();
  /** Prompts set to be sent again: by the harness's own loop or on a schedule. */
  #set: { by: "loop" | "schedule"; name: string; words: string }[] = [];

  /** Another turn was started in the step at `turn`. One before the first prompt has no step to stand in. */
  turn(by: ProposedRepeat["by"], name: string | null, turn: number | null): void {
    if (turn === null) return;
    const key = `${by}:${name ?? ""}`;
    const held = this.#found.get(key) ?? { by, name, turns: [], times: 0 };
    held.times += 1;
    if (!held.turns.includes(turn)) held.turns.push(turn);
    this.#found.set(key, held);
  }

  /** The harness was told to send these words again. */
  set(by: "loop" | "schedule", name: string, words: string | null | undefined): void {
    if (words?.trim()) this.#set.push({ by, name, words: words.trim() });
  }

  /** Counts a message that is, word for word, one set to be sent again. */
  sent(text: string, turn: number | null): boolean {
    const found = this.#set.find(({ words }) => words === text.trim());
    if (found) this.turn(found.by, found.name, turn);
    return Boolean(found);
  }

  /** What went round, with the scripts the import holds that sent a prompt of it in a loop of their own. */
  found(events: readonly ProposedEvent<string, "prompt">[], scripts: readonly { name: string; text: string }[]): ProposedRepeat[] {
    for (const { name, text } of scripts) {
      const sent = promptsOfScript(text);
      for (const event of events) if (sent.includes(event.payload.text.trim())) this.turn("script", foldersOf(name).pop() ?? name, event.source_ref.index);
    }
    return [...this.#found.values()];
  }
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

  add(turn: number | null, setup: string | null): void {
    if (turn === null) return;
    const name = named(setup) ?? null;
    const key = `${turn}:${name ?? ""}`;
    const held = this.#found.get(key);
    if (held) held.agents += 1;
    else this.#found.set(key, { turn, setup: name, agents: 1 });
  }

  found(): ProposedStart[] {
    return [...this.#found.values()];
  }
}
