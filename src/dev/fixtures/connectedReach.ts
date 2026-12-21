/* CN-03: where Step 4 of the bakery travelled, for the dev page's `&reach=1` (`ConnectedDemo.tsx`): two comments the reader has not
   seen, two posts about it and three rebuilds that changed it (@rhys 2 Dec, @ana 4 Dec, @lee 5 Dec), each with its words marked
   against the bakery's. Every other step travelled nowhere, so it draws the row it drew before (F5). DEV ONLY. */

import type { StepReachValue } from "@/components/build/StepReach";
import type { StepRebuild } from "@/lib/build/stepRebuilds";
import type { NodeTree } from "@/lib/build/types";
import { snapshotOfNode } from "@/lib/build/useThis";
import { markChanges } from "@/lib/social/work";

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

const EDITS: readonly { handle: string; at: string; change: string; text: (was: string) => string; model?: string }[] = [
  { handle: "rhys", at: "2026-12-02T10:00:00Z", change: "Opus 5.5", text: (was) => was, model: "Opus 5.5" },
  { handle: "ana", at: "2026-12-04T10:00:00Z", change: "Plain CSS in place of Tailwind", text: (was) => was.replace("Tailwind 4. Put the theme in app/globals.css with @theme.", "plain CSS. Put the theme in app/theme.css as custom properties.") },
  { handle: "lee", at: "2026-12-05T10:00:00Z", change: "Deploys to Netlify", text: (was) => `${was} Then deploy it to Netlify.` },
];

/** Step 4's rebuilds, oldest first. */
export function connectedStepRebuilds(tree: readonly NodeTree[], stepId = "b4"): StepRebuild[] {
  const node = flat(tree).find((one) => one.id === stepId);
  if (!node) return [];
  const mine = snapshotOfNode(node);
  const was = mine.payload.text ?? "";
  return EDITS.map((edit) => {
    const payload = { ...(node.payload as Record<string, unknown>), text: edit.text(was), ...(edit.model ? { model: edit.model } : null) };
    const snapshot = snapshotOfNode({ type: node.type, title: node.title, payload } as never);
    return {
      buildId: `rebuild-${edit.handle}`,
      slug: `bakery-homepage-${edit.handle}`,
      title: "Bakery homepage",
      handle: edit.handle,
      at: edit.at,
      nodeId: `${edit.handle}-${stepId}`,
      number: "4",
      snapshot,
      marked: markChanges(was, snapshot.payload.text ?? ""),
      change: edit.change,
    };
  });
}

/** The page's reach, as `BuildPage` gives it, for Step 4 only. `openRebuilds` starts that step's rebuilds open. */
export function connectedReach(tree: readonly NodeTree[], openRebuilds?: string | null): StepReachValue {
  return {
    slug: "bakery-homepage",
    unseen: new Map([["b4", [{ id: "k2", at: "2026-11-20T10:00:00Z" }, { id: "k3", at: "2026-11-21T09:00:00Z" }]]]),
    posts: new Map([["b4", ["/openbuilds/topics/t-tailwind", "/openbuilds/topics/t-netlify"]]]),
    rebuilds: new Map([["b4", connectedStepRebuilds(tree)]]),
    onOpenThread: () => undefined,
    actionsFor: (rebuild) => ({ build: { id: rebuild.buildId, slug: rebuild.slug, title: rebuild.title }, rebuild: () => undefined, draft: () => ({ kind: "copy", snapshot: {} }) as never }),
    ...(openRebuilds ? { openRebuilds } : null),
  };
}
