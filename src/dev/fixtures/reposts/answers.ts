// RP-02 Part 6: what the database answers about the sample community, worked out over the seed's own rows, so a test, a dev page or a walk can
// press Repost and see what the site would. It follows supabase/migrations/2027011512*_rp02_*; who may read what is in rules.ts (RP-09). Nobody
// in it is private, so that answer comes from the SQL tests. DEV ONLY.
import { stepCopy } from "../../../../supabase/functions/_shared/steps/copy";
import { targetKey, type RepostRow, type RepostTarget } from "@/lib/reposts/types";
import { COMMENTS, COMMENT_WORK, type CommentRow, type CommentWorkRow } from "./comments";
import { sampleFeeds } from "./feed";
import { KIT, PEOPLE } from "./people";
import { ATTACHMENTS, POSTS, REPOST_COUNTS, REPOSTS, type AttachmentRow, type SamplePostRow } from "./posts";
import { sampleRules, type BlockRow, type Pointer, type SampleTables } from "./rules";
import { BUILDS, NODES, NOW, type BuildRow, type NodeRow } from "./work";

type Json = Record<string, unknown>;
type Piece = Partial<AttachmentRow> & Pick<AttachmentRow, "kind">;
type SentPost = { body?: string; attachments?: Piece[] };
type SentTarget = Pointer;
/** What a walk or a test starts from, where it isn't the sample as it is. */
export interface SampleStart {
  reposts?: readonly RepostRow[]; posts?: readonly SamplePostRow[]; attachments?: readonly AttachmentRow[]; builds?: readonly BuildRow[]; nodes?: readonly NodeRow[];
  blocks?: readonly Omit<BlockRow, "id">[]; hiddenSteps?: readonly string[];
}

/** A refusal, as the database raises it: plain words with code P0001, and 42501 for something that is someone else's. */
export class Refused extends Error {
  constructor(words: string, readonly code: "P0001" | "42501" = "P0001") {
    super(words);
  }
}
const refuse = (words: string, code?: Refused["code"]): never => {
  throw new Refused(words, code);
};

const DAY = 24 * 60 * 60_000;
const targetOf = (t: SentTarget): RepostTarget =>
  t.kind === "build" ? { kind: "build", buildId: t.build_id! } : t.kind === "session" ? { kind: "session", buildId: t.build_id!, sessionKey: t.session_key! } : t.kind === "step" ? { kind: "step", buildId: t.build_id!, nodeId: t.node_id! } : { kind: "post", postId: t.post_id! };
const keyOfPiece = (row: AttachmentRow): string => targetKey(targetOf({ kind: row.kind, build_id: row.build_id, session_key: row.session_key, node_id: row.node_id, post_id: row.ref_post_id }));

/** The sample's rows, and each function of RP-02 over them, by name: `rpcs` is what e2e/a11y/fakeDb.ts takes. `reader` is who is signed in. */
export function repostsDatabase(start: SampleStart = {}, reader: string = KIT.id) {
  const reposts = (start.reposts ?? REPOSTS).map((row) => ({ ...row }));
  const posts = (start.posts ?? POSTS).map((row) => ({ ...row }));
  const attachments = (start.attachments ?? ATTACHMENTS).map((row) => ({ ...row }));
  const comments: CommentRow[] = COMMENTS.map((row) => ({ ...row }));
  const commentWork: CommentWorkRow[] = COMMENT_WORK.map((row) => ({ ...row }));
  const builds = (start.builds ?? BUILDS).map((row) => ({ ...row }));
  const nodes = (start.nodes ?? NODES).map((row) => ({ ...row }));
  const blocks = (start.blocks ?? []).map((row, i) => ({ ...row, id: `ca000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}` }));
  const tables: SampleTables = { reposts, posts, attachments, comments, commentWork, builds, nodes, blocks, hiddenSteps: new Set(start.hiddenSteps) };
  const rules = sampleRules(tables, reader);
  const { posted, problem } = rules;
  let made = 0;
  const newId = () => `c9000000-0000-4000-8000-${String(++made).padStart(12, "0")}`;
  const now = () => new Date(NOW + made * 1000).toISOString();
  const personOf = (id: string) => {
    const person = PEOPLE.find((one) => one.id === id)!;
    return { id: person.id, username: person.username, display_name: person.display_name, avatar_url: person.avatar_url };
  };
  const postOf = rules.post;

  const standing = (key: string) =>
    reposts.filter((row) => row.target_key === key && row.undone_at === null && !(row.node_id && tables.hiddenSteps.has(row.node_id))).length +
    attachments.filter((row) => row.role === "original" && !row.removed && !row.hidden_by && keyOfPiece(row) === key && !postOf(row.post_id)?.deleted_at && !postOf(row.post_id)?.hidden_by).length;
  /** `REPOST_COUNTS` is everyone's; the sample holds only some of them. What changes here is added to it. */
  const before = new Map(Object.keys(REPOST_COUNTS).map((key) => [key, standing(key)]));
  const countOf = (key: string) => (before.has(key) ? REPOST_COUNTS[key] + standing(key) - before.get(key)! : standing(key));

  function toggle_repost(args: Json): boolean {
    const t: SentTarget = { kind: args._kind as SentTarget["kind"], build_id: (args._build as string) ?? null, session_key: (args._session as string) ?? null, node_id: (args._node as string) ?? null, post_id: (args._post as string) ?? null };
    const key = targetKey(targetOf(t));
    const row = reposts.find((one) => one.user_id === reader && one.target_key === key);
    const on = (args._on as boolean | null) ?? !(row && row.undone_at === null);
    if (!on) {
      if (row && row.undone_at === null) row.undone_at = now();
      return false;
    }
    if (row?.undone_at === null) return true;
    const words = problem(t);
    if (words) refuse(words);
    if (row) Object.assign(row, { created_at: now(), first_at: Date.parse(now()) - Date.parse(row.undone_at!) < DAY ? row.first_at : now(), undone_at: null });
    else reposts.push({ id: newId(), user_id: reader, target_kind: t.kind, build_id: t.build_id, session_key: t.session_key, node_id: t.node_id, post_id: t.post_id, target_key: key, created_at: now(), first_at: now(), undone_at: null });
    return true;
  }

  const attach = (postId: string, position: number, piece: Piece): void => {
    attachments.push({ post_id: postId, position, build_id: null, node_id: null, part_key: null, session_key: null, ref_post_id: null, media_path: null, media_kind: null, snapshot: null, role: null, removed: null, seen_steps: null, ...piece } as AttachmentRow);
  };
  function write(sent: SentPost, extra: Partial<SamplePostRow>, first: number): string {
    const id = newId();
    posts.push({
      id, author_id: reader, parent_id: null, root_id: extra.parent_id ?? id, body: sent.body ?? "", title: null, kind: null, tags: [], about_build_id: null, about_node_id: null, is_repost: false, thread_position: null, client_id: null, deleted_at: null,
      hidden_by: null, hidden_reason: null, pinned_by: null, pinned_at: null, answered_at: null, like_count: 0, reply_count: 0, created_at: now(), updated_at: now(), ...extra,
    });
    // Posted work is shown live; a draft's piece keeps the copy it was sent with.
    (sent.attachments ?? []).forEach((piece, i) => attach(id, first + i, { ...piece, role: "own", snapshot: posted(piece.build_id) ? null : (piece.snapshot ?? null) }));
    return id;
  }
  const empty = (post: SentPost) => !post.body?.trim() && !(post.attachments ?? []).length;

  function create_repost(args: Json): string {
    const p = args.p as { client_id: string; target: SentTarget; seen_steps?: number | null; posts: SentPost[] };
    const same = posts.find((post) => post.author_id === reader && post.client_id === p.client_id);
    if (same) return same.id;
    if (p.posts.length > 10) refuse("A thread holds 10 posts.");
    if (p.posts.length === 0 || p.posts.some((post, i) => empty(post) && (i > 0 || p.posts.length === 1))) refuse("A repost needs words or work in each post. With neither, repost it as it is.");
    const words = problem(p.target);
    if (words) refuse(words);
    // Words over words: that post is the earlier one, and what it reposted is the original.
    const under = p.target.kind === "post" ? attachments.find((row) => row.post_id === p.target.post_id && row.role === "original" && !row.removed) : undefined;
    const original: SentTarget = under ? { kind: under.kind, build_id: under.build_id, session_key: under.session_key, node_id: under.node_id, post_id: under.ref_post_id } : p.target;
    const at = under ? 1 : 0;
    const first = write(p.posts[0], { is_repost: true, client_id: p.client_id }, at + 1);
    if (under) attach(first, 0, { kind: "post", ref_post_id: p.target.post_id, role: "earlier" });
    const build = posted(original.build_id);
    const copy = original.kind === "step" && build ? stepCopy({ stamp: "", build: { id: build.id, title: build.title, slug: build.slug, creator_id: build.creator_id }, nodes: nodes.filter((node) => node.build_id === build.id) }, original.node_id!) : null;
    attach(first, at, { kind: original.kind, build_id: original.build_id, node_id: original.node_id, session_key: original.session_key, ref_post_id: original.post_id, role: "original", snapshot: copy, seen_steps: original.kind === "session" ? (p.seen_steps ?? null) : null });
    p.posts.slice(1).forEach((post, i) => write(post, { parent_id: first, thread_position: i + 2 }, 0));
    return first;
  }

  function add_to_thread(args: Json): string {
    const p = args.p as SentPost & { client_id: string };
    const root = postOf(args._first);
    if (!root?.is_repost || root.author_id !== reader || root.deleted_at) refuse("You can add only to a thread of your own.", "42501");
    const same = posts.find((post) => post.author_id === reader && post.client_id === p.client_id);
    if (same) return same.id;
    if (empty(p)) refuse("A post needs words or work.");
    const last = Math.max(1, ...posts.filter((post) => post.root_id === root!.id).map((post) => post.thread_position ?? 1));
    if (last >= 10) refuse("A thread holds 10 posts.");
    return write(p, { parent_id: root!.id, thread_position: last + 1, client_id: p.client_id }, 0);
  }

  function delete_own_post(args: Json): "deleted" | "kept" {
    const post = postOf(args._id);
    if (!post || post.author_id !== reader) return refuse("You can delete only your own post.", "42501");
    if (!post.is_repost && post.thread_position === null) return refuse("Only a repost, or a post of its thread, can be deleted.");
    const under = (id: string): SamplePostRow[] => posts.filter((one) => one.parent_id === id).flatMap((one) => [one, ...under(one.id)]);
    const remove = (one: SamplePostRow): void => {
      const kept = under(one.id).some((reply) => reply.author_id !== reader);
      const gone = new Set(kept ? [one.id] : [one.id, ...under(one.id).map((reply) => reply.id)]);
      for (let i = attachments.length - 1; i >= 0; i--) if (gone.has(attachments[i].post_id)) attachments.splice(i, 1);
      if (kept) return void Object.assign(one, { body: "", deleted_at: now() });
      for (let i = posts.length - 1; i >= 0; i--) if (gone.has(posts[i].id)) posts.splice(i, 1);
      for (const row of attachments) if (row.ref_post_id && gone.has(row.ref_post_id)) row.ref_post_id = null;
      if (one.thread_position !== null) for (const later of posts) if (later.root_id === one.root_id && (later.thread_position ?? 0) > one.thread_position) later.thread_position! -= 1;
    };
    if (post.is_repost) for (const later of under(post.id).filter((one) => one.thread_position !== null).sort((a, b) => b.thread_position! - a.thread_position!)) remove(later);
    remove(post);
    return postOf(post.id) ? "kept" : "deleted";
  }

  function remove_my_work(args: Json): null {
    const row = attachments.find((one) => one.post_id === args._post && one.position === args._position);
    if (!row?.build_id || ![rules.build(row.build_id)?.creator_id, rules.ownerOf(row as Pointer)].includes(reader)) return refuse("Only its builder takes work out of a post.", "42501");
    if (row.snapshot?.suggestion) refuse("A suggestion is its writer's, so it stays.");
    Object.assign(row, { build_id: null, node_id: null, part_key: null, session_key: null, snapshot: null, seen_steps: null, removed: "builder" });
    return null;
  }

  const wordsOf = (id: string | null): Json => {
    const post = postOf(id);
    const why = rules.withheld(post);
    if (!post || why) return { state: why };
    return { state: "ok", id: post.id, root_id: post.root_id, title: post.title, kind: post.kind, body: post.body, created_at: post.created_at, reply_count: post.reply_count, is_repost: post.is_repost, author: personOf(post.author_id) };
  };
  function get_repost_cards(args: Json): Json[] {
    return (args.p_ids as string[]).flatMap((id) => {
      if (rules.withheld(postOf(id))) return [];
      const earlier: Json[] = [];
      for (let at: string | null = id; at && earlier.length < 10; ) {
        const link = attachments.find((row) => row.post_id === at && row.role === "earlier");
        if (!link) break;
        earlier.push(wordsOf(link.ref_post_id));
        at = link.ref_post_id;
      }
      const row = attachments.find((one) => one.post_id === id && one.role === "original");
      const build = row ? posted(row.build_id) : undefined;
      const original = !row
        ? null
        : row.kind === "post"
          ? { ...wordsOf(row.ref_post_id), of: "post" }
          : rules.gone(row) || !build
            ? { of: row.kind, state: rules.gone(row) }
            : { of: row.kind, state: "ok", build_id: build.id, build_slug: build.slug, build_title: build.title, posted_at: build.published_at, node_id: row.node_id, session_key: row.session_key, seen_steps: row.seen_steps, snapshot: row.snapshot, author: personOf(build.creator_id) };
      return [{ post_id: id, earlier, original }];
    });
  }
  const get_repost_state = (args: Json): Json[] => [...new Set(args.p_keys as string[])].map((key) => ({ target_key: key, reposted: reposts.some((row) => row.user_id === reader && row.target_key === key && row.undone_at === null), repost_count: countOf(key) }));

  /** RP-08: a comment and its pieces together, by `check_comment_work`'s rules. */
  function add_build_comment({ p }: Json): string {
    const sent = p as { build_id: string; parent_id?: string | null; node_id?: string | null; session_key?: string | null; part_key?: string | null; body?: string; pieces?: (Pick<CommentWorkRow, "kind"> & Partial<CommentWorkRow>)[] };
    const body = (sent.body ?? "").trim();
    const pieces = sent.pieces ?? [];
    if (!body && pieces.length === 0) refuse("A comment needs words or work.");
    const id = newId();
    const work = pieces.map((piece, position): CommentWorkRow => {
      const build = rules.build(piece.build_id);
      if (build?.creator_id !== reader) refuse("You can attach only your own work.");
      if (build?.status === "draft" && !piece.snapshot) refuse("Work from a draft needs a copy taken when it is attached.");
      return { comment_id: id, position, kind: piece.kind, build_id: piece.build_id ?? null, session_key: piece.session_key ?? null, node_id: piece.node_id ?? null, removed: null, snapshot: build?.status === "draft" ? (piece.snapshot ?? null) : null };
    });
    comments.push({ id, build_id: sent.build_id, node_id: sent.node_id ?? null, parent_id: sent.parent_id ?? null, author_id: reader, body, is_hidden: false, created_at: now(), edited_at: null, work_kind: null, session_key: sent.session_key ?? null, part_key: sent.part_key ?? null, snapshot: null, media_path: null, media_kind: null, used_at: null, used_by: null, deleted_at: null });
    commentWork.push(...work);
    return id;
  }

  /** A comment with replies is kept as "Comment deleted", with nothing on it; any other goes, and its work with it. */
  function delete_build_comment({ _comment_id }: Json): "kept" | "deleted" {
    const at = comments.findIndex((row) => row.id === _comment_id);
    if (at < 0 || comments[at].author_id !== reader) refuse("That comment is not yours to delete.", "42501");
    const kept = comments.some((row) => row.parent_id === _comment_id);
    if (kept) Object.assign(comments[at], { deleted_at: now(), body: "", node_id: null, session_key: null, part_key: null });
    else comments.splice(at, 1);
    for (let i = commentWork.length - 1; i >= 0; i--) if (commentWork[i].comment_id === _comment_id) commentWork.splice(i, 1);
    return kept ? "kept" : "deleted";
  }

  return { tables, reads: rules.reads, happens: rules.happens, rpcs: { toggle_repost, create_repost, add_to_thread, delete_own_post, remove_my_work, get_repost_state, get_repost_cards, add_build_comment, delete_build_comment, ...sampleFeeds(tables, reader, rules) } };
}
