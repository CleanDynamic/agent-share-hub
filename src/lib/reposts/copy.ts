// The words of reposts and threads (design/reference/reposts/README.md, "Words" and "States"). Every string the series shows is here.
export const REPOST_COPY = {
  repost: "Repost",
  undo: "Undo repost",
  /** RP-08: where more than one thing can be reposted, which: "Repost Step 4". */
  repostOf: (name: string) => `Repost ${name}`,
  undoOf: (name: string) => `Undo repost of ${name}`,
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
  /** RP-03: a profile's filter, and one with none. */
  profile: { filter: "Reposts", none: "No reposts yet." },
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
  session: (number: number | string) => `Session ${number}`,
  facts: (steps: number, outputs: number) => [`${steps} ${steps === 1 ? "step" : "steps"}`, outputs > 0 ? `${outputs} ${outputs === 1 ? "output" : "outputs"}` : null].filter(Boolean).join(" · "),
  buildFacts: (sessions: number, steps: number) => [sessions > 0 ? `${sessions} ${sessions === 1 ? "session" : "sessions"}` : null, steps > 0 ? `${steps} ${steps === 1 ? "step" : "steps"}` : null].filter(Boolean).join(" · "),
  moreSteps: (count: number) => `${count} more ${count === 1 ? "step" : "steps"}`,
  sentWith: (count: number) => `${count} ${count === 1 ? "piece" : "pieces"} sent with it`,
  made: (name: string, more: number) => `Made ${name}${more > 0 ? ` and ${more} more` : ""}`,
  /** RP-03: a reposted step's or session's own card. */
  openStep: "Open step",
  openSession: "Open session",
  openBuild: "Open build",
  /** RP-01: a rebuild's card says what it is. */
  openRebuild: "Open rebuild",
  copyLink: "Copy link",
  copyFailed: "Couldn't copy. Try again.",
  /** The work isn't there any more. */
  gone: { step: "Step removed", session: "Session removed", build: "Build removed", post: "Post removed" },
  /** RP-04: why a post's words, or the work under them, aren't shown. */
  withheld: { removed: "Post removed", blocked: "Post from someone you blocked", unavailable: "Post unavailable", hidden: "Post hidden" },
  withheldWork: (of: "build" | "session" | "step" | "part", state: "step" | "session" | "build" | "builder" | "blocked" | "unavailable" | "hidden") => {
    const name = { step: "Step", session: "Session", build: "Build", part: "Part" };
    if (state === "builder") return "Removed by the builder";
    if (state === "blocked") return `${name[of]} from someone you blocked`;
    if (state === "unavailable") return `${name[of]} unavailable`;
    if (state === "hidden") return `${name[of]} hidden`;
    return `${name[state]} removed`;
  },
  /** RP-09: the work isn't as it was passed on. "Changed since · See Step 4 now"; a session is live, so it says how many steps it has. */
  changed: "Changed since",
  stepsNow: (count: number) => `${count} ${count === 1 ? "step" : "steps"} now`,
  /** RP-09: in the window, when the step was edited while the words were being written. */
  changedHere: "This step changed.",
  /** RP-09: the build couldn't be read, which isn't the same as gone. */
  unread: "Couldn't load this build.",
  step: (number: string) => `Step ${number}`,
  theStep: "the step",
  /** RP-09: its builder takes it out of someone's post. */
  removeWork: {
    item: "Remove my work from this post",
    ask: "Remove your work from this post?",
    line: "The words stay. You can't put it back in this post.",
    remove: "Remove",
    done: "Your work is out of that post.",
    failed: "Couldn't remove your work. Try again.",
  },
  /** RP-04: the words between the newest and the original. */
  earlier: (count: number) => `${count} earlier ${count === 1 ? "post" : "posts"}`,
  hideEarlier: "Hide earlier posts",
  /** RP-04: the window's words, and leaving with some. */
  words: "Add your words",
  posted: "Posted",
  keep: { ask: "Keep these words?", keep: "Keep draft", discard: "Discard", go: "Continue writing" },
  /** RP-04: who it goes to, when that is a space: the New post window has the last press. */
  spaceLine: "Opens Start a post with this in it",
  /** RP-04: the reply box under words about a request: what is written there answers the request. */
  replyTo: (name: string, question: boolean) => (name ? `Reply to ${name}'s ${question ? "question" : "request"}` : `Reply to the ${question ? "question" : "request"}`),
  replied: "Replied.",
  /** RP-04: a card its writer sees while the check runs. */
  checking: "Checking",
  /** RP-04: a repost's own page. */
  page: "Post",
  openPost: "Open post",
  openOriginal: { build: "Open build", session: "Open session", step: "Open step", post: "Open the post it is about" },
  /** RP-05: work of the writer's own: in the box, on a card and in a reply. */
  attach: "Attach work",
  attachDone: "Done",
  own: {
    fromDraft: (title: string, day: string) => `From your draft ${title} · Snapshot of ${day}`,
    fromBuild: (title: string) => `From your build ${title}`,
    draft: (title: string, day: string | null) => (day ? `${title} · Draft, ${day}` : `${title} · Draft`),
    private: "Readers get a copy. The rest of your draft stays private.",
    remove: (name: string) => `Remove ${name}`,
    untitled: "Untitled build",
    size: { build: "Build", part: "Part", session: "Session", step: "Step" },
    unread: "Couldn't read this. It is read again when you post.",
    tooMany: (most: number) => `A post holds ${most} pieces of work.`,
    /** A copy opened. */
    open: (name: string) => `Open ${name}`,
    copy: "Copy",
    copied: "Copied.",
    addToDraft: "Add to a draft",
  },
  /** RP-08: the same, on a build's comment. */
  comment: {
    tooMany: (most: number) => `A comment holds ${most} pieces of work.`,
    noPart: "A part can't go on a comment. Attach one of its sessions instead.",
  },
  /** RP-06: a thread: written, on a card and on its page. */
  thread: {
    add: "Add another post",
    box: (n: number) => `Post ${n}`,
    remove: (n: number) => `Remove post ${n}`,
    place: (n: number, of: number) => `Post ${n} of ${of}`,
    page: (name: string) => (name ? `${name}'s thread` : "Thread"),
    more: "Add to the thread",
    next: "Next post",
    post: "Post",
    added: "Posted",
    addFailed: "Couldn't post. Your words are still here.",
    replyingTo: (n: number) => `Replying to post ${n}`,
    replyingToRemoved: "Replying to a post that was removed",
    replyTo: (n: number) => `Reply to post ${n}`,
    deletePost: "Delete post",
    deleteThread: "Delete thread",
    askPost: "Delete this post?",
    askThread: "Delete this thread?",
    askLine: "Other people's replies stay.",
    delete: "Delete",
    cancel: "Cancel",
    deleted: { post: "Post deleted.", thread: "Thread deleted." },
    deleteFailed: "Couldn't delete. Try again.",
  },
  rebuilds: (count: number) => `${count.toLocaleString("en-GB")} ${count === 1 ? "rebuild" : "rebuilds"}`,
} as const;
