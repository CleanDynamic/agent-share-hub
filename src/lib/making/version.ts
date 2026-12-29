/* RE-15: a finished making as their own version of the build. Pure: what was recorded and the build's pieces in, the pieces of the
   rebuild out. Nothing here makes a draft: startRebuild does, once the person has said yes.

   It starts from the copy they made it from. What the builder changed since isn't in it: a piece edited is as it was, one added since is
   left out, one deleted since is back. What nobody recorded is as the builder had it. */
import type { AdaptedNode } from "@/lib/build/fork";
import type { BuildNode } from "@/lib/build/types";

import { EVIDENCE_TEXT_MAX } from "@/lib/build/evidenceKinds";
import { fillVariables, KEY_NAMED, withoutValues, wordsOf } from "../../../supabase/functions/_shared/making/text.ts";
import { CHECK_STEP, type CopiedPiece, type Outcome, type StepPiece } from "../../../supabase/functions/_shared/making/types.ts";
import type { MakingCopy, MakingState, MakingStep, StepChange } from "./makings";

type Payload = Record<string, unknown>;
export type Making = Pick<MakingState, "steps" | "variables" | "frame" | "created_at" | "build_changed">;

const OUTCOME: Readonly<Record<Outcome, string>> = { as_expected: "As expected", not_as_expected: "Not as expected", not_looked_at: "Not looked at", skipped: "Skipped" };

/** What a step says it was, in one line of its note. */
export const VERSION_WORDS = {
  changed: (change: StepChange) => `Changed: ${sentence(change.what)}${change.why ? ` ${sentence(change.why)}` : ""}`,
  added: (change: StepChange) => (change.why ? sentence(change.why) : null),
  saw: (step: Pick<MakingStep, "outcome" | "got">) => (step.outcome ? `${OUTCOME[step.outcome]}${step.got ? `: ${step.got}` : ""}` : null),
} as const;

const sentence = (text: string): string => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** The values that are theirs: each is shown to them, to keep in or to make a variable of. */
export const theirValues = (making: Pick<Making, "variables">): { name: string; value: string }[] =>
  Object.entries(making.variables).flatMap(([name, value]) => (value.trim() && !KEY_NAMED.test(name) ? [{ name, value: value.trim() }] : []));

const kindOf = (change: StepChange) => change.kind ?? "changed";
const isLeftOut = (step: Pick<MakingStep, "changes">) => step.changes.some((change) => kindOf(change) === "left_out");
/** The words last sent in place of a step's. */
const sentText = (step: Pick<MakingStep, "changes">): string | null => [...step.changes].reverse().find((change) => kindOf(change) === "changed" && change.text?.trim())?.text ?? null;

/** Where a step's own words are. A Check with none is asked as it is written. */
const fieldOf = (node: Pick<BuildNode, "type" | "payload">): string | null => wordsOf({ payload: node.payload as Payload })?.field ?? (node.type === CHECK_STEP ? "tested" : node.type === "prompt" ? "text" : null);

/** Pieces whose words may hold a variable: `{name}` in code is code. */
const ASKS = new Set(["prompt", "system_prompt", "agent_config", "team", "manual_step", CHECK_STEP]);

const payloadOf = (node: Pick<BuildNode, "payload">): Payload => (node.payload && typeof node.payload === "object" && !Array.isArray(node.payload) ? { ...(node.payload as Payload) } : {});

export interface VersionInput {
  making: Making;
  /** Every step's copy that could be read. */
  copies: readonly MakingCopy[];
  /** The names of the values that stay in, as they typed them. The rest are variables. */
  shown: ReadonlySet<string>;
  newId?: () => string;
}

/** Whether posting it would say anything the build doesn't: something recorded as changed, or a value of theirs put into its words. */
export function hasChanges({ making, copies, shown }: Omit<VersionInput, "newId">): boolean {
  if (making.steps.some((step) => step.changes.length > 0)) return true;
  const values = Object.fromEntries(theirValues(making).filter(({ name }) => shown.has(name)).map(({ name, value }) => [name, value]));
  return copies.some(({ step }) => [step, ...step.pieces].some((piece) => ASKS.has(piece.type) && piece.payload && fillVariables(wordsOf(piece)?.text ?? "", values) !== (wordsOf(piece)?.text ?? "")));
}

/** The pieces as they were when they started, over the ones there now, in order. */
function asTheyWere(nodes: readonly BuildNode[], { making, copies }: Pick<VersionInput, "making" | "copies">): BuildNode[] {
  if (!making.build_changed) return [...nodes];
  const then = new Map<string, CopiedPiece>();
  const whole = (piece: CopiedPiece | StepPiece): piece is CopiedPiece & StepPiece => piece.payload !== undefined;
  for (const piece of making.frame.setup ?? []) then.set(piece.id, piece);
  for (const { step } of copies) for (const piece of [step, ...step.pieces]) if (whole(piece)) then.set(piece.id, piece);

  const started = Date.parse(making.created_at);
  const now = new Map(nodes.map((node) => [node.id, node]));
  const back = (piece: CopiedPiece, over?: BuildNode): BuildNode => ({
    ...(over ?? { build_id: "", position: null, source_ref: null, event_id: null, created_at: making.created_at }),
    id: piece.id, type: piece.type, title: piece.title ?? null, note: piece.note ?? null, parent_id: piece.parent ?? null, is_gap: piece.gap === true, payload: piece.payload,
  }) as BuildNode;
  const out: BuildNode[] = nodes.flatMap((node) => {
    const was = then.get(node.id);
    return was ? [back(was, node)] : Date.parse(node.created_at) > started ? [] : [node];
  });
  // One the builder deleted since goes back after the step before it.
  let after = -1;
  for (const { step } of [...copies].sort((a, b) => a.at - b.at)) {
    for (const piece of [step, ...step.pieces]) {
      if (!whole(piece)) continue;
      const at = out.findIndex((node) => node.id === piece.id);
      if (at >= 0) {
        if (piece.id === step.id || at > after) after = at;
        continue;
      }
      if (now.has(piece.id)) continue;
      out.splice(after + 1, 0, back(piece));
      after += 1;
    }
  }
  const ids = new Set(out.map((node) => node.id));
  return out.map((node) => (node.parent_id && !ids.has(node.parent_id) ? { ...node, parent_id: null } : node));
}

/** What goes when a step is left out: it, what is inside it, what it made, and a file only it was sent. */
function goneWith(nodes: readonly BuildNode[], left: ReadonlySet<string>): Set<string> {
  const gone = new Set(left);
  const uses = (node: BuildNode): string[] => (Array.isArray(payloadOf(node).uses) ? (payloadOf(node).uses as unknown[]) : []).flatMap((use) => (use && typeof use === "object" && typeof (use as { node_id?: unknown }).node_id === "string" ? [(use as { node_id: string }).node_id] : []));
  for (let size = -1; size !== gone.size; ) {
    size = gone.size;
    for (const node of nodes) {
      const { made_by } = payloadOf(node);
      if ((node.parent_id && gone.has(node.parent_id)) || (typeof made_by === "string" && gone.has(made_by))) gone.add(node.id);
    }
  }
  for (const node of nodes) {
    if (payloadOf(node).attached !== true) continue;
    const users = nodes.filter((one) => uses(one).includes(node.id));
    if (users.length > 0 && users.every((one) => gone.has(one.id))) gone.add(node.id);
  }
  return gone;
}

/** The rebuild's pieces: the build as it was when they started, with what they did. */
export function versionOf(nodes: readonly BuildNode[], { making, copies, shown, newId = () => crypto.randomUUID() }: VersionInput): AdaptedNode[] {
  const theirs = theirValues(making);
  const kept = Object.fromEntries(theirs.filter(({ name }) => shown.has(name)).map(({ name, value }) => [name, value]));
  const hidden = theirs.filter(({ name }) => !shown.has(name));
  const own = (text: string): string => fillVariables(withoutValues(text, hidden), kept);

  const was = asTheyWere(nodes, { making, copies });
  const steps = new Map(making.steps.map((step) => [step.step_id, step]));
  const gone = goneWith(was, new Set(making.steps.filter(isLeftOut).map((step) => step.step_id)));

  const out: AdaptedNode[] = [];
  let added = false;
  const add = (step: MakingStep, from: BuildNode) => {
    for (const change of step.changes) {
      if (kindOf(change) !== "added") continue;
      added = true;
      const { session } = payloadOf(from);
      const note = VERSION_WORDS.added(change);
      out.push({ ...from, id: newId(), parent_id: null, type: "prompt", title: own(change.what).slice(0, 200), note: note && own(note), payload: { text: own(change.text?.trim() ? change.text : change.what), ...(session === undefined ? null : { session }) }, source_ref: null, event_id: null, is_gap: false, contributor_id: null, was: null } as AdaptedNode);
    }
  };
  /* An added step goes after the whole of the one it follows, so after the pieces inside it. */
  let waiting: { step: MakingStep; node: BuildNode } | null = null;
  const settle = () => {
    if (waiting) add(waiting.step, waiting.node);
    waiting = null;
  };
  for (const node of was) {
    if (!node.parent_id) settle();
    const step = steps.get(node.id);
    if (step) waiting = { step, node };
    if (gone.has(node.id)) continue;
    const payload = payloadOf(node);
    const field = fieldOf(node);
    if (field && ASKS.has(node.type) && typeof payload[field] === "string") payload[field] = fillVariables(payload[field] as string, kept);
    const sent = step && sentText(step);
    if (sent && field) payload[field] = own(sent);
    const said = (step?.changes ?? []).filter((change) => kindOf(change) === "changed").map((change) => own(VERSION_WORDS.changed(change)));
    const saw = step?.type === CHECK_STEP ? VERSION_WORDS.saw(step) : null;
    // Theirs in place of the builder's. What else came from the builder's own run is still said to be theirs.
    if (saw) {
      delete payload.evidence;
      delete payload.from_original;
    }
    out.push({ ...node, payload, note: [node.note, ...said].filter(Boolean).join("\n\n") || null, was: node, ...(saw ? { seen: { kind: "test_output", text: own(saw).slice(0, EVIDENCE_TEXT_MAX), from_making: true } } : null) } as AdaptedNode);
  }
  settle();

  const back = making.build_changed && was.some((node) => node.position === null);
  if (!added && !back) return out;
  // Places are whole numbers, so with one put in between they are counted again.
  const next = new Map<string | null, number>();
  return out.map((node) => {
    const at = next.get(node.parent_id) ?? 0;
    next.set(node.parent_id, at + 1);
    return { ...node, position: at };
  });
}

/** What they saw, as a comment for the builder: each Check's outcome in a line, with their own values left out. */
export function resultsText(making: Making): string {
  const values = theirValues(making);
  return making.steps.flatMap((step) => {
    const saw = step.type === CHECK_STEP ? VERSION_WORDS.saw(step) : null;
    return saw ? [`${step.title ?? `Step ${step.number}`}: ${withoutValues(saw, values)}`] : [];
  }).join("\n");
}
