/* CS-07: the build page's `PieceDirectory`: what each step, session and part is called, and what it looks like now, for the comment box.

   Built from what the page already holds: the reader's steps, the session groups and `builds.making` (the parts). Pure. */

import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { groupKey, shownGroups, type SessionGroup } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { NODES_MAX_BYTES, snapshotBytes } from "@/lib/library/savedItems";
import type { PieceKey } from "@/lib/social";

import { listPartsOf } from "../compose/partsModel";

interface DirectoryInput {
  steps: readonly ReaderStep[];
  groups: readonly SessionGroup[];
  making: unknown;
  build: { id: string; title?: string | null; slug: string | null };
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

/** The nodes of a piece, or nothing when they would not fit a comment's copy (`SNAPSHOT_MAX_BYTES`): the copy then lists its steps, as before. */
const fitted = <T,>(value: T): T | null => (snapshotBytes(value) <= NODES_MAX_BYTES ? value : null);

const keyOf = (key: PieceKey): string => (key.kind === "step" ? `step:${key.id}` : `${key.kind}:${key.key}`);

function* walk(steps: readonly ReaderStep[]): Generator<ReaderStep> {
  for (const entry of steps) {
    yield entry;
    yield* walk(entry.children);
    yield* walk(entry.sentWith);
  }
}

export function buildPieceDirectory({ steps, groups, making, build }: DirectoryInput): PieceDirectory {
  const source = { build_id: build.id, build_title: build.title ?? null, build_slug: build.slug };
  const views = new Map<string, PieceView>();
  const stepViews: PieceView[] = [];
  const titles = new Map<string, string>();

  for (const entry of walk(steps)) {
    const { step } = entry;
    const view: PieceView = {
      key: { kind: "step", id: step.id },
      size: "step",
      name: `Step ${step.number}`,
      badge: step.number,
      title: entry.title,
      snapshot: { type: step.kind, title: entry.title, note: null, payload: { text: step.text, model: step.model, tool: step.tool }, source },
      ref: { id: step.id, name: `Step ${step.number}` },
    };
    titles.set(step.number, entry.title);
    if (!views.has(keyOf(view.key))) {
      views.set(keyOf(view.key), view);
      stepViews.push(view);
    }
  }

  for (const group of shownGroups(groups)) {
    const key = groupKey(group);
    const name = `Session ${group.number}`;
    const first = [...walk(steps)].find((entry) => group.stepNumbers.includes(entry.step.number))?.step.id ?? null;
    const own = steps.filter((entry) => group.stepNumbers.includes(entry.step.number));
    const nodes = fitted(own.map(copyNodeOf));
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
        return [{ key: session, title: group.title || null, model: group.model, source: { tool: group.tool, date: group.startedAt }, nodes: steps.filter((entry) => group.stepNumbers.includes(entry.step.number)).map(copyNodeOf) }];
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
