/**
 * TR-08 (tile rule Decision 9): a Check and the commands it was tried with. The link is stored once, on the Check
 * (`payload.tried_with: [node id]`), and read here and nowhere else; a command's "Listed in" is worked out from it. A link says a
 * command was used to try the Check and nothing about how the work went: a command shows how it ended, as a fact. PURE.
 *
 * Two keys stand beside the list. `tried_with_proposed` is true while the links came from an import and the builder has not said yes:
 * only the builder sees those. `tried_with_removed` counts the linked commands that were deleted since the builder last changed the list.
 */

import type { CommandFacts } from "./commandFacts";
import type { SessionGroup, Step } from "./graph";

export interface Tried {
  /** The commands, by node id, in the order they were linked. */
  ids: string[];
  /** An import named them and the builder has not confirmed them. */
  proposed: boolean;
  /** How many linked commands were deleted. */
  removed: number;
}

export const TRIED_COPY = {
  title: "How it was tried",
  add: "Add a command",
  find: "Find a command",
  linked: "Linked by the builder. Each command shows this Check under Listed in.",
  none: "No command is linked to this Check.",
  noCommands: "This build has no commands to link.",
  proposed: "An import linked these. Readers see them once you keep them.",
  keep: "Keep these links",
  removed: (n: number) => (n === 1 ? "A command linked here was deleted from the build." : `${n} commands linked here were deleted from the build.`),
  remove: (name: string) => `Remove ${name} from this Check`,
  note: (name: string) => `Note on ${name}`,
  notePlaceholder: "Note, if it helps: before the fix",
  with: (numbers: readonly string[]) => `Tried with ${numbers.length > 1 ? `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}` : numbers[0]}`,
  withMany: (n: number) => `Tried with ${n} commands`,
  addToCheck: "Add to a Check",
  findCheck: "Find a Check",
} as const;

/** The longest note on a command: one line under it. */
export const COMMAND_NOTE_MAX = 200;
/** How many commands one Check can list. */
export const TRIED_MAX = 50;
/** Past this many, a tile's foot counts them. */
const NAMED_AT_FOOT = 3;

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** What a Check says it was tried with; null when it says nothing. */
export function triedWithOf(payload: unknown): Tried | null {
  if (!isRecord(payload)) return null;
  const ids = Array.isArray(payload.tried_with) ? [...new Set(payload.tried_with.filter((id): id is string => typeof id === "string" && id.length > 0))].slice(0, TRIED_MAX) : [];
  const removed = typeof payload.tried_with_removed === "number" && Number.isInteger(payload.tried_with_removed) && payload.tried_with_removed > 0 ? payload.tried_with_removed : 0;
  return ids.length > 0 || removed > 0 ? { ids, proposed: ids.length > 0 && payload.tried_with_proposed === true, removed } : null;
}

/** The payload with this list, as the builder made it: the links are confirmed, and a deletion they have now seen is no longer said. */
export function withTried<P extends Record<string, unknown>>(payload: P, ids: readonly string[]): P {
  const { tried_with: _list, tried_with_proposed: _proposed, tried_with_removed: _removed, ...rest } = payload;
  const kept = [...new Set(ids)].slice(0, TRIED_MAX);
  return { ...rest, ...(kept.length > 0 ? { tried_with: kept } : null) } as unknown as P;
}

/** The payload once these nodes are gone: they come off the list and are counted. The same object when it named none of them. */
export function withoutTried<P extends Record<string, unknown>>(payload: P, gone: ReadonlySet<string>): P {
  const tried = triedWithOf(payload);
  const left = tried?.ids.filter((id) => !gone.has(id)) ?? [];
  if (!tried || left.length === tried.ids.length) return payload;
  // A link nobody confirmed was never on the Check: nothing is said of it.
  const removed = tried.removed + (tried.proposed ? 0 : tried.ids.length - left.length);
  return { ...withTried(payload, left), ...(tried.proposed && left.length > 0 ? { tried_with_proposed: true } : null), ...(removed > 0 ? { tried_with_removed: removed } : null) };
}

/** A command as a Check's window and the picker list it. */
export interface CommandRow {
  id: string;
  number: string;
  line: string;
  /** "Exit code 1". */
  end: string;
  note: string | null;
}

const everyStep = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...everyStep(step.children), ...everyStep(step.sentWith ?? [])]);

const noteOf = (step: Step, facts: CommandFacts): string | null => facts.note ?? (step.kind === "manual" && step.text.trim() && step.text.trim() !== facts.line ? step.text.trim() : null);

type Outputs = Readonly<Record<string, readonly { id: string; number: string; step?: Step }[]>>;

/** Every command of the build, newest first: by the day of its session, then from the foot of the List up. */
export function commandsOf(steps: readonly Step[], outputs: Outputs | undefined, groups: readonly Pick<SessionGroup, "stepNumbers" | "startedAt">[] = []): CommandRow[] {
  const drawn = steps.flatMap((top) => {
    const day = groups.find((group) => group.stepNumbers.includes(top.number))?.startedAt ?? "";
    return everyStep([top]).flatMap((step) => [step, ...(outputs?.[step.id] ?? []).flatMap((piece) => (piece.step ? [piece.step] : []))].map((step) => ({ step, day })));
  });
  return drawn
    .flatMap(({ step, day }) => (step.command ? [{ day, row: { id: step.id, number: step.number, line: step.command.line, end: step.command.end, note: noteOf(step, step.command) } }] : []))
    .reverse()
    .sort((a, b) => (a.day && b.day && a.day !== b.day ? (a.day < b.day ? 1 : -1) : 0))
    .map(({ row }) => row);
}

export interface TriedView {
  rows: CommandRow[];
  proposed: boolean;
  /** Linked commands that are no longer in the build. */
  removed: number;
}

/** What a Check's window shows. A link an import proposed shows to the builder alone until it is kept. */
export function triedViewOf(tried: Tried | null | undefined, commands: readonly CommandRow[], maker: boolean): TriedView {
  if (!tried || (tried.proposed && !maker)) return { rows: [], proposed: false, removed: tried?.removed ?? 0 };
  const rows = tried.ids.flatMap((id) => commands.filter((command) => command.id === id));
  return { rows, proposed: tried.proposed, removed: tried.removed + (tried.ids.length - rows.length) };
}

/** "Exit code 1 · before the fix". */
export const commandRowLine = (row: CommandRow): string => [row.end, row.note].filter(Boolean).join(" · ");

/** "Tried with 5.4 and 5.5", at the foot of a Check's tile; null with none, or while the builder has not kept them. */
export function triedLineOf(tried: Tried | null | undefined, numberOf: ((id: string) => number | string | undefined) | undefined): string | null {
  if (!tried || tried.proposed) return null;
  const numbers = tried.ids.map((id) => numberOf?.(id)).filter((n): n is number | string => n !== undefined && n !== "").map(String);
  if (numbers.length === 0) return null;
  return numbers.length > NAMED_AT_FOOT ? TRIED_COPY.withMany(numbers.length) : TRIED_COPY.with(numbers);
}

/** The Checks that list a command, for its "Listed in". A proposed link counts for the builder alone. */
export const listedIn = (steps: readonly Step[], id: string, maker = false): Step[] =>
  everyStep(steps).filter((step) => step.check?.tried?.ids.includes(id) && (maker || !step.check.tried.proposed));

/** The Checks a command can be added to. */
export const checksToAdd = (steps: readonly Step[], id: string): Step[] => everyStep(steps).filter((step) => step.kind === "check" && !step.check?.tried?.ids.includes(id));
