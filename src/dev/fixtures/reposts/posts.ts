// RP-00: the reposts, threads and replies the pictures show, as the rows RP-02's migrations store them: `reposts`, `openbuild_posts`
// and `post_attachments`. DEV ONLY, all of it made up.
import { partSnapshot } from "@/lib/library/savedItems";
import { draftSessionCopy, groupStepSnapshot, withoutAddress } from "@/lib/openbuilds/attach";
import type { AttachmentRole, RemovedWork, RepostRow } from "@/lib/reposts/types";
import { nestNodes } from "@/lib/build/nodes";
import type { NodeTree } from "@/lib/build/types";
import { AMARA, ANA, KIT, LEE, MAYA, PRIYA, TOM, type PersonRow } from "./people";
import { CALCULATOR_ID, DRAFT_SESSION, DRAFT_STEP, NODES, SESSION, STEP, ago, calculator, checks, payroll, scottish } from "./work";

export type { RepostRow };
export interface SamplePostRow {
  id: string; author_id: string; parent_id: string | null; root_id: string; body: string; title: string | null; kind: string | null; tags: string[]; about_build_id: null; about_node_id: null;
  is_repost: boolean; thread_position: number | null; client_id: string | null; deleted_at: string | null; hidden_by: string | null; hidden_reason: string | null; pinned_by: null; pinned_at: null; answered_at: null;
  like_count: number; reply_count: number; created_at: string; updated_at: string;
}
export interface AttachmentRow {
  post_id: string; position: number; kind: "build" | "session" | "step" | "post"; build_id: string | null; node_id: string | null; part_key: null; session_key: string | null; ref_post_id: string | null;
  media_path: null; media_kind: null; snapshot: Record<string, unknown> | null; role: AttachmentRole | null; removed: RemovedWork | null; seen_steps: number | null;
  /** Set by a moderator or a site admin: a row so marked is read only by the post's writer. */
  hidden_by?: string | null;
}

export const id = (group: number, n: number) => `c${group}000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** The posts by the names the prototype gave them. */
export const POST = {
  help: id(1, 1), thread: id(1, 2), thread2: id(1, 3), thread3: id(1, 4), priyaOnStep: id(1, 5), anaOnSession: id(1, 6),
  replySession: id(2, 1), replyTable: id(2, 2), replyRows: id(2, 3), helpReply: id(2, 4), help5: id(2, 8),
} as const;

export const WORDS = {
  priya: "We did the residence band taper by hand for two years. Naming every figure with its tax year in the prompt is the part I'd copy first.",
  ana: "Same rule for benefits calculators. Dates in the constant names saved us in April.",
  kit: "Adding this to our payroll engine today. The 40 worked cases matter as much as the prompt.",
  thread: "I rebuilt our benefits calculator in this order last week. Two things I'd tell anyone copying it.",
  thread2: "Put the rules in a table before you write any code. We skipped it and spent two days finding figures typed into functions.",
  thread3: "Then ask for the check and the engine in separate prompts. When they were one prompt, the check copied the engine's mistake and passed.",
  session: "If you only read one session of this, read this one. Prompt, engine, 40 checked cases, then property tests. That order is why it can be trusted with real numbers.",
} as const;

export const post = (postId: string, author: PersonRow, minutes: number, body: string, extra: Partial<SamplePostRow> = {}): SamplePostRow => ({
  id: postId, author_id: author.id, parent_id: null, root_id: extra.parent_id ?? postId, body, title: null, kind: null, tags: [], about_build_id: null, about_node_id: null,
  is_repost: false, thread_position: null, client_id: null, deleted_at: null, hidden_by: null, hidden_reason: null, pinned_by: null, pinned_at: null, answered_at: null,
  like_count: 0, reply_count: 0, created_at: ago(minutes), updated_at: ago(minutes), ...extra,
});
export const under = (parent: string, extra: Partial<SamplePostRow> = {}): Partial<SamplePostRow> => ({ parent_id: parent, root_id: parent, ...extra });

export const POSTS: readonly SamplePostRow[] = [
  // Maya's request, in Apps and coding, which Lee passes on.
  post(POST.help, MAYA, 180, "On my laptop the magic link works. On the Vercel address it sends me back to localhost:5173 and I'm signed out again. I've redeployed twice. Which setting am I missing?", { kind: "ask_for_help", title: "My Lovable app signs in locally but not after deployment", like_count: 9, reply_count: 5 }),
  post(POST.helpReply, TOM, 170, "Look at the Site URL in Supabase, under Authentication. It is still your laptop's.", under(POST.help)),
  post(id(2, 5), MAYA, 162, "It is. Do I change it, or add the Vercel address?", under(POST.help)),
  post(id(2, 6), TOM, 158, "Change it, and keep localhost in the redirect list.", under(POST.help)),
  post(id(2, 7), LEE, 150, "Preview deployments need a wildcard there too.", under(POST.help)),
  post(POST.help5, MAYA, 141, "Trying it now, thank you both.", under(POST.help)),
  // Ana's thread of three over Step 4, with its replies.
  post(POST.thread, ANA, 52, WORDS.thread, { is_repost: true, client_id: id(9, 1), like_count: 26, reply_count: 3 }),
  post(POST.thread2, ANA, 52, WORDS.thread2, under(POST.thread, { thread_position: 2, like_count: 9 })),
  post(POST.thread3, ANA, 52, WORDS.thread3, under(POST.thread, { thread_position: 3, like_count: 14 })),
  post(POST.replySession, PRIYA, 44, "The second one is the lesson. We keep the worked cases where the engine never sees them. This is the session.", under(POST.thread)),
  post(POST.replyTable, TOM, 31, "How big was the rules table?", under(POST.thread)),
  post(POST.replyRows, ANA, 28, "61 rows. About a third had changed since last year.", under(POST.thread)),
  // Words over a step.
  post(POST.priyaOnStep, PRIYA, 38, WORDS.priya, { is_repost: true, client_id: id(9, 2), like_count: 18, reply_count: 4 }),
  // Words over a whole session.
  post(POST.anaOnSession, ANA, 120, WORDS.session, { is_repost: true, client_id: id(9, 5), like_count: 11, reply_count: 2 }),
];

const draftSession = (): Record<string, unknown> => draftSessionCopy(nestNodes(checks.nodes as never) as NodeTree[], DRAFT_SESSION.x1s1, checks.build as never) as unknown as Record<string, unknown>;
/** The steps Session 3 had when Ana passed it on. */
export const ENGINE_STEPS = 3;
/** Step 4 as it is kept with words over it: what the database copies, which is `partSnapshot` to the letter (src/test/copyStep.test.ts). */
const stepFour = (): Record<string, unknown> => partSnapshot((nestNodes(NODES.filter((row) => row.build_id === CALCULATOR_ID) as never) as NodeTree[]).find((row) => row.id === STEP[9]) as NodeTree, calculator as never) as unknown as Record<string, unknown>;

export const attachment = (postId: string, position: number, extra: Partial<AttachmentRow> & Pick<AttachmentRow, "kind">): AttachmentRow => ({
  post_id: postId, position, build_id: null, node_id: null, part_key: null, session_key: null, ref_post_id: null, media_path: null, media_kind: null, snapshot: null, role: null, removed: null, seen_steps: null, ...extra,
});
export type Size = "build" | "session" | "step";
/** The one original of a repost with words: a step with its copy, a session and a build live. */
export const original = (postId: string, position: number, kind: Size): AttachmentRow =>
  attachment(postId, position, {
    kind, role: "original", build_id: CALCULATOR_ID,
    ...(kind === "step" ? { node_id: STEP[9], snapshot: stepFour() } : kind === "session" ? { session_key: SESSION.engine, seen_steps: ENGINE_STEPS } : null),
  });
export const earlier = (postId: string, of: string) => attachment(postId, 0, { kind: "post", role: "earlier", ref_post_id: of });

export const ATTACHMENTS: readonly AttachmentRow[] = [
  original(POST.thread, 0, "step"),
  original(POST.priyaOnStep, 0, "step"),
  original(POST.anaOnSession, 0, "session"),
  // A session from a draft, on a reply: the copy travels, the draft stays Priya's.
  attachment(POST.replySession, 0, { kind: "session", role: "own", build_id: checks.build.id, session_key: DRAFT_SESSION.x1s1, snapshot: draftSession() }),
];

const target = (row: Pick<RepostRow, "target_kind" | "build_id" | "session_key" | "node_id" | "post_id">) =>
  ({ build: `build:${row.build_id}`, session: `session:${row.build_id}:${row.session_key}`, step: `step:${row.node_id}`, post: `post:${row.post_id}` })[row.target_kind];
let made = 0;
export const repost = (who: PersonRow, minutes: number, what: Partial<RepostRow> & Pick<RepostRow, "target_kind">): RepostRow => {
  const row = { build_id: null, session_key: null, node_id: null, post_id: null, ...what };
  return { ...row, id: id(3, ++made), user_id: who.id, target_key: target(row), created_at: ago(minutes), first_at: ago(minutes), undone_at: null };
};

/** Plain reposts: a line over what they pass on, never a post. */
export const REPOSTS: readonly RepostRow[] = [
  repost(TOM, 6, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(LEE, 14, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(ANA, 33, { target_kind: "build", build_id: CALCULATOR_ID }),
  repost(TOM, 60, { target_kind: "step", build_id: CALCULATOR_ID, node_id: STEP[11] }),
  repost(LEE, 125, { target_kind: "post", post_id: POST.help }),
  repost(AMARA, 240, { target_kind: "build", build_id: scottish.id }),
];

/** How often each thing has been passed on in all, by everyone: Kit follows only some of them. */
export const REPOST_COUNTS: Readonly<Record<string, number>> = {
  [target({ target_kind: "build", build_id: CALCULATOR_ID } as RepostRow)]: 7,
  [target({ target_kind: "step", node_id: STEP[9] } as RepostRow)]: 4,
  [target({ target_kind: "step", node_id: STEP[11] } as RepostRow)]: 1,
  [target({ target_kind: "session", build_id: CALCULATOR_ID, session_key: SESSION.engine } as RepostRow)]: 2,
  [target({ target_kind: "build", build_id: scottish.id } as RepostRow)]: 1,
  [target({ target_kind: "post", post_id: POST.help } as RepostRow)]: 3,
  [target({ target_kind: "post", post_id: POST.thread } as RepostRow)]: 5,
  [target({ target_kind: "post", post_id: POST.thread2 } as RepostRow)]: 2,
  [target({ target_kind: "post", post_id: POST.thread3 } as RepostRow)]: 1,
  [target({ target_kind: "post", post_id: POST.priyaOnStep } as RepostRow)]: 3,
  [target({ target_kind: "post", post_id: POST.anaOnSession } as RepostRow)]: 1,
};

/** The space Maya asked in. */
export const SPACE = { id: id(4, 1), slug: "apps", name: "Apps and coding" } as const;

/** Pictures 03 to 05: one thing passed on five ways, the feed's rules table row by row. Its own rows, so the feed above stays as `01` shows it. */
export function chain(size: Size): { reposts: RepostRow[]; posts: SamplePostRow[]; attachments: AttachmentRow[]; ids: { priya: string; ana: string; kit: string } } {
  const group = { step: 5, session: 6, build: 7 }[size];
  const ids = { priya: id(group, 1), ana: id(group, 2), kit: id(group, 3) };
  const what = { build: { target_kind: "build", build_id: CALCULATOR_ID }, session: { target_kind: "session", build_id: CALCULATOR_ID, session_key: SESSION.engine }, step: { target_kind: "step", build_id: CALCULATOR_ID, node_id: STEP[9] } } as const;
  return {
    ids,
    reposts: [repost(TOM, 60, what[size]), repost(ANA, 45, what[size]), repost(TOM, 12, { target_kind: "post", post_id: ids.priya })],
    posts: [
      post(ids.priya, PRIYA, 38, WORDS.priya, { is_repost: true, client_id: id(group, 11), like_count: 18 }),
      post(ids.ana, ANA, 21, WORDS.ana, { is_repost: true, client_id: id(group, 12), like_count: 6 }),
      post(ids.kit, KIT, 4, WORDS.kit, { is_repost: true, client_id: id(group, 13), like_count: 2 }),
    ],
    attachments: [
      original(ids.priya, 0, size),
      earlier(ids.ana, ids.priya), original(ids.ana, 1, size),
      earlier(ids.kit, ids.ana), original(ids.kit, 1, size),
    ],
  };
}

/** Picture 14: Kit's own thread of two over Step 4, which nobody has answered: a session and a step of their draft on it. */
export function kitsThread(): { posts: SamplePostRow[]; attachments: AttachmentRow[] } {
  const [first, second] = [id(8, 1), id(8, 2)];
  const draft = nestNodes(payroll.nodes as never) as NodeTree[];
  const copy = (made: unknown) => made as Record<string, unknown>;
  return {
    posts: [
      ...POSTS,
      post(first, KIT, 9, WRITING[0].body, { is_repost: true, client_id: id(8, 11) }),
      post(second, KIT, 9, WRITING[1].body, under(first, { thread_position: 2 })),
    ],
    attachments: [
      ...ATTACHMENTS,
      original(first, 0, "step"),
      attachment(first, 1, { kind: "session", role: "own", build_id: payroll.build.id, session_key: DRAFT_SESSION.d1s2, snapshot: copy(draftSessionCopy(draft, DRAFT_SESSION.d1s2, payroll.build as never)) }),
      attachment(second, 0, { kind: "step", role: "own", build_id: payroll.build.id, node_id: DRAFT_STEP.d1n2, snapshot: withoutAddress(groupStepSnapshot(draft, draft.find((row) => row.id === DRAFT_STEP.d1n2)!, payroll.build as never) as { source?: unknown }) as Record<string, unknown> }),
    ],
  };
}

/** Picture 11: what Kit has written in the window, over Step 4, with a step of a draft in the second post. */
export const WRITING = [
  { body: "Trying Amara's order on our payroll. Rules table first, then the engine, then checks.", own: [] },
  { body: "This is the prompt I ended up with. The part that mattered was reading every rate by name.", own: [{ kind: "step", nodeId: DRAFT_STEP.d1n2 }] },
] as const;
