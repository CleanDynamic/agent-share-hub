// TR-01: one card layout for every kind (design/reference/tile-rule/README.md, "The card, for every kind").
//
// Every tile reads the same five parts, worked out here and nowhere else: the eyebrow (the kind and at most two short facts), the
// title (the piece's name, or a prompt's first line when it has none), the body (a short sample, never the title again), the
// footer (one line of facts) and the one Open link named for the kind. The composer's List, the build page, the map and the
// phone all draw the List's cards, and every card reads its parts from `cardLayoutOf`. PURE.

import { KIND_NAME, plainPreview, stepTitle, type Step } from "./graph";
import { footerFactsOf, typeLineOf } from "./tileLines";
import type { SaidAbove } from "./saidAbove";
import { COMMAND_OUTPUT_LINES, commandFooterOf } from "./commandFacts";
import { LANGUAGE_LABEL } from "./codeReader";

export const CARD_LAYOUT_COPY = {
  /** "Open code", "Open check", "Open manual step": the kind's name, lower case after the first word; "GitHub" keeps its capital. */
  open: (kind: string) => `Open ${/^GitHub/.test(kind) ? kind : kind.charAt(0).toLowerCase() + kind.slice(1)}`,
  /** The eyebrow of code that sits inside a step: its place says where it came from, so no "Made by" or "Sent with". */
  codeInside: "Code",
  lines: (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`,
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
  /** A short sample of the content, never the title again. Empty: no body box. Filled for prompts and for code, texts and commands inside a step; other kinds keep their own body. */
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
  if (step.kind === "prompt") return step.summary ? KIND_NAME.prompt : null;
  return KIND_NAME[step.kind] ?? null;
}

/** The eyebrow, before the cap: the type line, except that code inside a step does not say where it came from (its place says it). */
function eyebrowLine(step: Step, routed: boolean): string {
  // AG-07: the line under the title says what an agent ran in and on, and how a team worked together.
  if (routed && step.kind === "agent") return typeLineOf({ ...step, model: null });
  if (routed && step.kind === "team") return typeLineOf({ ...step, pattern: undefined });
  if (step.kind === "code") {
    const role = step.codeView?.role ?? (step.inside ? "sent" : "prompt");
    // TR-02 (the card table): "Code · TypeScript · 84 lines". Code that is not shared has no length to give.
    if (role === "made" || role === "sent") {
      const lines = step.codeView?.notShared ? 0 : codeLinesOf(step.text).length;
      return [CARD_LAYOUT_COPY.codeInside, step.language && step.language !== "other" ? (LANGUAGE_LABEL[step.language] ?? step.language) : null, lines > 0 ? CARD_LAYOUT_COPY.lines(lines) : null].filter(Boolean).join(" · ");
    }
  }
  if (step.kind === "command") return [KIND_NAME.command, step.command?.harness].filter(Boolean).join(" · ");
  if (step.kind === "text") return KIND_NAME.text;
  return typeLineOf(step);
}

/** The lines of a piece of code, its last empty ones left out; none for code with no text. */
const codeLinesOf = (value: string): string[] => (value.trim() ? value.replace(/(\r?\n)+$/, "").split(/\r?\n/) : []);

/** TR-02: how many lines of code a piece inside a step shows. */
export const CODE_BODY_LINES = 3;

/**
 * The sample a piece inside a step shows, never its title again: three lines of code, a text's first two lines after its heading, two
 * lines of a command's output when it printed something. A command's body is TR-05's to choose better; here it is the end of the output,
 * where a run says how it went.
 */
function insideBodyOf(step: Step, all: boolean): string[] {
  if (step.kind === "code") return step.codeView?.notShared ? [] : codeLinesOf(step.text).slice(0, all ? undefined : CODE_BODY_LINES);
  if (step.kind === "text") {
    const lines = promptLinesOf(step.text);
    const rest = lines.length > 0 && same(lines[0], stepTitle(step)) ? lines.slice(1) : lines;
    return all ? rest : rest.slice(0, PROMPT_BODY_LINES);
  }
  if (step.kind === "command") {
    const lines = (step.command?.output ?? "").split(/\r?\n/).filter((line) => line.trim() !== "");
    return all ? lines : lines.slice(-COMMAND_OUTPUT_LINES);
  }
  return [];
}

/** The five parts of a tile, for any step. `numberOf` and `said` are `footerFactsOf`'s. */
export function cardLayoutOf(step: Step, options: { numberOf?: (id: string) => number | string | undefined; said?: SaidAbove; words?: boolean; all?: boolean; /** The tile draws the line under its title (`RouteLine`): not on the map. */ routed?: boolean } = {}): CardLayout {
  const kind = openKind(step);
  const prompt = step.kind === "prompt" && !step.summary ? promptCardOf(step, { all: options.all }) : null;
  return {
    eyebrow: eyebrowOf(eyebrowLine(step, options.routed === true)),
    title: prompt ? prompt.title : stepTitle(step),
    body: prompt ? prompt.body : step.inside ? insideBodyOf(step, options.all === true) : [],
    footer: step.command ? commandFooterOf(step.command) : footerFactsOf(step, options.numberOf, { words: options.words, said: options.said, routed: options.routed }),
    open: kind ? CARD_LAYOUT_COPY.open(kind) : null,
  };
}
