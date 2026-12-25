// The words of reposts and threads (design/reference/reposts/README.md, "Words" and "States"). Every string the series shows is here.
export const REPOST_COPY = {
  repost: "Repost",
  undo: "Undo repost",
  noun: ["repost", "reposts"],
  /** RP-01: Rebuild, first in a card's More, and its count on the build line. */
  rebuild: "Rebuild",
  rebuilds: (count: number) => `${count.toLocaleString("en-GB")} ${count === 1 ? "rebuild" : "rebuilds"}`,
} as const;
