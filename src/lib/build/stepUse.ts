/* CN-12: Use this from Compare: another build's step, taken into the reader's own matched step through CS-08's panel.

   The address is the composer's own (`/compose/<build>?use=step:…`), and the step is handed to the panel in a suggestion's shape, as a
   reply's suggestion is. It is not one: its words are its own (`stepUseWords`), its credit is "From <build> by @<builder>", and no
   comment is marked used. */

import { supabase } from "@/integrations/supabase/client";
import type { BuildComment } from "@/lib/social";

import { NODE_COLUMNS } from "./nodes";
import type { BuildNode, NodeTree } from "./types";
import { USE_THIS_COPY, snapshotOfNode } from "./useThis";

const PREFIX = "step:";

export const stepUseId = (ownNodeId: string, otherNodeId: string): string => `${PREFIX}${ownNodeId}:${otherNodeId}`;

export function parseStepUseId(value: string | null): { own: string; other: string } | null {
  if (!value?.startsWith(PREFIX)) return null;
  const [own, other, more] = value.slice(PREFIX.length).split(":");
  return own && other && more === undefined ? { own, other } : null;
}

export interface StepToUse {
  comment: BuildComment;
  /** The other build's title, and its builder's handle when it has one. */
  build: string;
  by: string | null;
}

const flat = (tree: readonly NodeTree[]): NodeTree[] => tree.flatMap((node) => [node, ...flat(node.children ?? [])]);

/** The other build's step as the panel reads it. Null when either step is gone, or the reader can't see the build. */
export async function readStepToUse(useId: string, buildId: string, tree: readonly NodeTree[]): Promise<StepToUse | null> {
  const ids = parseStepUseId(useId);
  const own = ids ? flat(tree).find((node) => node.id === ids.own) : undefined;
  if (!ids || !own) return null;
  const read = await supabase.from("build_nodes").select(NODE_COLUMNS).eq("id", ids.other).maybeSingle();
  const node = read.data as unknown as BuildNode | null;
  if (read.error || !node || node.type !== own.type) return null;
  const header = await supabase.from("builds").select("title, creator_id").eq("id", node.build_id).maybeSingle();
  if (header.error || !header.data) return null;
  const { title, creator_id } = header.data as { title: string | null; creator_id: string };
  const person = await supabase.from("profiles").select("username").eq("id", creator_id).maybeSingle();
  const by = (person.data as { username: string | null } | null)?.username?.trim() || null;
  const now = snapshotOfNode(own);
  return {
    build: title?.trim() || "Untitled build",
    by,
    comment: {
      id: useId,
      buildId,
      nodeId: own.id,
      parentId: null,
      authorId: creator_id,
      author: by ? { id: creator_id, username: by, displayName: null, avatarUrl: null } : null,
      body: "",
      isHidden: false,
      createdAt: node.created_at,
      editedAt: null,
      workKind: "suggestion",
      snapshot: { ...snapshotOfNode(node), was: { title: now.title, payload: now.payload } } as unknown as BuildComment["snapshot"],
      usedAt: null,
      deletedAt: null,
    },
  };
}

/** What the reader's step gains: "From Loaf by @maya". Nothing when the builder has no handle: a credit names someone. */
export const stepUseCredit = (from: Pick<StepToUse, "build" | "by">): Record<string, unknown> => ({ kind: "from", by: from.by ?? "", build: from.build });

export const STEP_USE_COPY = {
  line: (place: string, build: string) => `Use this step from ${build} as ${place}`,
  take: "Use this",
  took: (place: string, build: string) => `Used a step from ${build} as ${place}`,
} as const;

/** The panel's words for it. */
export const stepUseWords = (place: string, build: string) => ({
  line: STEP_USE_COPY.line(place, build),
  was: USE_THIS_COPY.now(place),
  incoming: build,
  now: USE_THIS_COPY.now(place),
  labels: { use: STEP_USE_COPY.take, both: USE_THIS_COPY.both, only: STEP_USE_COPY.take, mine: USE_THIS_COPY.keepMine },
  keepMine: USE_THIS_COPY.keepMine,
  after: null,
  gone: "One of these two steps is gone, so there is nothing to use.",
});
