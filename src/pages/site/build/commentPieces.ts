/* CS-07: the build page's `PieceDirectory`: what each step, session and part is called, and what it looks like now, for the comment box.

   Built from what the page already holds: the reader's steps, the session groups and `builds.making` (the parts). Pure. */

import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { groupKey, KIND_NAME, shownGroups, type SessionGroup } from "@/lib/build/graph";
import { groupSnapshotOf, type GroupOutputRef } from "@/lib/build/groupSnapshot";
import { attachmentNumberOf, outputsOfSteps, placeNameOf, STEP_GROUP_COPY } from "@/lib/build/stepGroups";
import type { ReaderBuilt, ReaderStep } from "@/lib/build/readerSteps";
import { PLACEMENT_COPY, type SetupEntry } from "@/lib/build/placement";
import { NODES_MAX_BYTES, snapshotBytes } from "@/lib/library/savedItems";
import type { PieceKey } from "@/lib/social";

import { listPartsOf } from "../compose/partsModel";

interface DirectoryInput {
  steps: readonly ReaderStep[];
  groups: readonly SessionGroup[];
  making: unknown;
  build: { id: string; title?: string | null; slug: string | null };
  /** SW-05: what each session built, named "Ticket router · Made in Session 2". */
  built?: readonly ReaderBuilt[];
  /** SW-05: each session's setup, by its key, named "CLAUDE.md · Session 2 setup". */
  setup?: Readonly<Record<string, readonly SetupEntry[]>>;
}

/** CS-13b: a step as a copy keeps it (the kind, the title, the key text, the model and the tool, and what is inside it), so a quote or a suggestion of a session or a part can be drawn in full from the comment alone. */
const copyNodeOf = (entry: ReaderStep): Record<string, unknown> => ({
  id: entry.step.id,
  type: entry.step.kind,
  title: entry.title,
  note: null,
  payload: { text: entry.step.text, ...(entry.step.model ? { model: entry.step.model } : null), ...(entry.step.tool ? { tool: entry.step.tool } : null) },
  children: entry.children.map(copyNodeOf),
});

/** TR-03: a step in a session's or a part's copy, then what it made, each saying which step made it, so the copy draws them inside it. */
const copyNodesOf = (entry: ReaderStep): Record<string, unknown>[] => {
  const own = copyNodeOf(entry);
  return [own, ...entry.made.map((piece) => ({ ...copyNodeOf(piece), payload: { ...pieceFacts(piece), made_by: entry.step.id } }))];
};

/** The most a command's output may weigh in a copy; past it the copy keeps its length and not its words. */
const OUTPUT_COPY_MAX = 60_000;

/** What a piece is drawn from in a copy: its words, the model and tool, code's source, and how a command ended. */
function pieceFacts(entry: ReaderStep): Record<string, unknown> {
  const { step } = entry;
  const kept = step.command?.kept ?? {};
  const output = kept.output as { text?: unknown } | undefined;
  const long = typeof output?.text === "string" && output.text.length > OUTPUT_COPY_MAX;
  return {
    text: step.text,
    ...(step.model ? { model: step.model } : null),
    ...(step.tool ? { tool: step.tool } : null),
    ...(step.kind === "code" && step.isOutput ? { source: step.text, ...(step.language ? { language: step.language } : null), ...(step.filename ? { filename: step.filename } : null) } : null),
    ...(step.kind === "file" && step.isOutput ? { title: step.filename ?? entry.title } : null),
    ...kept,
    ...(long ? { output: { ...output, text: null } } : null),
  };
}

/** The nodes of a piece, or nothing when they would not fit a comment's copy (`SNAPSHOT_MAX_BYTES`): the copy then lists its steps, as before. */
const fitted = <T,>(value: T): T | null => (snapshotBytes(value) <= NODES_MAX_BYTES ? value : null);

const keyOf = (key: PieceKey): string => (key.kind === "step" ? `step:${key.id}` : `${key.kind}:${key.key}`);

function* walk(steps: readonly ReaderStep[]): Generator<ReaderStep> {
  for (const entry of steps) {
    yield entry;
    yield* walk(entry.children);
    yield* walk(entry.sentWith);
    yield* walk(entry.made);
  }
}

/** A tile's own facts, as a snapshot keeps them. */
const tileSnapOf = (entry: ReaderStep) => ({ id: entry.step.id, type: entry.step.kind, title: entry.title, note: null, payload: { text: entry.step.text, ...(entry.step.kind === "code" ? { source: entry.step.text, ...(entry.step.language ? { language: entry.step.language } : null) } : null), ...(entry.step.model ? { model: entry.step.model } : null), ...(entry.step.tool ? { tool: entry.step.tool } : null) }, number: entry.step.number });

export function buildPieceDirectory({ steps, groups, making, build, built = [], setup = {} }: DirectoryInput): PieceDirectory {
  const source = { build_id: build.id, build_title: build.title ?? null, build_slug: build.slug };
  const views = new Map<string, PieceView>();
  const stepViews: PieceView[] = [];
  const titles = new Map<string, string>();

  const outputs = outputsOfSteps(steps.map((entry) => entry.step));
  const top = new Set(steps.map((entry) => entry.step.id));
  /* SW-03a P1: a file attached to more than one step is a tile of each group: taking it out of one reaches the others. */
  const holders = new Map<string, string[]>();
  for (const entry of steps) for (const attachment of entry.step.attachments ?? []) holders.set(attachment.id, [...(holders.get(attachment.id) ?? []), entry.step.number]);
  const reachOf = (entry: ReaderStep): Record<string, string[]> | null => {
    const out: Record<string, string[]> = {};
    for (const attachment of entry.step.attachments ?? []) {
      const others = (holders.get(attachment.id) ?? []).filter((number) => number !== entry.step.number);
      if (others.length > 0) out[attachment.id] = others;
    }
    return Object.keys(out).length > 0 ? out : null;
  };
  const add = (view: PieceView) => {
    if (views.has(keyOf(view.key))) return;
    views.set(keyOf(view.key), view);
    stepViews.push(view);
  };
  for (const entry of walk(steps)) {
    const { step } = entry;
    const head = { type: step.kind, title: entry.title, note: null, payload: { ...(step.isOutput ? pieceFacts(entry) : null), text: step.text, model: step.model, tool: step.tool }, source, ...(step.isOutput ? { made: true, number: step.number } : null) };
    /* SW-03 P2: a top-level step's snapshot is its group: the tiles sent with it, its attachments, and its outputs named. */
    const attachments = step.attachments ?? [];
    const made: GroupOutputRef[] = outputs[step.id] ?? [];
    /* Every top-level step heads a group, even a group of one, so a tile added to it later reads as added. */
    const grouped = top.has(step.id);
    const snapshot = grouped
      ? groupSnapshotOf(
          head,
          step.number,
          [
            ...entry.sentWith.map(tileSnapOf),
            ...attachments.map((attachment, i) => ({ id: attachment.id, type: "document", title: attachment.name, note: attachment.note ?? null, payload: {}, number: attachmentNumberOf(step, i) })),
          ],
          made,
        )
      : head;
    const reach = grouped ? reachOf(entry) : null;
    add({ key: { kind: "step", id: step.id }, size: "step", name: `Step ${step.number}`, place: top.has(step.id) ? undefined : placeNameOf(step.number, KIND_NAME[step.kind]), badge: step.number, title: entry.title, snapshot, ref: { id: step.id, name: `Step ${step.number}` }, ...(reach ? { reach } : null) });
    titles.set(step.number, entry.title);
    /* An attachment is a tile of the group too: named "Step 1.4", so an output in a comment can come from one. What the step made is walked above as a piece of its own (TR-02). */
    if (!top.has(step.id)) continue;
    const tiles = [...attachments.map((attachment, i) => ({ id: attachment.id, number: attachmentNumberOf(step, i), name: attachment.name }))];
    for (const tile of tiles) {
      const name = `Step ${tile.number}`;
      add({ key: { kind: "step", id: tile.id }, size: "step", name, place: placeNameOf(tile.number, KIND_NAME.file), badge: tile.number, title: tile.name, snapshot: { type: "document", title: tile.name, note: STEP_GROUP_COPY.partOf(step.number), payload: {}, source }, ref: { id: tile.id, name } });
    }
  }

  /* SW-05 (README Decision 17): a piece without a number is named by its title and where it sits. */
  const sessionNumber = new Map(groups.map((group) => [groupKey(group), group.number]));
  for (const piece of built) {
    const number = piece.session ? sessionNumber.get(piece.session) : undefined;
    const name = number ? `${piece.entry.title} · ${PLACEMENT_COPY.builtIn(number)}` : piece.entry.title;
    const { step } = piece.entry;
    add({ key: { kind: "step", id: step.id }, size: "step", name, badge: "·", title: piece.entry.title, snapshot: { type: step.kind, title: piece.entry.title, note: null, payload: { text: step.text, model: step.model, tool: step.tool }, source }, ref: { id: step.id, name } });
  }
  for (const [key, entries] of Object.entries(setup)) {
    const number = sessionNumber.get(key);
    for (const entry of entries) {
      const name = number ? `${entry.name} · ${PLACEMENT_COPY.setupOf(number)}` : entry.name;
      views.set(keyOf({ kind: "step", id: entry.id }), { key: { kind: "step", id: entry.id }, size: "step", name, badge: "·", title: entry.name, snapshot: { type: entry.kind, title: entry.name, note: null, payload: {}, source }, ref: { id: entry.id, name } });
    }
  }

  for (const group of shownGroups(groups)) {
    const key = groupKey(group);
    const name = `Session ${group.number}`;
    const first = [...walk(steps)].find((entry) => group.stepNumbers.includes(entry.step.number))?.step.id ?? null;
    const own = steps.filter((entry) => group.stepNumbers.includes(entry.step.number));
    const nodes = fitted(own.flatMap(copyNodesOf));
    views.set(keyOf({ kind: "session", key }), {
      key: { kind: "session", key },
      size: "session",
      name,
      badge: `S${group.number}`,
      title: null,
      snapshot: {
        type: "session",
        title: group.title || null,
        note: null,
        payload: { model: group.model, tool: group.tool },
        steps: group.stepNumbers.map((number) => ({ number, title: titles.get(number) ?? "" })),
        ...(nodes ? { nodes } : null),
        source,
      } as PieceView["snapshot"],
      ref: { key, name, firstStep: first },
    });
  }

  const parts = listPartsOf(making, groups, "noon");
  for (const part of parts?.list ?? []) {
    const key = part.view.key;
    const name = part.title;
    const sessions = fitted(
      part.sessions.flatMap((session) => {
        const group = shownGroups(groups).find((candidate) => groupKey(candidate) === session);
        if (!group) return [];
        return [{ key: session, title: group.title || null, model: group.model, source: { tool: group.tool, date: group.startedAt }, nodes: steps.filter((entry) => group.stepNumbers.includes(entry.step.number)).flatMap(copyNodesOf) }];
      }),
    );
    views.set(keyOf({ kind: "part", key }), {
      key: { kind: "part", key },
      size: "part",
      name,
      badge: part.view.label.replace(/^Part\s*/, "P"),
      title: null,
      snapshot: {
        type: "part",
        title: part.view.name || null,
        note: null,
        payload: {},
        steps: part.sessions.map((session) => ({ number: views.get(keyOf({ kind: "session", key: session }))?.badge ?? "", title: "" })),
        ...(sessions ? { sessions } : null),
        source,
      } as PieceView["snapshot"],
      ref: { key, name, keys: part.sessions },
    });
  }

  return { get: (key) => views.get(keyOf(key)) ?? null, steps: stepViews };
}
