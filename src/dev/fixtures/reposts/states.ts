// RP-09: every state of a repost at once, in Kit's Following, for a step, a session and a build: what `repostsDatabase` starts from. Who is
// blocked, and what is hidden, is in it too, so what a page may not show is known here by its words. DEV ONLY, all of it made up.
import type { SampleStart } from "./answers";
import { AMARA, ANA, KIT, LEE, MAYA, PRIYA, TOM, type PersonRow } from "./people";
import { WORDS, attachment, earlier, original, post, repost, under, type AttachmentRow, type SamplePostRow, type Size } from "./posts";
import { BUILDS, CALCULATOR_ID, DRAFT_SESSION, DRAFT_STEP, NODES, SESSION, STEP, ago, inbox, scottish } from "./work";

/** Words no answer may hold: a block, a moderator or a site admin keeps them from Kit. */
export const WITHHELD = {
  blocked: "Ana's own words, which someone who blocked Ana isn't shown.",
  unavailable: "Tom's own words, which someone Tom blocked isn't shown.",
  hidden: "Lee's own words, which a moderator hid.",
  step: "A step with somebody's key in it",
} as const;
export type StateName = "changed" | "removed" | "builder" | "draft" | "hidden-work" | "post-removed" | "further-removed" | "post-blocked" | "post-unavailable" | "post-hidden" | "all-gone" | "thread";

/** What the card says for each, for what was reposted: `null` where that state isn't one of its. */
export const SAYS: Record<StateName, (of: Size) => string | null> = {
  changed: (of) => ({ step: "Changed since · See Step 4 now", session: "3 steps now", build: null })[of],
  removed: (of) => ({ step: "Step removed", session: "Session removed", build: "Build removed" })[of],
  builder: () => "Removed by the builder",
  draft: () => "Build removed",
  "hidden-work": (of) => (of === "step" ? "Step hidden" : null),
  "post-removed": () => "Post removed",
  "further-removed": () => "1 earlier post",
  "post-blocked": () => "Post from someone you blocked",
  "post-unavailable": () => "Post unavailable",
  "post-hidden": () => "Post hidden",
  "all-gone": () => "Post removed",
  thread: () => "Step removed",
};

const NAMES = Object.keys(SAYS) as StateName[];
const group = { step: 6, session: 7, build: 8 } as const;
const idOf = (of: Size, name: StateName, n = 0) => `ce${group[of]}00000-0000-4000-8000-${String((NAMES.indexOf(name) + 1) * 10 + n).padStart(12, "0")}`;
/** The post on the page for a state: the one whose card it is. */
export const statePost = (of: Size, name: StateName): string => idOf(of, name);

/** The step as it was when it was reposted: Amara has changed the end of its prompt since, below what the tile shows. */
function before(row: AttachmentRow): AttachmentRow {
  const copy = structuredClone(row.snapshot) as { payload: { text?: string; prompt?: string } };
  const key = copy.payload.text ? "text" : "prompt";
  copy.payload[key] = `${copy.payload[key]} Keep the taper in a function of its own.`;
  return { ...row, snapshot: copy };
}

/** Every state, newest first in the order of `SAYS`, and nothing else in Following but the builds. */
export function everyState(of: Size): SampleStart & { posts: SamplePostRow[]; attachments: AttachmentRow[] } {
  const posts: SamplePostRow[] = [];
  const attachments: AttachmentRow[] = [];
  const at = (name: StateName) => 4 + NAMES.indexOf(name) * 3;
  const add = (name: StateName, who: PersonRow, body: string, ...rows: AttachmentRow[]): void => {
    posts.push(post(idOf(of, name), who, at(name), body, { is_repost: true, client_id: idOf(of, name, 9), like_count: 2 }));
    attachments.push(...rows);
  };
  /** Someone's words between Kit's and the work. Whoever wrote them stands on Maya's, whom Kit doesn't follow. */
  const middle = (name: StateName, who: PersonRow, body: string, extra: Partial<SamplePostRow> = {}): string => {
    const [furthest, theirs] = [idOf(of, name, 1), idOf(of, name, 2)];
    posts.push(post(furthest, MAYA, 40_000, WORDS.priya, { is_repost: true, client_id: idOf(of, name, 8) }), post(theirs, who, 39_000, body, { is_repost: true, client_id: idOf(of, name, 7), ...extra }));
    attachments.push(original(furthest, 0, of));
    if (!extra.deleted_at) attachments.push(earlier(theirs, furthest), original(theirs, 1, of));
    return theirs;
  };
  const gone = (name: StateName, position: number, removed: AttachmentRow["removed"]) => attachment(idOf(of, name), position, { kind: of, role: "original", removed, build_id: removed === "step" ? CALCULATOR_ID : null });

  const saved = original(idOf(of, "changed"), 0, of);
  add("changed", PRIYA, WORDS.priya, of === "step" ? before(saved) : of === "session" ? { ...saved, seen_steps: 2 } : saved);
  add("removed", PRIYA, "The order is the part I'd copy.", gone("removed", 0, of));
  add("builder", PRIYA, "Not how I'd write a tax engine.", gone("builder", 0, "builder"));
  add("draft", PRIYA, "Four piles is the right number.", attachment(idOf(of, "draft"), 0, {
    kind: of, role: "original", build_id: inbox.build.id,
    ...(of === "step" ? { node_id: DRAFT_STEP.p1n1, snapshot: { type: "prompt", title: "Sort the inbox into four piles", payload: {} } } : of === "session" ? { session_key: DRAFT_SESSION.p1s1, seen_steps: 1 } : null),
  }));
  if (of === "step") add("hidden-work", PRIYA, "Break it before someone else does.", attachment(idOf(of, "hidden-work"), 0, { kind: "step", role: "original", build_id: CALCULATOR_ID, node_id: STEP[11], snapshot: { type: "prompt", title: WITHHELD.step, payload: { text: WITHHELD.step } }, hidden_by: AMARA.id }));

  add("post-removed", KIT, WORDS.kit, earlier(idOf(of, "post-removed"), middle("post-removed", ANA, "", { deleted_at: ago(20) })), original(idOf(of, "post-removed"), 1, of));
  // The one nearest stands, and the one it stood on has gone.
  const [nearer, further] = [idOf(of, "further-removed", 2), idOf(of, "further-removed", 1)];
  posts.push(post(nearer, MAYA, 39_000, WORDS.priya, { is_repost: true, client_id: idOf(of, "further-removed", 7) }), post(further, LEE, 40_000, "", { is_repost: true, client_id: idOf(of, "further-removed", 8), deleted_at: ago(20) }));
  attachments.push(earlier(nearer, further), original(nearer, 1, of));
  add("further-removed", KIT, "Reading this one again.", earlier(idOf(of, "further-removed"), nearer), original(idOf(of, "further-removed"), 1, of));

  for (const [name, who, body, extra] of [
    ["post-blocked", ANA, WITHHELD.blocked, {}],
    ["post-unavailable", TOM, WITHHELD.unavailable, {}],
    ["post-hidden", LEE, WITHHELD.hidden, { hidden_by: AMARA.id, hidden_reason: "Rude" }],
  ] as const) add(name, KIT, WORDS.kit, earlier(idOf(of, name), middle(name, who, body, extra)), original(idOf(of, name), 1, of));
  add("all-gone", KIT, "Only my words are left.", earlier(idOf(of, "all-gone"), middle("all-gone", ANA, "", { deleted_at: ago(20) })), gone("all-gone", 1, of));

  const first = idOf(of, "thread");
  add("thread", PRIYA, "The first of three.", original(first, 0, of));
  posts.push(post(idOf(of, "thread", 1), PRIYA, at("thread"), "The second of three, which had a step on it.", under(first, { thread_position: 2 })), post(idOf(of, "thread", 2), PRIYA, at("thread"), "The third of three.", under(first, { thread_position: 3 })));
  attachments.push(attachment(idOf(of, "thread", 1), 0, { kind: "step", role: "own", removed: "step", build_id: scottish.id }));

  return {
    posts, attachments, reposts: [],
    builds: BUILDS.map((build) => (build.id === inbox.build.id ? { ...build, status: "draft" as const } : build)),
    nodes: NODES,
    blocks: [{ blocker_id: KIT.id, blocked_id: ANA.id }, { blocker_id: TOM.id, blocked_id: KIT.id }],
    hiddenSteps: [STEP[11]],
  };
}

/** Picture 25: five of them and nothing else, in its order. The times run down the feed, so its ages are not the picture's. */
export function statesPicture(): SampleStart {
  const all = everyState("step");
  const shown = (["changed", "removed", "builder", "post-removed", "post-blocked"] as const).map((name) => statePost("step", name));
  // The five, and what they stand on: posts by people Kit doesn't follow or has blocked.
  const standsOn = new Set(all.attachments.filter((row) => row.role === "earlier").map((row) => row.ref_post_id));
  const posts = all.posts.filter((one) => shown.includes(one.id) || standsOn.has(one.id) || one.author_id === MAYA.id);
  return {
    ...all, posts: posts.map((one) => (one.id === shown[0] ? { ...one, like_count: 18, reply_count: 4 } : one)), attachments: all.attachments.filter((row) => posts.some((one) => one.id === row.post_id)),
    // A build with no day is in no feed, and is still posted.
    builds: BUILDS.map((build) => ({ ...build, published_at: null })),
  };
}

/** What Following says of plain reposts as people are blocked and work goes: Ana and Tom of the build, all three of them of Step 5. */
export const plainReposts = () => [
  repost(TOM, 6, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(LEE, 14, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(ANA, 33, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(LEE, 60, { target_kind: "step", build_id: CALCULATOR_ID, node_id: STEP[11] }),
  repost(LEE, 90, { target_kind: "session", build_id: CALCULATOR_ID, session_key: SESSION.engine }),
];
