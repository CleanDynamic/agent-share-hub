// TR-01: one card layout for every kind (design/reference/tile-rule/README.md, "The card, for every kind").
//
// Every tile reads the same five parts, worked out here and nowhere else: the eyebrow (the kind and at most two short facts), the
// title (the piece's name, or a prompt's first line when it has none), the body (a short sample, never the title again), the
// footer (one line of facts) and the one Open link named for the kind. The composer's List, the build page, the map and the
// phone all draw the List's cards, and every card reads its parts from `cardLayoutOf`. PURE.

import { KIND_NAME, plainPreview, stepTitle, type Step } from "./graph";
import { footerFactsOf, typeLineOf } from "./tileLines";
import type { SaidAbove } from "./saidAbove";

export const CARD_LAYOUT_COPY = {
  /** "Open code", "Open check", "Open manual step": the kind's name, lower case after the first word; "GitHub" keeps its capital. */
  open: (kind: string) => `Open ${/^GitHub/.test(kind) ? kind : kind.charAt(0).toLowerCase() + kind.slice(1)}`,
  /** The eyebrow of code that sits inside a step: its place says where it came from, so no "Made by" or "Sent with". */
  codeInside: "Code",
} as const;

/** How many facts an eyebrow may hold after the kind. */
export const EYEBROW_FACTS = 2;
/** How many lines of a prompt the body shows after its first. */
export const PROMPT_BODY_LINES = 2;

export interface CardLayout {
  /** The kind and at most two short facts: "Code · TypeScript · 84 lines". */
  eyebrow: string;
  /** The name, or a prompt's first line when it has no title. */
  title: string;
  /** A short sample of the content, never the title again. Empty: no body box. Filled for prompts; other kinds keep their own body. */
  body: string[];
  /** One line of facts. */
  footer: string[];
  /** The one Open link, named for the kind; null where nothing opens from the footer (a prompt, F17). */
  open: string | null;
}

/** The kind and at most two facts after it. */
export function eyebrowOf(line: string): string {
  const [kind, ...facts] = line.split(" · ");
  return [kind, ...facts.slice(0, EYEBROW_FACTS)].join(" · ");
}

/** A prompt's lines as plain words, blank lines and code fences left out. */
export function promptLinesOf(textValue: string): string[] {
  return textValue
    .split(/\r?\n/)
    .filter((line) => !/^[ \t]*`{3,}/.test(line))
    .map((line) => plainPreview(line))
    .filter((line) => line !== "");
}

/** Two strings say the same, ignoring case, spaces and a closing full stop or colon. */
const same = (a: string, b: string): boolean => {
  const norm = (value: string) => value.toLowerCase().replace(/\s+/g, " ").replace(/[.:…]+$/, "").trim();
  return norm(a) === norm(b);
};

/** Whether a prompt's title is its own first line: a prompt with no title, or one whose title its first line repeats. */
function titleIsFirstLine(step: Pick<Step, "title" | "text">, lines: readonly string[]): boolean {
  if (lines.length === 0) return false;
  return step.title === null || same(step.title, lines[0]);
}

/**
 * A prompt's title and body. Its title is its own, else its first line. Its body is never the title again: a prompt whose one line
 * is its title has no body, a longer one shows the lines after the first, `PROMPT_BODY_LINES` at most (`all` keeps every one, for
 * a step shown in full). A titled prompt whose text does not start with its title shows its first lines.
 */
export function promptCardOf(step: Pick<Step, "title" | "defaultTitle" | "text">, { all = false }: { all?: boolean } = {}): { title: string; body: string[]; titleIsFirstLine: boolean } {
  const lines = promptLinesOf(step.text);
  const first = titleIsFirstLine(step, lines);
  const title = step.title ?? (lines[0] || step.defaultTitle);
  const rest = first ? lines.slice(1) : lines;
  return { title, body: all ? rest : rest.slice(0, PROMPT_BODY_LINES), titleIsFirstLine: first };
}

/**
 * A prompt shown in full (BP-04): its text as written, with its line breaks, less the first line when the title already says it.
 * Empty when nothing is left.
 */
export function fullBodyOf(textValue: string, titleIsFirst: boolean): string[] {
  if (!titleIsFirst) return textValue.trim() ? [textValue] : [];
  const lines = textValue.split(/\r?\n/);
  const at = lines.findIndex((line) => plainPreview(line) !== "");
  const rest = lines.slice(at + 1).join("\n").replace(/^\s*\n/, "").trimEnd();
  return rest.trim() ? [rest] : [];
}

/** The kind's name as its Open link says it: null for a prompt, which has no footer link (F17, D8); a Summary keeps "Open prompt". */
function openKind(step: Step): string | null {
  // TR-03: a piece a step brought back is called what its line calls it: "Open plan", "Open command", "Open code".
  if (step.madeLine) return step.madeLine.split(" · ")[0];
  if (step.kind === "prompt") return step.summary ? KIND_NAME.prompt : null;
  // TR-05: a manual step whose person ran a command opens as a command does.
  if (step.command) return KIND_NAME.command;
  return KIND_NAME[step.kind] ?? null;
}

/** The eyebrow, before the cap: the type line, except that code inside a step does not say where it came from (its place says it). */
function eyebrowLine(step: Step, routed: boolean): string {
  // TR-03: its own line says its kind and two facts; a file's says what sort of file it is, when that is known.
  if (step.madeLine && !(step.kind === "file" && step.madeLine === KIND_NAME.file)) return step.madeLine;
  // AG-07: the line under the title says what an agent ran in and on, and how a team worked together.
  if (routed && step.kind === "agent") return typeLineOf({ ...step, model: null });
  if (routed && step.kind === "team") return typeLineOf({ ...step, pattern: undefined });
  if (step.kind === "code") {
    const role = step.codeView?.role ?? (step.inside ? "sent" : "prompt");
    if (role === "made" || role === "sent") return CARD_LAYOUT_COPY.codeInside;
  }
  return typeLineOf(step);
}

/** The five parts of a tile, for any step. `numberOf` and `said` are `footerFactsOf`'s. */
export function cardLayoutOf(step: Step, options: { numberOf?: (id: string) => number | string | undefined; said?: SaidAbove; words?: boolean; all?: boolean; /** The tile draws the line under its title (`RouteLine`): not on the map. */ routed?: boolean } = {}): CardLayout {
  const kind = openKind(step);
  const prompt = step.kind === "prompt" && !step.summary ? promptCardOf(step, { all: options.all }) : null;
  return {
    eyebrow: eyebrowOf(eyebrowLine(step, options.routed === true)),
    title: prompt ? prompt.title : stepTitle(step),
    body: prompt ? prompt.body : [],
    footer: footerFactsOf(step, options.numberOf, { words: options.words, said: options.said, routed: options.routed }),
    open: kind ? CARD_LAYOUT_COPY.open(kind) : null,
  };
}
