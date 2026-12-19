// LC-00: what the screen already says, so a line that repeats it can be left out (LC series, rule R1).
//
// A container (a session header, a step tile, a step window, a map tile, a map visualiser session box) provides the facts it
// visibly draws. A line reads them to decide whether it is a repeat. Nothing here removes a line: LC-00 only wires the context
// and the dev check (`?said=1`); LC-01 to LC-08 take the lines out, each by asking `repeats(said, line)`.
//
// PURE apart from the context itself. `tileLines.ts`, `sessionFacts.ts` and `readerFacts.ts` take `said: SaidAbove` as an
// argument, so they stay testable without React. R2 holds: a fact is provided only where it is drawn, so a line stays wherever
// nothing on that screen says it.

import { createContext, createElement, useContext, useEffect, useMemo, type ReactNode } from "react";

/** The facts a container already shows. A key is absent when the container does not draw it. */
export interface SaidAbove {
  /** The harness's name, "Claude Code". */
  harness?: string;
  /** The model's name, as the session header draws it. */
  model?: string;
  /** The session's date, as drawn ("6 Oct 2026" or "6 Oct"). */
  date?: string;
  /** The step's number, "4", or an item's "4.2" (the number of the step it sits in is the first part). */
  stepNumber?: string;
  /** The step's title, when it is drawn. */
  stepTitle?: string;
  /** The session's title, when its header is drawn. */
  sessionTitle?: string;
  /** LC-04 (Decision 5): how many steps the session whose head is drawn holds. A step's title repeats the session's only when it is the one step. */
  sessionSteps?: number;
  /** LC-04: the tile's kind line as drawn, "Tool · MCP server". A body line that says one of its parts again repeats it. */
  kindLine?: string;
  /** LC-04: an agent's prompts (its 3.1 Instructions and the rest) are listed inside it, right there. */
  promptsListed?: boolean;
  /** LC-04: the text of an agent's Instructions item, when that item is drawn inside it. */
  instructionsShown?: string;
  /** Every line of the code is on screen. */
  codeShownInFull?: boolean;
  /** The prompt's response is on screen. */
  responseShown?: boolean;
  /** A "since 2 Nov" line is on screen: it says the date a check last ran. */
  sinceShown?: boolean;
  /** LC-02: the outputs of the steps in this container are drawn beside their tiles, so a count of them is a repeat. */
  outputsShown?: boolean;
  /** How many comments a heading or line in this window already counts. */
  commentCountShown?: number;
}

/** What the container does not say. */
export const NOTHING_SAID: SaidAbove = Object.freeze({});

/** A child's facts on top of its parent's: what the child draws wins, what it does not draw stays as the parent said it. */
export function mergeSaid(parent: SaidAbove, own: SaidAbove | undefined): SaidAbove {
  if (!own) return parent;
  const out: SaidAbove = { ...parent };
  for (const key of Object.keys(own) as (keyof SaidAbove)[]) {
    const value = own[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

/** Every line R1 can leave out, by the fact that says it. The inventory (`design/audits/lc/lc-00-before.md`) lists where each is drawn. */
export type SaidLine =
  /** "Generated with Claude Code" under a session headed Claude Code. */
  | { kind: "generatedWith"; harness: string }
  /** "Sent from · A harness · Claude Code", where the place line and heading name the harness. */
  | { kind: "sentFrom"; harness: string }
  /** "Part of Step 1" on an item inside Step 1. */
  | { kind: "partOf"; stepNumber: string }
  /** "Output" on the output item inside its own step (R1: the group heading says it). */
  | { kind: "outputItem"; stepNumber: string }
  /** "Last used 2 Nov 2026" under "since 2 Nov". */
  | { kind: "lastUsed" }
  /** "8 lines" over code shown in full. */
  | { kind: "codeLines" }
  /** A "What it built" chip when the Response line is on screen. */
  | { kind: "whatItBuilt" }
  /** A step title equal to its one-step session's title. */
  | { kind: "stepTitle"; title: string }
  /** LC-04: "MCP server" under "Tool · MCP server": a kind word the kind line already says. */
  | { kind: "kindLabel"; label: string }
  /** LC-04: "1 prompt" under an agent whose prompts are listed inside it. */
  | { kind: "promptCount" }
  /** LC-04: an agent's own line of instructions when its Instructions item shows the same words. */
  | { kind: "agentNote"; text: string }
  /** "3 comments" a second time in one window. */
  | { kind: "commentCount"; n: number }
  /** A model repeated on a line under a header that names it. */
  | { kind: "model"; model: string }
  /** A date repeated under a header that draws it. */
  | { kind: "date"; date: string };

const same = (a: string | undefined, b: string): boolean => a !== undefined && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Words as the eye reads them: runs of white space are one space, case does not count. */
const words = (value: string): string => value.replace(/\s+/g, " ").trim().toLowerCase();

/** The step an item belongs to: "4" for "4.2" and for "4". */
const stepOf = (number: string): string => number.split(".")[0] ?? number;

/** Does the screen already say this line? True: R1 leaves it out. False: R2, it stays. */
export function repeats(said: SaidAbove, line: SaidLine): boolean {
  switch (line.kind) {
    case "generatedWith":
    case "sentFrom":
      return same(said.harness, line.harness);
    case "partOf":
      return said.stepNumber !== undefined && stepOf(said.stepNumber) === stepOf(line.stepNumber);
    case "outputItem":
      return said.stepNumber !== undefined && stepOf(said.stepNumber) === stepOf(line.stepNumber);
    case "lastUsed":
      return said.sinceShown === true;
    case "codeLines":
      return said.codeShownInFull === true;
    case "whatItBuilt":
      return said.responseShown === true;
    case "stepTitle":
      return said.sessionSteps === 1 && same(said.sessionTitle, line.title);
    case "kindLabel":
      return said.kindLine !== undefined && line.label.trim() !== "" && said.kindLine.split(" · ").slice(1).some((part) => same(part, line.label));
    case "promptCount":
      return said.promptsListed === true;
    case "agentNote":
      return said.instructionsShown !== undefined && words(line.text) !== "" && words(said.instructionsShown).startsWith(words(line.text));
    case "commentCount":
      return said.commentCountShown !== undefined && said.commentCountShown === line.n;
    case "model":
      return same(said.model, line.model);
    case "date":
      return same(said.date, line.date);
  }
}

/** The names the dev check puts on a line, by kind: `data-said` carries it so a picture says which rule outlined what. */
export const SAID_RULE: Record<SaidLine["kind"], string> = {
  generatedWith: "R1",
  sentFrom: "R1",
  partOf: "R1",
  outputItem: "R1",
  lastUsed: "R1",
  codeLines: "R1",
  whatItBuilt: "R1",
  stepTitle: "R1",
  kindLabel: "R1",
  promptCount: "R1",
  agentNote: "R1",
  commentCount: "R1",
  model: "R1",
  date: "R1",
};

/**
 * `?said=1` on a dev page: outline every line that R1 would leave out. Read once per call, so a test can set the search first.
 * LC-08: the dev build only. A build that ships reads the flag as off whatever the address says, so no line it draws carries
 * `data-said`.
 */
export function saidCheckOn(search: string = typeof window === "undefined" ? "" : window.location.search, dev: boolean = import.meta.env.DEV): boolean {
  return dev && /[?&]said=1(&|$)/.test(search);
}

/**
 * The attributes a line spreads onto its element. With the check off, nothing: the line draws exactly as it did. With it on and the
 * line a repeat, `data-said` names the kind and a stylesheet (`SAID_CHECK_CSS`) outlines it.
 */
export function saidProps(said: SaidAbove, line: SaidLine, on: boolean = saidCheckOn()): { "data-said"?: SaidLine["kind"] } {
  return on && repeats(said, line) ? { "data-said": line.kind } : {};
}

/** The dev check's outline: a red dashed outline like the reference pictures' (`design/reference/language/source/shoot.cjs`), from the breakage token. Dev pages only. */
export const SAID_CHECK_CSS = "[data-said]{outline:2px dashed var(--cat-breakage)!important;outline-offset:2px;border-radius:4px;background-color:color-mix(in srgb,var(--cat-breakage) 14%,transparent)!important}";

const SaidAboveContext = createContext<SaidAbove>(NOTHING_SAID);

/** A container's facts, merged with what its parent already provides. */
export function SaidAboveProvider({ said, children }: { said: SaidAbove; children: ReactNode }) {
  const parent = useContext(SaidAboveContext);
  const key = JSON.stringify(said);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the facts' value, so an equal object does not change the context.
  const merged = useMemo(() => mergeSaid(parent, said), [parent, key]);
  return createElement(SaidAboveContext.Provider, { value: merged }, children);
}

/** What the screen around this line already says. Outside any container: nothing, so nothing is left out (R2). */
export function useSaidAbove(): SaidAbove {
  return useContext(SaidAboveContext);
}

/**
 * Dev pages only: with `?said=1`, adds the outline's stylesheet to the page. Without the flag, or outside the dev server, it does
 * nothing, so no page that ships is touched.
 */
export function useSaidCheck(): void {
  useEffect(() => {
    if (!saidCheckOn()) return;
    const style = document.createElement("style");
    style.id = "said-check";
    style.textContent = SAID_CHECK_CSS;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
}
