/* CS-05: the piece menu's items and their order, per size. Pure.

   One menu, the same items in the same order, on every piece of every size. An item that does not apply to a size is left out
   (never greyed); the builder sees Edit in place of Suggest an edit. */

import type { WorkSize } from "@/lib/openbuilds/types";

export type PieceItem = "copy" | "copyLink" | "comment" | "suggest" | "edit" | "askHelp" | "addToDraft" | "save" | "watch" | "edits" | "rebuild";

/**
 * The order is the spec's. `suggest` and `edit` share a place: a builder gets `edit`. CM-04: "Ask for help with this piece" follows
 * Edit, for the builder only, on a step, a session or a part.
 */
const ORDER: readonly PieceItem[] = ["copy", "copyLink", "comment", "suggest", "edit", "askHelp", "addToDraft", "save", "watch", "edits", "rebuild"];
/** Items only the piece's builder sees. */
const BUILDER_ONLY: ReadonlySet<PieceItem> = new Set<PieceItem>(["edit", "askHelp"]);

/**
 * What applies to each size. A build has no stored place for a suggestion (a suggestion edits one piece), so it has Edit for its
 * builder and no Suggest an edit. A part (a group of sessions) has no saved form and no draft form of its own: Add to a draft
 * copies its sessions, Save is left out.
 */
const APPLIES: Record<WorkSize, ReadonlySet<PieceItem>> = {
  step: new Set(ORDER.filter((item) => item !== "watch" && item !== "edits")),
  session: new Set(ORDER.filter((item) => item !== "watch" && item !== "edits")),
  part: new Set<PieceItem>(["copy", "copyLink", "comment", "suggest", "edit", "askHelp", "addToDraft", "rebuild"]),
  /* CN-02 H29: Watch, with its four levels, on the build's menu; H24: Edits, behind EDIT_LOG_ENABLED. Each only where the page gives its action. */
  build: new Set<PieceItem>(["copy", "copyLink", "comment", "edit", "addToDraft", "save", "watch", "edits", "rebuild"]),
};

export function pieceMenuItems(size: WorkSize, viewerIsBuilder: boolean, setup = false): PieceItem[] {
  return ORDER.filter((item) => APPLIES[size].has(item) && (viewerIsBuilder ? item !== "suggest" : !BUILDER_ONLY.has(item)) && !(setup && SETUP_LEAVES.has(item)));
}

/**
 * SW-05 Part 5: a session's setup item is a fact about the session, not a step: Copy, Copy link, Comment on this, Suggest an edit (Edit
 * for its builder) and Save. Add to a draft and Rebuild from here are left out, never greyed (CS-05).
 */
export const SETUP_LEAVES: ReadonlySet<PieceItem> = new Set<PieceItem>(["addToDraft", "rebuild", "askHelp"]);

/**
 * The contextual extras after a separator, in this order, each only where it applies: in an OpenBuilds post, "Show replies on this
 * step" (CS-05); on a tile inside a step, "Open Step 2" (SW-03 P3). The seven items above keep their order.
 */
export type PieceExtra = "showReplies" | "openStep" | "hide" | "report";

/** CM-10: on a piece attached to a post, any size, Hide this work (moderators) and Report this work come last. */
export function pieceMenuExtras(size: WorkSize, context: { inPost?: boolean; inStep?: boolean; hide?: boolean; report?: boolean }): PieceExtra[] {
  const work: PieceExtra[] = [...(context.hide ? (["hide"] as const) : []), ...(context.report ? (["report"] as const) : [])];
  if (size !== "step") return work;
  return [...(context.inPost ? (["showReplies"] as const) : []), ...(context.inStep ? (["openStep"] as const) : []), ...work];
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
  /** CM-04: the builder's request for help, and the line under it. */
  askHelp: "Ask for help with this piece",
  askHelpHint: (size: WorkSize) => `Opens a post with this ${size} attached.`,
  addToDraft: "Add to a draft",
  save: "Save",
  unsave: "Unsave",
  /** CN-02 H29: the build's watch and its levels (README, H29 levels), loudest first. */
  watch: "Watch",
  watchLevels: { everything: "Everything", suggestions: "Suggestions only", mentions: "Only when mentioned", muted: "Mute" },
  /** CN-02 H24: the build's dated edits (off until Decision 6 is answered). */
  edits: "Edits",
  rebuild: "Rebuild from here",
  /** CS-09: nobody should expect only the steps after this one. */
  rebuildHint: "Copies the whole build",
  showReplies: "Show replies on this step",
  /** SW-03 P3: on a tile inside a step, the step it is part of. */
  openStep: (number: string) => `Open Step ${number}`,
  newDraft: "New draft",
  options: (name: string) => `${name} options`,
  /** CM-10: on a piece attached to a post. */
  report: "Report this work",
  hide: "Hide this work",
} as const;
