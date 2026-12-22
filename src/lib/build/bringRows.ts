/* TR-04 Part 3: "Before you send it", one row per piece a reader must bring to a step. PURE: the reader's steps in, rows out, worked
   out from the inputs each time it is drawn, so a row's numbers are always the build's as it is now. */

import type { ReaderStep } from "./readerSteps";

/** What the reader does with it: words are pasted, a file or code is attached, a tool is connected. */
export type BringVerb = "paste" | "attach" | "connect";

export const BRING_COPY = {
  verb: { paste: "Paste", attach: "Attach", connect: "Connect" } satisfies Record<BringVerb, string>,
  /** "Paste config-audit.md". */
  title: (verb: BringVerb, name: string) => `${BRING_COPY.verb[verb]} ${name}`,
  before: (number: string) => `Before Step ${number}`,
  more: (n: number) => `Show ${n} more`,
  /** How a row is read aloud: "Paste config-audit.md, 1.1. Before Step 2". */
  aloud: (title: string, number: string | null, before: string) => `${number ? `${title}, ${number}` : title}. ${before}`,
} as const;

export interface BringRow {
  key: string;
  verb: BringVerb;
  name: string;
  /** The step it is brought to. */
  before: string;
  /** The piece's own number, "4.2"; null for a tool or a file that is no piece of the build's steps. */
  number: string | null;
  /** The node the row links to: the piece, or the step that needs it where the piece has no place of its own. */
  open: string;
}

/** Files whose words a reader can paste. */
const WORDS = /\.(md|markdown|txt|text|rst)$/i;

const verbOf = (kind: ReaderStep["step"]["kind"], name: string): BringVerb => (kind === "file" || kind === "dataset" ? (WORDS.test(name) ? "paste" : "attach") : kind === "code" || kind === "repo" ? "attach" : "paste");

/** Every row, in the order the steps are read: each step's inputs in the order it lists them, once each. */
export function bringRowsOf(steps: readonly ReaderStep[]): BringRow[] {
  const place = new Map<string, { number: string; at: number }>();
  let count = 0;
  const number = (list: readonly ReaderStep[]) =>
    list.forEach((entry) => {
      place.set(entry.step.id, { number: entry.step.number, at: count++ });
      number([...entry.children, ...entry.sentWith, ...entry.made]);
    });
  number(steps);
  const out: BringRow[] = [];
  const visit = (list: readonly ReaderStep[]) =>
    list.forEach((entry) => {
      const { id, number: before } = entry.step;
      const here = place.get(id)?.at ?? 0;
      const add = (key: string, verb: BringVerb, name: string, node: string) => {
        const at = place.get(node);
        // Work sent back from a later step is not something to bring before this one.
        if (at && at.at > here) return;
        out.push({ key: `${id}:${key}`, verb, name, before, number: at?.number ?? null, open: at ? node : id });
      };
      for (const piece of entry.pasteIns) add(piece.stepId, verbOf(piece.kind, piece.filename ?? piece.name), piece.name, piece.stepId);
      for (const file of entry.attach) add(file.id, WORDS.test(file.name) && place.has(file.id) ? "paste" : "attach", file.name, file.id);
      for (const tool of entry.tools) add(tool.id, "connect", tool.name, tool.id);
      visit(entry.children);
    });
  visit(steps);
  return out;
}
