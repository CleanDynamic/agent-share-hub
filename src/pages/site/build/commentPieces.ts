/* CS-07: the build page's `PieceDirectory`: what each step, session and part is called, and what it looks like now, for the comment box.

   Built from what the page already holds: the reader's steps, the session groups and `builds.making` (the parts). Pure. */

import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { groupKey, shownGroups, type SessionGroup } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import type { PieceKey } from "@/lib/social";

import { listPartsOf } from "../compose/partsModel";

interface DirectoryInput {
  steps: readonly ReaderStep[];
  groups: readonly SessionGroup[];
  making: unknown;
  build: { id: string; title?: string | null; slug: string | null };
}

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
        source,
      },
      ref: { key, name, firstStep: first },
    });
  }

  const parts = listPartsOf(making, groups, "noon");
  for (const part of parts?.list ?? []) {
    const key = part.view.key;
    const name = part.title;
    views.set(keyOf({ kind: "part", key }), {
      key: { kind: "part", key },
      size: "part",
      name,
      badge: part.view.label.replace(/^Part\s*/, "P"),
      title: null,
      snapshot: { type: "part", title: part.view.name || null, note: null, payload: {}, steps: part.sessions.map((session) => ({ number: views.get(keyOf({ kind: "session", key: session }))?.badge ?? "", title: "" })), source },
      ref: { key, name, keys: part.sessions },
    });
  }

  return { get: (key) => views.get(keyOf(key)) ?? null, steps: stepViews };
}
