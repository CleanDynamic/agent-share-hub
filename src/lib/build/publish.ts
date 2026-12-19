// Publishing a build: the one write that makes a record readable, and the question asked before it.
//
// THE QUESTION IS PLAIN: a title, and at least one step (publishCheck.ts). Cost, prerequisites, audience, links, a cover
// and a description are the builder's to add, and nothing about them stands between a builder and a live page. Nothing is
// scored.

import { UNTITLED_TITLE, hasPlacedStep, hasTitle, publishNeeds, type PublishNeed } from "./publishCheck";
import { getBuildHeader, updateBuild } from "./builds";
import { refusePrivateFiles } from "./draftFiles";
import type {
  Build,
  BuildPatch,
  BuildStatus,
  NodeTree,
} from "./types";

export { UNTITLED_TITLE, hasTitle };

/** SV-07 P8: what every publish path says when the build has no title. */
export const NO_TITLE = "Give the build a title before you post it.";

/** UX-01 P2: what a live build's title field says when it is emptied, or set back to the one a new draft is given. */
export const LIVE_NEEDS_TITLE = "A posted build needs a title.";

/** UX-01 P2: a build that is live (published or in the Gallery) keeps a title: saving none, or "Untitled build", is refused. A draft's may be emptied. */
export const refusesLiveTitle = (status: string | null | undefined, title: string | null | undefined): boolean => (status === "published" || status === "gallery") && !hasTitle(title);

/** The columns publishReadiness reads, so a caller can pass a stub. */
export type PublishSource = Pick<Build, "title">;

export interface PublishReadiness {
  /** True when nothing is missing. */
  ready: boolean;
  /**
   * What is missing, in order. Empty when ready. These are instructions to the builder, never verdicts on the build.
   */
  blocking: PublishNeed[];
  /**
   * One sentence naming the first missing piece, for the disabled control to show. null when ready.
   */
  reason: string | null;
}

/**
 * Whether this build can be posted, and if not, what is missing: a title and one step.
 *
 * `tree` is the PLACED tree. Tray nodes do not count: unplaced material is not part of the build.
 */
export function publishReadiness(build: PublishSource, tree: NodeTree[]): PublishReadiness {
  const blocking = publishNeeds({ title: build.title, hasStep: hasPlacedStep(tree) });
  return {
    ready: blocking.length === 0,
    blocking,
    reason: blocking.length === 0 ? null : publishReason(blocking),
  };
}

/**
 * "To publish, add the one line that says what this does for someone."
 *
 * One item, not a list: a control's tooltip that enumerates three things is a
 * control nobody reads. The first outstanding requirement is the next thing to
 * do, and the rest surface as they are cleared.
 */
function publishReason(blocking: PublishNeed[]): string {
  const remaining = blocking.length - 1;
  const tail =
    remaining > 0
      ? ` Then ${remaining} more thing${remaining === 1 ? "" : "s"} to go.`
      : "";
  return `${blocking[0].copy}.${tail}`;
}

/** The columns publishBuild reads before it decides what to write. */
/** SV-07 P8: with the title the caller holds, when it holds one; without it, the stored title is read. */
export type PublishTarget = Pick<Build, "id" | "status" | "published_at"> & { title?: string | null };

/**
 * The columns publishing writes, and only those.
 *
 * WHAT IT WILL NOT OVERWRITE:
 *
 * published_at is the date the record first became readable, so a creator who
 * edits and re-publishes keeps it. A second write would move the build to the
 * top of every "newest first" ordering on the site by doing nothing but saving
 * again.
 *
 * A build already at 'gallery' stays there. That status is editorial promotion
 * by an admin, not something a creator's own publish should undo — and re-
 * publishing is exactly what a creator does after acting on the gallery line
 * shown to them on the way out.
 *
 * The caller is expected to have asked publishReadiness first. Neither this nor
 * publishBuild re-checks it: they take the header alone, and the requirements
 * need the node tree.
 *
 * An empty patch means the build is already live and already dated. That is a
 * real outcome, not an error — a creator re-opening the confirmation to see
 * their link should not cost a write.
 */
export function publishPatch(build: PublishTarget): BuildPatch {
  const patch: BuildPatch = {};

  if (build.status !== "gallery") {
    patch.status = "published" satisfies BuildStatus;
  }
  if (!build.published_at) {
    patch.published_at = new Date().toISOString();
  }

  return patch;
}

/**
 * Set the build live.
 *
 * The compose workspace does not call this: it has unsaved header edits in
 * hand and folds publishPatch into the same row update, so a creator who types
 * their outcome and immediately clicks Publish gets one write rather than a
 * race between two. This is the standalone path, for a caller holding nothing
 * but an id.
 */
export async function publishBuild(build: PublishTarget): Promise<Build> {
  // SV-07 P8: a build with no title is not published, whoever asks: the title the caller holds, else the one stored.
  const title = build.title !== undefined ? build.title : (await getBuildHeader(build.id))?.title;
  if (!hasTitle(title)) throw new Error(NO_TITLE);
  // MC-06 follow-up: files a connected tool uploaded are private to the draft; readers could not open them.
  await refusePrivateFiles(build.id);
  const patch = publishPatch(build);

  // Already published, already dated: nothing to write, and an empty PATCH is
  // a PostgREST error rather than a no-op.
  if (Object.keys(patch).length === 0) {
    const row = await getBuildHeader(build.id);
    if (row) return row;
  }

  return updateBuild(build.id, patch);
}
