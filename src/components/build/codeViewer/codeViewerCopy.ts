// codeViewerCopy: every word the code viewer says that the site does not already say elsewhere (VW-05). "+2 −2" is `diffCounts`', "Copied"
// CODE_INSIDE_COPY's and "Code not shared" CODE_READER_COPY's. Sentence case, no em dashes.

const lines = (n: number): string => `${n.toLocaleString("en-GB")} ${n === 1 ? "line" : "lines"}`;

export const CODE_VIEWER_COPY = {
  close: "Close",
  previous: "Previous file",
  next: "Next file",
  panel: "The file",
  files: "Files",
  lines,
  changed: (by: string | null, from: string | null, counts: string) =>
    [`${by ? `Changed by Step ${by}` : "Changed"}${from ? ` against the version Step ${from} made` : " against the earlier version"}`, counts].join(" · "),
  copy: "Copy",
  copyFailed: "The code didn't copy.",
  download: "Download",
  madeBy: "Made by",
  changedBy: "Changed by",
  usedIn: "Used in",
  /** Read with a marked line, whose mark is not drawn as words. */
  added: "Added",
  removed: "Removed",
} as const;
