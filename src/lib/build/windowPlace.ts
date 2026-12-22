/**
 * WD-01 (README Decision 5): where a step window says it is. One function for every frame, so a prompt's window, a dataset's
 * window and a reader's window never say it two ways.
 *
 *   Line 1, the eyebrow   the step's number and kind: "1 · Prompt", "1.2 · Dataset · Part of Step 1"
 *   Line 3, the place     the rest: "Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9"
 *
 * "Step n of m" counts the session's steps in List order (SW-02, README Decision 10). A tile inside a step says the position of
 * the step it is part of. Neighbours, for previous and next, are the build's steps in List order (audit D4).
 *
 * PURE.
 */

import { CODE_INSIDE_COPY } from "./codeInside";
import { CODE_PROMPT_NAME, groupKind, stepLabel, groupOfStep, type SessionGroup, type Step } from "./graph";
import { REF_KIND } from "./postRefs";
import { STEP_GROUP_COPY } from "./stepGroups";
import { instructionWord } from "./stepKind";
import type { SaidAbove } from "./saidAbove";
import { toolName } from "@/lib/tools/registry";

export const WINDOW_PLACE_COPY = {
  session: (n: number) => `Session ${n}`,
  stepOf: (at: number, total: number) => `${at} of ${total}`,
} as const;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2 Nov 2026", or nothing for a date that is not one. */
export function placeDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? "" : `${at.getDate()} ${MONTHS[at.getMonth()]} ${at.getFullYear()}`;
}

const isInstructions = (step: Pick<Step, "id">): boolean => step.id.endsWith(":instructions");

/** The number of the step a tile inside a step is part of ("1" for "1.2"); null for a step of its own. */
export const parentNumberOf = (step: Pick<Step, "number" | "inside">): string | null =>
  step.inside && step.number.includes(".") ? step.number.slice(0, step.number.lastIndexOf(".")) : null;

/** The kind word a window says: "Prompt" or "Trigger" for a prompt, else the kind's own word. */
export const windowKindOf = (step: Pick<Step, "kind" | "trigger"> & Partial<Pick<Step, "inside" | "codeView">>): string =>
  step.kind === "prompt" ? instructionWord(step) : step.kind === "code" && (step.codeView ? step.codeView.role === "prompt" : !step.inside) ? CODE_PROMPT_NAME : (REF_KIND[step.kind] ?? "Prompt");

/** Line 1: "1.2 · Dataset · Part of Step 1". */
export function windowEyebrowOf(step: Pick<Step, "number" | "kind" | "trigger" | "inside" | "id"> & Partial<Pick<Step, "codeView" | "usedVersion">>): string {
  const parent = parentNumberOf(step);
  // WD-14 (Decision 18): code says where it sits: "3.2 · Code · Sent with Step 3", "3.3 · Code · Made by Step 3", "6.1 · Code" in a manual step.
  const where = step.kind === "code" && step.codeView ? (step.codeView.role === "sent" && parent ? CODE_INSIDE_COPY.sentWith(parent) : step.codeView.role === "made" && step.codeView.madeBy ? CODE_INSIDE_COPY.madeBy(step.codeView.madeBy.number) : null) : parent ? STEP_GROUP_COPY.partOf(parent) : null;
  return [step.number ? stepLabel(step.number) : null, isInstructions(step) ? null : windowKindOf(step), step.kind === "code" && step.codeView?.role === "manual" ? null : where, step.kind === "check" ? null : step.usedVersion].filter(Boolean).join(" · ");
}

/** Line 3: "Session 1 · Claude Code · 2 Nov 2026 · Step 1 of 9". Empty when the step sits in no session. */
export function windowPlaceLineOf(step: Pick<Step, "number" | "inside" | "sessionId">, groups: readonly SessionGroup[], tool?: string | null): string {
  const parent = parentNumberOf(step);
  const group = groupOfStep(groups, parent ? { number: parent } : step) ?? groupOfStep(groups, step);
  if (!group) return "";
  const dated = groupKind(group) !== "legacy";
  const at = group.stepNumbers.indexOf(parent ?? step.number) + 1;
  return [
    dated ? WINDOW_PLACE_COPY.session(group.number) : null,
    tool ?? group.tool ?? null,
    dated ? placeDate(group.startedAt) || null : null,
    at > 0 ? WINDOW_PLACE_COPY.stepOf(at, group.stepNumbers.length) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * LC-06 (R1, R3): a session's window is headed as a step's is: the eyebrow "Session 4", the title the session's own ("Build and
 * deploy"), the place line its harness and date. An untitled session keeps "Session 4 · Claude Code" as its title, and its place
 * line then says the date alone, because the title already names the harness.
 */
export function sessionWindowTitle(group: Pick<SessionGroup, "number" | "tool" | "title">): string {
  const own = group.title?.trim();
  return own || [WINDOW_PLACE_COPY.session(group.number), group.tool].filter(Boolean).join(" · ");
}

export function sessionWindowPlace(group: Pick<SessionGroup, "tool" | "title" | "startedAt" | "kind" | "sessionId">): string {
  const harness = group.title?.trim() ? group.tool : null;
  return [harness, groupKind(group) === "legacy" ? null : placeDate(group.startedAt)].filter(Boolean).join(" · ");
}

/**
 * LC-05 (R1): what the place line says, for the window's `SaidAboveContext`: the harness and the date, exactly when
 * `windowPlaceLineOf` draws them. A line inside the window that says either again ("Sent from · A harness · Claude Code", a
 * Harness or Date fact) is then left out. Nothing when the step sits in no session (R2).
 */
export function windowPlaceSaidOf(step: Pick<Step, "number" | "inside" | "sessionId">, groups: readonly SessionGroup[], tool?: string | null): SaidAbove {
  const parent = parentNumberOf(step);
  const group = groupOfStep(groups, parent ? { number: parent } : step) ?? groupOfStep(groups, step);
  if (!group) return {};
  const shown = tool ?? group.tool ?? null;
  const harness = shown ? (toolName(shown) ?? shown) : undefined;
  const date = groupKind(group) !== "legacy" ? placeDate(group.startedAt) || undefined : undefined;
  return { ...(harness ? { harness } : null), ...(date ? { date } : null) };
}

/** Both lines for a step. */
export function windowPlaceOf(step: Step, groups: readonly SessionGroup[], tool?: string | null): { eyebrow: string; place: string } {
  return { eyebrow: windowEyebrowOf(step), place: windowPlaceLineOf(step, groups, tool) };
}

/** Every step a window can show, in List order: each step, then what is inside it and what was sent with it. */
export function windowOrder(steps: readonly Step[]): Step[] {
  return steps.flatMap((step) => [step, ...windowOrder([...step.children.filter((child) => !isInstructions(child)), ...(step.sentWith ?? [])])]);
}

/** The steps either side of `id` in List order; null at either end, both null when `id` is not a step. */
export function windowNeighboursOf(steps: readonly Step[], id: string): { previous: Step | null; next: Step | null } {
  const order = windowOrder(steps);
  const at = order.findIndex((step) => step.id === id);
  if (at < 0) return { previous: null, next: null };
  return { previous: order[at - 1] ?? null, next: order[at + 1] ?? null };
}
