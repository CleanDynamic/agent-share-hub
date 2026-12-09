// SW-04a P1: the review on /compose/start draws an import as the groups it will land as, through the List's own tile, with
// SW-02's numbers. The files its reader could not place stand apart under "Not sent with a step" until the builder sends each
// with a step or leaves it as its own; those choices are applied to the proposal before it is written, so the events carry
// where each file went.
//
// PURE: a preview tree for `PieceView`, the loose files and their choices, and the proposal with the choices applied.

import { buildSteps } from "./graph";
import { groupRows, itemsOfPrompt, proposalPlacesFiles, type PromptGroup } from "./importGroups";
import type { ImportItem } from "./importItems";
import type { ProposedEvent, ProposedItem, TranscriptProposal } from "./intake";
import type { BuildNodeInsert, NodeTree } from "./types";

/** The one session a review draws: its key in the preview. */
export const PREVIEW_SESSION = "review";

/** A loose file of the proposal: the event it came on and its place among that event's loose items. */
export interface LooseFile {
  key: string;
  ordinal: number;
  item: ImportItem;
}

/** What the builder chose for a loose file: the event (by ordinal) it is sent with, or "own" to leave it as its own step. */
export type LooseChoice = number | "own";
export type LooseChoices = ReadonlyMap<string, LooseChoice>;

const promptEvents = (proposal: Pick<TranscriptProposal, "events">): ProposedEvent[] => proposal.events.filter((event) => event.kind === "prompt").sort((a, b) => a.ordinal - b.ordinal);

/** Every loose file of the proposal, in the export's order. */
export function looseFilesOf(proposal: Pick<TranscriptProposal, "events">): LooseFile[] {
  const placed = proposalPlacesFiles(proposal.events);
  return promptEvents(proposal).flatMap((event) =>
    itemsOfPrompt(event.payload, placed)
      .filter((item) => item.role === "loose")
      .map((item, at) => ({ key: `${event.ordinal}:${at}`, ordinal: event.ordinal, item })),
  );
}

/** Each prompt of the proposal with its items, the choices applied: a file sent with a step joins that step's sent files. */
function groupsOf(proposal: Pick<TranscriptProposal, "events">, choices: LooseChoices): PromptGroup[] {
  const placed = proposalPlacesFiles(proposal.events);
  const loose = looseFilesOf(proposal);
  const sentTo = new Map<number, ImportItem[]>();
  for (const file of loose) {
    const choice = choices.get(file.key);
    if (typeof choice === "number") sentTo.set(choice, [...(sentTo.get(choice) ?? []), { ...file.item, role: "sent" }]);
  }
  return promptEvents(proposal).map((event) => {
    let at = 0;
    const items = itemsOfPrompt(event.payload, placed).flatMap((item): ImportItem[] => {
      if (item.role !== "loose") return [item];
      const choice = choices.get(`${event.ordinal}:${at++}`);
      // Sent with a step: drawn there. Left as its own: a step. Not yet settled: under "Not sent with a step", not in the List.
      return choice === "own" ? [item] : [];
    });
    return { text: event.payload.text, reply: null, sourceRef: event.source_ref, items: [...items, ...(sentTo.get(event.ordinal) ?? [])] };
  });
}

/** The preview: the proposal's prompts as the groups they land as, each step numbered as SW-02 numbers it. */
export interface ProposalPreview {
  tree: NodeTree[];
  making: { sessions_meta: Record<string, { tool: string | null; date: string }> };
  /** A prompt event's ordinal to its step: id and number. */
  steps: Map<number, { id: string; number: string; title: string }>;
}

export function proposalPreview(proposal: Pick<TranscriptProposal, "events">, choices: LooseChoices = new Map()): ProposalPreview {
  const events = promptEvents(proposal);
  let n = 0;
  const rows = groupRows({ buildId: "review", importId: PREVIEW_SESSION, model: null, prompts: groupsOf(proposal, choices), from: 1, newId: () => `review-${++n}` });
  const stamp = "1970-01-01T00:00:00.000Z";
  const nodeOf = (row: BuildNodeInsert): NodeTree =>
    ({
      ...row,
      id: row.id as string,
      parent_id: null,
      payload: { ...(row.payload as Record<string, unknown>), session: PREVIEW_SESSION },
      note: null,
      event_id: null,
      is_gap: false,
      created_at: stamp,
      updated_at: stamp,
      children: [],
    }) as unknown as NodeTree;
  const tree = rows.flatMap((group) => [nodeOf(group.prompt), ...group.files.map(nodeOf)]);
  const numbers = new Map(buildSteps(tree).map((step) => [step.id, step] as const));
  const steps = new Map(
    rows.flatMap((group, at) => {
      const step = numbers.get(group.prompt.id as string);
      const event = events[at];
      return step && event ? [[event.ordinal, { id: step.id, number: step.number, title: step.title ?? step.defaultTitle }] as const] : [];
    }),
  );
  return { tree, making: { sessions_meta: { [PREVIEW_SESSION]: { tool: null, date: "" } } }, steps };
}

/**
 * The proposal as it is written once reviewed: each loose file the builder sent with a step moves to that step's event as sent,
 * and one left as its own stays loose where it was. A file not settled stays loose too, for the composer to ask again. Nothing
 * else changes.
 */
export function withLooseChoices<P extends Pick<TranscriptProposal, "events">>(proposal: P, choices: LooseChoices): P {
  const moves = looseFilesOf(proposal).filter((file) => typeof choices.get(file.key) === "number");
  if (moves.length === 0) return proposal;
  const moved = new Set(moves.map((file) => file.key));
  const events = proposal.events.map((event) => {
    if (event.kind !== "prompt" || !Array.isArray(event.payload.items)) return event;
    let at = 0;
    const kept = event.payload.items.filter((item) => item.role !== "loose" || !moved.has(`${event.ordinal}:${at++}`));
    const arriving = moves.filter((file) => choices.get(file.key) === event.ordinal).map((file): ProposedItem => ({ ...file.item, role: "sent" }));
    if (kept.length === event.payload.items.length && arriving.length === 0) return event;
    return { ...event, payload: { ...event.payload, items: [...kept, ...arriving] } };
  });
  return { ...proposal, events };
}
