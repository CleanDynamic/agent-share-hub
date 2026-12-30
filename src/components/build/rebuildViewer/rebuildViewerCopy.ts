// rebuildViewerCopy: every word the rebuild viewer says that the site does not already say elsewhere (VW-06). Each change's line is
// `serialiseChangeSet`'s, and "Not sure it is the same step" `treatmentWords`'. Sentence case, no em dashes.

const steps = (n: number): string => `${n} ${n === 1 ? "step" : "steps"}`;

export const REBUILD_VIEWER_COPY = {
  close: "Close",
  previous: "Previous change",
  next: "Next change",
  panel: "The rebuild",
  versions: "The step in the two builds",
  original: "Original",
  rebuild: "Rebuild",
  /** Over each version: "Original · @amara". */
  by: (name: string, handle: string | null) => (handle ? `${name} · @${handle}` : name),
  /** The original's builder, else its title. */
  from: (handle: string | null, title: string | null) => (handle ? `Rebuilt from @${handle}'s build` : `Rebuilt from ${title ?? "another build"}`),
  changed: (n: number, of: number) => (n > 0 && of > 0 ? `${n} of ${steps(of)} changed` : null),
  notInOriginal: "This step isn't in the original.",
  notInRebuild: "This step isn't in the rebuild.",
  notShared: "The code is not shared.",
  noWords: "This step has no words of its own.",
  also: (names: readonly string[]) => `Also changed: ${names.join(", ")}`,
  open: "Open",
  compare: "Compare",
  comment: "Comment on the rebuild",
  untitled: "The rebuild",
} as const;
