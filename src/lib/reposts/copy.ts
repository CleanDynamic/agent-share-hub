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
  /** RP-03: the line over a card, and its people. */
  line: (names: readonly string[], others: number) => `${others > 0 ? `${names[0]} and ${others} others` : names.join(" and ")} reposted`,
  you: "You",
  youWithin: "you",
  someone: "Someone",
  byBuilder: "Reposted by the builder",
  others: (count: number) => `and ${count} ${count === 1 ? "other" : "others"}`,
  /** RP-03: what a repost says when it is done, undone, or couldn't be. */
  done: "Reposted",
  doneUndo: "Undo",
  undone: "Repost undone.",
  failed: "Couldn't repost. Your words are still here.",
  failedPlain: "Couldn't repost. Try again.",
  undoFailed: "Couldn't undo your repost. Try again.",
  signIn: "Sign in to repost",
  /** RP-03: the window. */
  close: "Close",
  what: { step: "This step", session: "This session", build: "Whole build", post: "Their post", alone: "This post" },
  whatLine: {
    step: (number: string, title: string) => (title ? `Step ${number}, ${title}` : `Step ${number}`),
    session: (number: number, steps: number) => `Session ${number}, ${steps} ${steps === 1 ? "step" : "steps"}`,
    build: (sessions: number, steps: number) => [sessions > 0 ? `${sessions} ${sessions === 1 ? "session" : "sessions"}` : null, `${steps} ${steps === 1 ? "step" : "steps"}`].filter(Boolean).join(", "),
    post: "With its words",
  },
  whatLabel: "What to repost",
  /** RP-03: who it goes to. */
  whoLabel: "Who it goes to",
  followers: "Followers",
  followersLine: "In Following and on your profile",
  /** RP-03: a session's card, and the line under a step's tile. */
  session: (number: number) => `Session ${number}`,
  facts: (steps: number, outputs: number) => [`${steps} ${steps === 1 ? "step" : "steps"}`, outputs > 0 ? `${outputs} ${outputs === 1 ? "output" : "outputs"}` : null].filter(Boolean).join(" · "),
  buildFacts: (sessions: number, steps: number) => [sessions > 0 ? `${sessions} ${sessions === 1 ? "session" : "sessions"}` : null, steps > 0 ? `${steps} ${steps === 1 ? "step" : "steps"}` : null].filter(Boolean).join(" · "),
  moreSteps: (count: number) => `${count} more ${count === 1 ? "step" : "steps"}`,
  sentWith: (count: number) => `${count} ${count === 1 ? "piece" : "pieces"} sent with it`,
  made: (name: string, more: number) => `Made ${name}${more > 0 ? ` and ${more} more` : ""}`,
  /** RP-03: a reposted step's or session's own card. */
  openStep: "Open step",
  openSession: "Open session",
  openBuild: "Open build",
  copyLink: "Copy link",
  copyFailed: "Couldn't copy. Try again.",
  /** The work isn't there any more. */
  gone: { step: "Step removed", session: "Session removed", build: "Build removed", post: "Post removed" },
  rebuilds: (count: number) => `${count.toLocaleString("en-GB")} ${count === 1 ? "rebuild" : "rebuilds"}`,
} as const;
