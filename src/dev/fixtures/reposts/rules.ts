// RP-09: who may read what in the sample community, and what is said where they may not: the rules of supabase/migrations/2027011512*_rp02_*
// (repost_target_problem, repost_words_withheld, row security) for blocks, moderators' hides, hidden steps and builds taken back to a draft.
// supabase/tests/rp09-states.sql tests the database's own. DEV ONLY.
import type { RepostRow, RepostTarget } from "@/lib/reposts/types";
import type { CommentRow, CommentWorkRow } from "./comments";
import type { AttachmentRow, SamplePostRow } from "./posts";
import type { BuildRow, NodeRow } from "./work";

export interface BlockRow { id: string; blocker_id: string; blocked_id: string }
export interface SampleTables {
  reposts: RepostRow[]; posts: SamplePostRow[]; attachments: AttachmentRow[]; comments: CommentRow[]; commentWork: CommentWorkRow[]; builds: BuildRow[]; nodes: NodeRow[]; blocks: BlockRow[];
  /** Steps a site admin hid. */
  hiddenSteps: Set<string>;
}
/** What a repost points at, as the database names it. */
export type Pointer = { kind: RepostTarget["kind"]; build_id: string | null; session_key: string | null; node_id: string | null; post_id: string | null };

type Making = { sessions_meta?: Record<string, { contributor_id?: string }> } | undefined;

export function sampleRules(tables: SampleTables, reader: string) {
  const { posts, attachments, builds, nodes, blocks, hiddenSteps } = tables;
  const post = (id: unknown) => posts.find((one) => one.id === id);
  const build = (id: unknown) => builds.find((one) => one.id === id);
  const posted = (id: unknown) => [build(id)].find((one) => one && one.status !== "draft" && !one.is_hidden);
  const blocked = (by: string, whom: string) => blocks.some((row) => row.blocker_id === by && row.blocked_id === whom);
  const across = (whom: string) => blocked(reader, whom) || blocked(whom, reader);
  const hidden = (one: SamplePostRow) => one.hidden_by !== null || Boolean(post(one.root_id)?.hidden_by);
  /** Who made a piece: the person who contributed it, or the build's own builder. */
  const ownerOf = (row: Omit<Pointer, "post_id">): string | undefined => {
    const from = build(row.build_id);
    const contributor = row.kind === "step" ? nodes.find((node) => node.id === row.node_id)?.contributor_id : row.kind === "session" ? (from?.making as Making)?.sessions_meta?.[row.session_key ?? ""]?.contributor_id : null;
    return contributor ?? from?.creator_id;
  };
  const hasSession = (buildId: string | null, key: string | null) => Boolean(key && ((build(buildId)?.making as Making)?.sessions_meta?.[key] || nodes.some((node) => node.build_id === buildId && node.payload.session === key)));

  /** Why something can't be reposted now, in the database's words, or null. A plain repost of it isn't shown either. */
  function problem(t: Pointer): string | null {
    if (t.kind === "post") {
      const one = post(t.post_id);
      if (!one || one.deleted_at) return "That post is gone.";
      if (hidden(one)) return "That post is hidden, so it can't be reposted.";
      return across(one.author_id) ? "That can't be reposted." : null;
    }
    const from = posted(t.build_id);
    if (!from) return "That work is not posted, so it can't be reposted.";
    if (t.kind === "step" && !nodes.some((node) => node.id === t.node_id && node.build_id === t.build_id)) return "That step is not in that build.";
    if (t.kind === "step" && hiddenSteps.has(t.node_id!)) return "That step is hidden, so it can't be reposted.";
    if (t.kind === "session" && !hasSession(t.build_id, t.session_key)) return "That session is not in that build.";
    return across(from.creator_id) || across(ownerOf(t)!) ? "That can't be reposted." : null;
  }

  /** Why the reader isn't shown someone's words, or null when they are. */
  const withheld = (one: SamplePostRow | undefined): "removed" | "blocked" | "unavailable" | "hidden" | null =>
    !one || one.deleted_at ? "removed" : blocked(reader, one.author_id) ? "blocked" : blocked(one.author_id, reader) ? "unavailable" : hidden(one) ? "hidden" : null;

  /** Why the work under a repost isn't shown, or null when it is. */
  function gone(row: AttachmentRow): string | null {
    if (row.removed) return row.removed;
    if (row.hidden_by || (row.kind === "step" && hiddenSteps.has(row.node_id!))) return "hidden";
    const from = posted(row.build_id);
    if (!from) return "build";
    const people = [from.creator_id, ownerOf(row as Omit<Pointer, "post_id">)!];
    if (people.some((one) => blocked(reader, one))) return "blocked";
    if (people.some((one) => blocked(one, reader))) return "unavailable";
    return row.kind === "session" && !hasSession(row.build_id, row.session_key) ? "session" : null;
  }

  // Row security, table by table: what a plain read of it gives this reader.
  const own = (id: string) => id === reader;
  const readsPost = (one: SamplePostRow | undefined): boolean => Boolean(one && (one.hidden_by === null || own(one.author_id) || own(post(one.root_id)?.author_id ?? "")));
  const readsBuild = (one: BuildRow | undefined): boolean => Boolean(one && (own(one.creator_id) || (one.status !== "draft" && !one.is_hidden)));
  const reads = {
    openbuild_posts: readsPost,
    post_attachments: (row: AttachmentRow) => readsPost(post(row.post_id)) && (!row.hidden_by || own(post(row.post_id)!.author_id)) && (row.role !== "original" || !row.build_id || !across(build(row.build_id)?.creator_id ?? "")),
    builds: readsBuild,
    build_nodes: (row: NodeRow) => readsBuild(build(row.build_id)),
    reposts: (row: RepostRow) => own(row.user_id) || (row.undone_at === null && !problem({ ...row, kind: row.target_kind }) && !across(row.user_id)),
    build_comments: (row: CommentRow) => (!row.is_hidden || own(row.author_id)) && readsBuild(build(row.build_id)),
    user_blocks: (row: BlockRow) => own(row.blocker_id),
  };

  /** What the database does by itself when work goes, and what a site admin's hide does: for a walk to have it happen while a page is open. */
  const happens = {
    stepDeleted(id: string): void {
      nodes.splice(0, nodes.length, ...nodes.filter((node) => node.id !== id && node.parent_id !== id));
      for (const row of attachments) if (row.node_id === id) Object.assign(row, { node_id: null, snapshot: null, removed: "step" });
    },
    buildDeleted(id: string): void {
      builds.splice(0, builds.length, ...builds.filter((one) => one.id !== id));
      for (const row of attachments) if (row.build_id === id) Object.assign(row, { build_id: null, node_id: null, session_key: null, snapshot: null, seen_steps: null, removed: "build" });
    },
    stepHidden(id: string, on: boolean): void {
      hiddenSteps[on ? "add" : "delete"](id);
      for (const row of attachments) if (row.node_id === id) row.hidden_by = on ? "a site admin" : null;
    },
  };

  return { post, build, posted, across, ownerOf, problem, withheld, gone, reads, happens };
}
export type SampleRules = ReturnType<typeof sampleRules>;
