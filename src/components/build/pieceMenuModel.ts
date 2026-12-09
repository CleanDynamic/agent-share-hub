/* CS-05: the piece menu's items and their order, per size. Pure.

   One menu, the same items in the same order, on every piece of every size. An item that does not apply to a size is left out
   (never greyed); the builder sees Edit in place of Suggest an edit. */

import type { WorkSize } from "@/lib/openbuilds/types";

export type PieceItem = "copy" | "copyLink" | "comment" | "suggest" | "edit" | "addToDraft" | "save" | "rebuild";

/** The order is the spec's. `suggest` and `edit` share a place: a builder gets `edit`. */
const ORDER: readonly PieceItem[] = ["copy", "copyLink", "comment", "suggest", "edit", "addToDraft", "save", "rebuild"];

/**
 * What applies to each size. A build has no stored place for a suggestion (a suggestion edits one piece), so it has Edit for its
 * builder and no Suggest an edit. A part (a group of sessions) has no saved form and no draft form of its own: Add to a draft
 * copies its sessions, Save is left out.
 */
const APPLIES: Record<WorkSize, ReadonlySet<PieceItem>> = {
  step: new Set(ORDER),
  session: new Set(ORDER),
  part: new Set<PieceItem>(["copy", "copyLink", "comment", "suggest", "edit", "addToDraft", "rebuild"]),
  build: new Set<PieceItem>(["copy", "copyLink", "comment", "edit", "addToDraft", "save", "rebuild"]),
};

export function pieceMenuItems(size: WorkSize, viewerIsBuilder: boolean, setup = false): PieceItem[] {
  return ORDER.filter((item) => APPLIES[size].has(item) && (viewerIsBuilder ? item !== "suggest" : item !== "edit") && !(setup && SETUP_LEAVES.has(item)));
}

/**
 * SW-05 Part 5: a session's setup item is a fact about the session, not a step: Copy, Copy link, Comment on this, Suggest an edit (Edit
 * for its builder) and Save. Add to a draft and Rebuild from here are left out, never greyed (CS-05).
 */
export const SETUP_LEAVES: ReadonlySet<PieceItem> = new Set<PieceItem>(["addToDraft", "rebuild"]);

/**
 * The contextual extras after a separator, in this order, each only where it applies: in an OpenBuilds post, "Show replies on this
 * step" (CS-05); on a tile inside a step, "Open Step 2" (SW-03 P3). The seven items above keep their order.
 */
export type PieceExtra = "showReplies" | "openStep";

export function pieceMenuExtras(size: WorkSize, context: { inPost?: boolean; inStep?: boolean }): PieceExtra[] {
  if (size !== "step") return [];
  return [...(context.inPost ? (["showReplies"] as const) : []), ...(context.inStep ? (["openStep"] as const) : [])];
}

export const PIECE_MENU_COPY = {
  copy: "Copy",
  copyLink: "Copy link",
  /** "Comment on this step"; a build is only "Comment". */
  comment: (size: WorkSize) => (size === "build" ? "Comment" : `Comment on this ${size}`),
  /** In an OpenBuilds post the same item is a reply. */
  reply: (size: WorkSize) => `Reply on this ${size}`,
  suggest: "Suggest an edit",
  edit: "Edit",
  addToDraft: "Add to a draft",
  save: "Save",
  unsave: "Unsave",
  rebuild: "Rebuild from here",
  /** CS-09: nobody should expect only the steps after this one. */
  rebuildHint: "Copies the whole build",
  showReplies: "Show replies on this step",
  /** SW-03 P3: on a tile inside a step, the step it is part of. */
  openStep: (number: string) => `Open Step ${number}`,
  newDraft: "New draft",
  options: (name: string) => `${name} options`,
} as const;
