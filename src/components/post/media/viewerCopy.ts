// viewerCopy: every word the picture viewer says, in one place (PV-07). The phone layout and the desktop layout read from it, so a
// word is spelled once: the dialog's title, the round buttons, each action's accessible name with its count ("Comment, 3 comments"),
// the caption's two names, the counter and the Map's label. Sentence case, no em dashes.

export const VIEWER_COPY = {
  /** The dialog's title, read to a screen reader and not drawn. */
  title: "Pictures",
  close: "Close",
  previous: "Previous picture",
  next: "Next picture",
  actions: "Actions",
  comment: "Comment",
  rebuild: "Rebuild",
  like: "Like",
  unlike: "Unlike",
  save: "Save",
  unsave: "Unsave",
  share: "Share",
  commentBox: "Add a comment",
  openCaption: "Show the whole caption",
  closeCaption: "Show less of the caption",
  imageDescription: "Image description",
  mapLabel: "The build's Map",
  panel: "The post",
  /** The last of a panel's meta line: the build's pictures, without its Map. */
  picture: (n: number, of: number) => `picture ${n} of ${of}`,
  /** The nouns a count is read with. */
  nouns: { comment: ["comment", "comments"], rebuild: ["rebuild", "rebuilds"], like: ["like", "likes"] },
} as const;

/** "2 / 5": where the reader is among the build's items. */
export const viewerCounter = (index: number, count: number): string => `${index + 1} / ${count}`;

/** An action's accessible name with its count: "Like, 2 likes", or just "Like" when there are none. */
export function actionName(label: string, count: number | null | undefined, noun: readonly [string, string] | undefined): string {
  const shown = typeof count === "number" && count > 0 ? count : null;
  return shown !== null && noun ? `${label}, ${shown} ${shown === 1 ? noun[0] : noun[1]}` : label;
}

/** The meta line: its parts with a dot between them, starting with a capital; null when there are none. */
export function metaLine(parts: readonly (string | null | undefined)[]): string | null {
  const line = parts.filter(Boolean).join(" · ");
  return line ? line.charAt(0).toUpperCase() + line.slice(1) : null;
}
