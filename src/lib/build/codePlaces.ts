// WD-12 Part 1 (Decision 18): the four places a piece of code can go, and which of them Add code offers. PURE.

import type { CodeRole } from "./codeRole";

/** What a step is, as far as this needs: its id, shown number and kind. */
export interface PlaceStep {
  id: string;
  number: string;
  kind: string;
}

export interface CodePlace {
  role: CodeRole;
  /** The step the code goes with (sent, made) or inside (manual, when one is selected). Null for a code prompt or a new manual step. */
  stepId: string | null;
  /** That step's number, for the words "Step 3". */
  stepNumber: string | null;
  /** TR-10: the step a new manual step goes after, when the code was added from inside one. */
  afterId?: string;
}

/** The prompt a piece of code is sent with or made by: the selected step when it is a prompt, else the last prompt at or above the insertion point. */
export function promptAbove(steps: readonly PlaceStep[], afterId: string | null): PlaceStep | null {
  const end = afterId ? steps.findIndex((step) => step.id === afterId) : steps.length - 1;
  for (let i = end; i >= 0; i -= 1) if (steps[i].kind === "prompt") return steps[i];
  return null;
}

/** The manual step Written by hand attaches to: only when the selected step is a manual one. */
export function selectedManual(steps: readonly PlaceStep[], selectedId: string | null): PlaceStep | null {
  return steps.find((step) => step.id === selectedId && step.kind === "manual") ?? null;
}

export interface CodeChoice {
  role: CodeRole;
  /** "Send with Step 3". */
  name: string;
  /** The line under it. */
  line: string;
  place: CodePlace;
}

export const CODE_PLACES_COPY = {
  eyebrow: "Add code",
  title: "Where does it go?",
  prompt: { name: "Code prompt", line: "Send code as the instruction. It becomes its own step." },
  sent: (n: string, next: string) => ({ name: `Send with Step ${n}`, line: `Code sent alongside the prompt. It becomes ${next}.` }),
  made: (n: string, next: string) => ({ name: `Came back from Step ${n}`, line: `Code the harness wrote. It becomes ${next}.` }),
  /** TR-10: the same two places, for a file. */
  fileEyebrow: "Add file",
  fileSent: (n: string, next: string) => ({ name: `Send with Step ${n}`, line: `A file the model was given. It becomes ${next}.` }),
  fileMade: (n: string, next: string) => ({ name: `Came back from Step ${n}`, line: `A file the harness wrote. It becomes ${next}.` }),
  manual: { name: "Written by hand", line: "Add a manual step and attach the code to it." },
  manualHere: (n: string) => ({ name: "Written by hand", line: `Attach the code to manual Step ${n}.` }),
  after: (session: string | null, n: string | null) => [session, n ? `after Step ${n}` : null].filter(Boolean).join(" · "),
  continue: "Continue",
} as const;

/** The numbers a new piece of a step takes: after what was sent with it, and after everything in it. */
export interface NextNumbers {
  sent: string;
  made: string;
}

/** TR-10: where a file or code goes inside one step. `canSend`: the step takes it as something sent with it (`nestHomeRefusal`). */
export function insideChoices(what: "file" | "code", step: PlaceStep, canSend: boolean, next: NextNumbers): CodeChoice[] {
  const copy = what === "file" ? { sent: CODE_PLACES_COPY.fileSent, made: CODE_PLACES_COPY.fileMade } : { sent: CODE_PLACES_COPY.sent, made: CODE_PLACES_COPY.made };
  const place = { stepId: step.id, stepNumber: step.number };
  const made: CodeChoice = { role: "made", ...copy.made(step.number, next.made), place: { role: "made", ...place } };
  const byHand: CodeChoice[] = what === "code" ? [step.kind === "manual" ? { role: "manual", ...CODE_PLACES_COPY.manualHere(step.number), place: { role: "manual", ...place } } : { role: "manual", ...CODE_PLACES_COPY.manual, place: { role: "manual", stepId: null, stepNumber: null } }] : [];
  // Code inside a manual step is the code written by hand in it, so it is not offered twice.
  return [...(canSend && step.kind !== "manual" ? [{ role: "sent", ...copy.sent(step.number, next.sent), place: { role: "sent", ...place } } satisfies CodeChoice] : []), made, ...byHand];
}

/** The choices Add code offers, in the window's order. Send with and Made by need a prompt to belong to. `nextNumber` says what the code would be numbered ("3.2"). */
export function codeChoices(steps: readonly PlaceStep[], afterId: string | null, selectedId: string | null, nextNumber: (step: PlaceStep) => NextNumbers): CodeChoice[] {
  const prompt = promptAbove(steps, afterId);
  const manual = selectedManual(steps, selectedId);
  const choices: CodeChoice[] = [{ role: "prompt", ...CODE_PLACES_COPY.prompt, place: { role: "prompt", stepId: null, stepNumber: null } }];
  if (prompt) {
    choices.push({ role: "sent", ...CODE_PLACES_COPY.sent(prompt.number, nextNumber(prompt).sent), place: { role: "sent", stepId: prompt.id, stepNumber: prompt.number } });
    choices.push({ role: "made", ...CODE_PLACES_COPY.made(prompt.number, nextNumber(prompt).made), place: { role: "made", stepId: prompt.id, stepNumber: prompt.number } });
  }
  choices.push({ role: "manual", ...(manual ? CODE_PLACES_COPY.manualHere(manual.number) : CODE_PLACES_COPY.manual), place: { role: "manual", stepId: manual?.id ?? null, stepNumber: manual?.number ?? null } });
  return choices;
}

/** How one file of the code is written, by where it goes (Decisions 18 and 25): a code prompt is a step, files kept together are tiles of the first; sent and written-by-hand code sits in its step; made code is its output. */
export function codeWriteFor(place: CodePlace | undefined, together: boolean | undefined, firstId: string | null): { parentId: string | null; madeBy: string | null } {
  const role = place?.role ?? "prompt";
  if (role === "sent" || role === "manual") return { parentId: place?.stepId ?? null, madeBy: null };
  if (role === "made") return { parentId: null, madeBy: place?.stepId ?? null };
  return { parentId: together && firstId ? firstId : null, madeBy: null };
}
