// What a post carries, as the database takes it (UX-04 Parts 2 and 3).
//
// Published work is REFERENCED: the row names the build, step, part or session and carries no copy. Work from a DRAFT is COPIED at
// attach time into the attachment's snapshot, under the rules SV-17's snapshots follow: a step as forkRules.methodOf copies it (the
// method, never the evidence), a session as addSession writes its tiles (prompt text and model). Attaching never makes a draft
// readable: the post's readers get the copy, and the database refuses someone else's draft outright.

import { getBuildHeader } from "@/lib/build/builds";
import { sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { getNodeTree } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { workstreamKeyOf } from "@/lib/build/workstreams";
import { partSnapshot, sessionSnapshot, snapshotBytes, stepSnapshot } from "@/lib/library/savedItems";
import { SNAPSHOT_MAX_BYTES } from "@/lib/social/work";
import { GROUP_NODES_MAX_BYTES, groupSnapshotOf } from "@/lib/build/groupSnapshot";
import { groupPlaces, shownNumberOf, stepGroups, STEP_GROUP_COPY } from "@/lib/build/stepGroups";

/** RP-02: what a piece is on a repost. A browser writes only `own`; the database works out the other two from what was pressed. */
type Role = { role?: "own" };

export type AttachmentInput =
  | ({ kind: "build"; buildId: string } & Role)
  | ({ kind: "part"; buildId: string; partKey: string } & Role)
  | ({ kind: "session"; buildId: string; sessionKey: string } & Role)
  | ({ kind: "step"; buildId: string; nodeId: string } & Role)
  | { kind: "media"; mediaPath: string; mediaKind: "image" | "video" | "file" }
  /** CS-10: a reply's suggested edit of one step of a published build. `snapshot` is the edited copy and keeps the piece as it was. */
  | { kind: "suggestion"; buildId: string; nodeId: string; snapshot: Record<string, unknown> }
  /** CM-06: a step written in the reply itself. It names no build: the snapshot is the step (replySteps.ts). */
  | { kind: "reply_step"; snapshot: Record<string, unknown> };

/** RP-02: words passed on, or answered, as a repost carries them. Nobody attaches one: only `create_repost` writes it. */
export type PassedOnPost = { kind: "post"; postId: string; role: "original" | "earlier" };

const findNode = (tree: readonly NodeTree[], id: string): NodeTree | null => {
  for (const node of tree) {
    if (node.id === id) return node;
    const inside = findNode(node.children ?? [], id);
    if (inside) return inside;
  }
  return null;
};

/**
 * SW-03a P4: a draft's step as a post copies it. A step's instruction is copied with its group (the tiles sent with it, within
 * `GROUP_NODES_MAX_BYTES`; outputs named, not copied), so the post draws the whole group; a tile inside a step is copied alone, with
 * its number and the place line "Step 2". A node in no group is copied as before.
 */
export function groupStepSnapshot(tree: NodeTree[], node: NodeTree, build: Parameters<typeof stepSnapshot>[1]): Record<string, unknown> {
  const own = stepSnapshot(node, build);
  const groups = stepGroups(tree);
  const place = groupPlaces(groups).get(node.id);
  if (!place) return own as unknown as Record<string, unknown>;
  if (place.piece.role !== "instruction") return { ...own, note: STEP_GROUP_COPY.partOf(place.group.number), number: shownNumberOf(place) };
  const sent = place.group.pieces.flatMap((piece) => {
    if (piece.role !== "sent") return [];
    const tile = findNode(tree, piece.id);
    if (!tile) return [];
    const copy = stepSnapshot(tile, build);
    return [{ id: tile.id, type: tile.type, title: copy.title, note: copy.note, payload: copy.payload as never, number: piece.number }];
  });
  const outputs = place.group.pieces.filter((piece) => piece.role === "output").map((piece) => ({ id: piece.id, number: piece.number, name: piece.name }));
  return groupSnapshotOf(own as never, place.group.number, sent, outputs, GROUP_NODES_MAX_BYTES) as unknown as Record<string, unknown>;
}

/** One attachment as create_post takes it. Reads the build only for work, and builds a copy only when the build is a draft. */
export async function attachmentPayload(input: AttachmentInput | PassedOnPost): Promise<Record<string, unknown>> {
  if (input.kind === "media") return { kind: "media", media_path: input.mediaPath, media_kind: input.mediaKind };
  if (input.kind === "post") return { kind: "post", ref_post_id: input.postId, role: input.role };
  // The database knows it by `"suggestion": true` in the snapshot (supabase/migrations/20261205120000_cs10_post_pieces.sql).
  if (input.kind === "suggestion") return { kind: "step", build_id: input.buildId, node_id: input.nodeId, snapshot: { ...input.snapshot, suggestion: true } };
  // CM-06: the reply's own step, stored as its snapshot alone (supabase/migrations/20261217120000_cm06_reply_steps.sql).
  if (input.kind === "reply_step") return { kind: "step", snapshot: { ...input.snapshot, reply_step: true } };

  const reference = {
    kind: input.kind,
    build_id: input.buildId,
    ...(input.kind === "step" ? { node_id: input.nodeId } : null),
    ...(input.kind === "part" ? { part_key: input.partKey } : null),
    ...(input.kind === "session" ? { session_key: input.sessionKey } : null),
    ...(input.role ? { role: input.role } : null),
  };

  // A build the writer cannot read (someone else's draft) reads as null: it goes as a reference and the database refuses it.
  const build = await getBuildHeader(input.buildId);
  if (!build || build.status !== "draft") return reference;

  const tree = await getNodeTree(build.id);
  const source = { buildId: build.id, buildTitle: build.title ?? null, buildSlug: build.slug ?? null, makerId: build.creator_id ?? null };

  if (input.kind === "step") {
    const node = findNode(tree, input.nodeId);
    return { ...reference, snapshot: node ? groupStepSnapshot(tree, node, build) : { type: "step", title: null, note: null, payload: {}, source } };
  }
  if (input.kind === "session") {
    return { ...reference, snapshot: sessionSnapshot(tree, input.sessionKey, build) };
  }
  if (input.kind === "part") {
    const stored = storedWorkstreamsOf(build.making);
    const meta = sessionsMetaOf(build.making);
    const sessions = Object.keys(meta)
      .filter((key) => workstreamKeyOf(meta[key], stored) === input.partKey)
      .map((key) => sessionSnapshot(tree, key, build));
    const whole = { title: stored.find((part) => part.key === input.partKey)?.name ?? null, sessions, source };
    // A post holds 256 KiB of copy (`post_attachments_snapshot_size`): a part too long to keep every step is kept as its prompts, as before CS-13b.
    return { ...reference, snapshot: snapshotBytes(whole) > SNAPSHOT_MAX_BYTES ? { ...whole, sessions: sessions.map(({ nodes: _nodes, ...rest }) => rest) } : whole };
  }
  // The whole build: its tiles as a part's children are stored.
  const root = { id: build.id, type: "build", title: build.title, note: null, payload: {}, children: tree } as unknown as NodeTree;
  return { ...reference, snapshot: partSnapshot(root, build) };
}
