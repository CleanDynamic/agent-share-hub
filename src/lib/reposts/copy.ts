// The words of reposts and threads (design/reference/reposts/README.md, "Words" and "States"). Every string the series shows is here.
export const REPOST_COPY = {
  repost: "Repost",
  undo: "Undo repost",
  noun: ["repost", "reposts"],
  /** RP-01: Rebuild, first in a card's More, and its count on the build line. */
  rebuild: "Rebuild",
  /** RP-02: what a write says when it can't be done. The database's own refusals ("That work is not posted, so…") are said as they are. */
  refused: "That can't be reposted.",
  notYours: "That isn't yours to change.",
  tooMuchWork: "A thread holds 20 pieces of work.",
  noCopy: "That step is changing. Try again in a moment.",
  rebuilds: (count: number) => `${count.toLocaleString("en-GB")} ${count === 1 ? "rebuild" : "rebuilds"}`,
} as const;
