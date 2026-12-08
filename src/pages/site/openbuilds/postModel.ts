// UX-06: the post page, worked out from its data. Pure: no reads, no React.
//
//   * The Thread: replies oldest first, pinned ones before the rest at each level, two levels drawn, a deeper branch as a count.
//   * The step filter (`?step=<node id>`): the replies about that step, wherever they sit, each once.
//   * The Wall: the replies that hold a build, as cards.
//   * Line up steps: the post's build beside its rebuilds in replies, step by step.
//
// Words a reader sees say "step"; the reply's own editor says "step tile".

import { cardAttachment, splitBody, type CardAttachment } from "@/components/post/postCardModel";
import { kindOfNode, topSteps } from "@/lib/build/graph";
import { REF_KIND } from "@/lib/build/postRefs";
import { nestedNumberOf } from "@/lib/build/stepGroups";
import type { StepToCopy } from "@/lib/openbuilds/addToDraft";
import type { CardNode, CardWork } from "@/lib/openbuilds/cardWork";
import type { LineStepRow, PostPageExtras, WallBuildFacts } from "@/lib/openbuilds/postPage";
import type { Post, PostAttachment, PostThread } from "@/lib/openbuilds/types";
import { shortAge } from "@/lib/social/time";

export type PostTab = "thread" | "wall";

/** The query keys the page reads on. */
export const postPageKey = (id: string) => ["posts", "getPost", id] as const;
export const postExtrasKey = (id: string, viewerId: string | null) => ["posts", "readPostExtras", id, viewerId] as const;

/* ── the address ── */

export interface PostAddress {
  tab: PostTab;
  /** The step the Thread is filtered to. */
  step: string | null;
  /** A deeper branch opened from `View n more replies`. */
  reply: string | null;
  lineUp: boolean;
}

export function readPostAddress(params: URLSearchParams, defaultView: PostTab): PostAddress {
  const view = params.get("view");
  return {
    tab: view === "wall" || view === "thread" ? view : defaultView,
    step: params.get("step") || null,
    reply: params.get("reply") || null,
    lineUp: params.get("lineup") === "1",
  };
}

/** The address with these changes. A value that is the default leaves it. */
export function postSearch(params: URLSearchParams, change: Partial<PostAddress>, defaultView: PostTab): URLSearchParams {
  const next = new URLSearchParams(params);
  const set = (name: string, value: string | null) => (value ? next.set(name, value) : next.delete(name));
  if (change.tab !== undefined) {
    set("view", change.tab === defaultView ? null : change.tab);
    // The filter, a branch and the line-up belong to the view they were set in.
    if (change.tab === "wall") {
      next.delete("step");
      next.delete("reply");
    } else next.delete("lineup");
  }
  if (change.step !== undefined) set("step", change.step);
  if (change.reply !== undefined) set("reply", change.reply);
  if (change.lineUp !== undefined) set("lineup", change.lineUp ? "1" : null);
  return next;
}

/* ── steps ── */

const nodeLike = (node: Pick<CardNode, "id" | "parent_id" | "position" | "type" | "title" | "tested" | "setup" | "step">) => ({
  id: node.id,
  parent_id: node.parent_id,
  position: node.position,
  type: node.type,
  title: node.title,
  payload: { tested: node.tested, setup: node.setup, step: node.step },
});

const kindWord = (node: { type: string; payload?: unknown }): string => {
  const kind = kindOfNode(node);
  return kind ? (REF_KIND[kind] ?? "Step") : "Step";
};

export interface StepEntry {
  id: string;
  number: number;
  kind: string;
  title: string;
  /** "Step 4 · Prompt". */
  label: string;
}

/** A build's top-level steps, in order, with the reader's words. */
export function stepsOf(nodes: readonly Pick<CardNode, "id" | "parent_id" | "position" | "type" | "title" | "tested" | "setup" | "step">[]): StepEntry[] {
  const tops = topSteps(nodes.filter((node) => node.parent_id === null).map(nodeLike));
  return tops.map((node, index) => {
    const kind = kindWord(node);
    return { id: node.id, number: index + 1, kind, title: node.title?.trim() || kind, label: `Step ${index + 1} · ${kind}` };
  });
}

/**
 * SW-03a P5: the tiles inside the build's steps, labelled by their place in the group ("Step 2.4 · Dataset"), so a reply on one
 * reads "On Step 2.4" and the Thread narrowed to it "Replies on Step 2.4".
 */
export function tileLabelsOf(nodes: readonly Pick<CardNode, "id" | "parent_id" | "position" | "type" | "title" | "tested" | "setup" | "step">[]): Map<string, string> {
  const tops = topSteps(nodes.filter((node) => node.parent_id === null).map(nodeLike));
  const out = new Map<string, string>();
  for (const node of nodes) {
    const inner = node.parent_id ? nestedNumberOf(nodes, tops, node.id) : null;
    if (inner) out.set(node.id, `Step ${inner.number} · ${kindWord(nodeLike(node))}`);
  }
  return out;
}

/**
 * SW-03a P5: the ids a step's group holds: the step, the tiles nested in it, and the files it made. A tile inside a step is a group
 * of one here: a reply on it is on that tile alone.
 */
export function groupIdsOf(nodes: readonly Pick<CardNode, "id" | "parent_id" | "made_by">[], id: string): string[] {
  const node = nodes.find((candidate) => candidate.id === id);
  if (!node || node.parent_id !== null) return [id];
  const inside = (parent: string): string[] => nodes.filter((candidate) => candidate.parent_id === parent).flatMap((child) => [child.id, ...inside(child.id)]);
  const made = nodes.filter((candidate) => candidate.parent_id === null && candidate.made_by === id).map((file) => file.id);
  return [id, ...inside(id), ...made];
}

/** The build the post is about or attaches: its id and its steps. */
export function postBuildOf(post: Post, work: CardWork): { buildId: string | null; steps: StepEntry[] } {
  const buildId = post.attachments.find((attachment) => attachment.kind === "build" && attachment.buildId && !attachment.snapshot)?.buildId ?? post.aboutBuildId ?? null;
  return { buildId, steps: buildId ? stepsOf(work.nodes.get(buildId) ?? []) : [] };
}

/* ── the Thread ── */

/** Every reply under the post, at any depth. */
export function allReplies(thread: PostThread): PostThread[] {
  return thread.replies.flatMap((reply) => [reply, ...allReplies(reply)]);
}

/** Pinned first (in the order they were pinned), then the rest oldest first. */
export function threadOrder<T extends Pick<Post, "pinnedBy" | "pinnedAt" | "createdAt">>(replies: readonly T[]): T[] {
  const pinned = replies.filter((reply) => reply.pinnedBy !== null).sort((a, b) => (a.pinnedAt ?? "").localeCompare(b.pinnedAt ?? ""));
  const rest = replies.filter((reply) => reply.pinnedBy === null).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return [...pinned, ...rest];
}

export interface ReplyItem {
  id: string;
  depth: 0 | 1;
  author: { id: string; name: string; handle: string | null; avatarUrl: string | null };
  age: string;
  body: string;
  /** "Step 4 · Prompt": the step the reply is about. */
  about: string | null;
  attachments: CardAttachment[];
  likes: number;
  liked: boolean;
  /** "@maya", or "someone". */
  pinnedBy: string | null;
  /** An attached build's page and its rebuild, when it is published. */
  build: { to: string; rebuildTo: string } | null;
  /** An attached step, for Add to a draft. */
  step: StepSource | null;
  children: ReplyItem[];
  /** Replies deeper than two levels, not drawn: `View n more replies`. */
  more: number;
  canPin: boolean;
  canHide: boolean;
  /** UX-09 P8: Report, for everyone but the reply's author. */
  canReport: boolean;
}

/** Where a step to copy comes from: published (read again as it is now), or the copy a reply carries. */
export type StepSource = StepToCopy & { name: string };

export interface ThreadContext {
  work: CardWork;
  signed: ReadonlyMap<string, string>;
  liked: ReadonlySet<string>;
  now: number;
  /** The step labels of the post's build, by node id. */
  stepLabels: ReadonlyMap<string, string>;
  /** "@ola" for a profile id, when known. */
  handleOf: (userId: string) => string | null;
  /** The reader may pin (the post's author or a moderator) and hide (a moderator). */
  canPin: boolean;
  canHide: boolean;
  /** UX-09 P8: the reader (null signed out), so a reply's author is not offered Report. Absent: Report is not offered. */
  viewerId?: string | null;
}

const buildLinks = (attachment: PostAttachment, work: CardWork): ReplyItem["build"] => {
  const facts = attachment.buildId ? work.builds.get(attachment.buildId) : undefined;
  return facts?.slug && facts.status !== "draft" ? { to: `/b2/${facts.slug}`, rebuildTo: `/rebuild/${facts.slug}` } : null;
};

const stepSourceOf = (attachment: PostAttachment, drawn: CardAttachment | undefined): StepSource | null => {
  if (attachment.kind !== "step") return null;
  const name = drawn?.kind === "step" ? drawn.head : "Step";
  if (attachment.snapshot) return { kind: "copy", snapshot: attachment.snapshot, name };
  return attachment.buildId && attachment.nodeId ? { kind: "published", buildId: attachment.buildId, nodeId: attachment.nodeId, name } : null;
};

/** One reply as the Thread draws it, with its own replies when it is at the first level. */
export function replyItem(reply: PostThread, depth: 0 | 1, context: ThreadContext): ReplyItem {
  const drawnPairs = reply.attachments.map((attachment) => ({ attachment, drawn: cardAttachment(reply, attachment, context.work, context.signed) ?? undefined }));
  const build = drawnPairs.find(({ attachment }) => attachment.kind === "build");
  const step = drawnPairs.find(({ attachment }) => attachment.kind === "step");
  const children = depth === 0 ? threadOrder(reply.replies).map((child) => replyItem(child, 1, context)) : [];
  const pinnerHandle = reply.pinnedBy ? context.handleOf(reply.pinnedBy) : null;
  return {
    id: reply.id,
    depth,
    author: { id: reply.authorId, name: reply.author?.name?.trim() || reply.author?.handle || "Someone", handle: reply.author?.handle ?? null, avatarUrl: reply.author?.avatarUrl ?? null },
    age: shortAge(reply.createdAt, context.now),
    body: reply.body.trim(),
    about: reply.aboutNodeId ? (context.stepLabels.get(reply.aboutNodeId) ?? null) : null,
    attachments: drawnPairs.flatMap(({ drawn }) => (drawn ? [drawn] : [])),
    likes: reply.likeCount,
    liked: context.liked.has(reply.id),
    pinnedBy: reply.pinnedBy ? (pinnerHandle ? `@${pinnerHandle}` : "someone") : null,
    build: build ? buildLinks(build.attachment, context.work) : null,
    step: step ? stepSourceOf(step.attachment, step.drawn) : null,
    children,
    // At the first level the drawn children carry their own counts; at the second, everything under the reply is deeper.
    more: depth === 1 ? reply.replyCount : 0,
    canPin: context.canPin,
    canHide: context.canHide,
    canReport: context.viewerId !== undefined && reply.authorId !== context.viewerId,
  };
}

/** The Thread: every first-level reply in order, or, filtered to a step, each reply about it once (under a matching parent if it has one). */
export function threadItems(thread: PostThread, context: ThreadContext, step: string | null, within: readonly string[] = step ? [step] : []): ReplyItem[] {
  if (!step) return threadOrder(thread.replies).map((reply) => replyItem(reply, 0, context));
  const out: ReplyItem[] = [];
  const walk = (replies: readonly PostThread[]) => {
    for (const reply of threadOrder(replies)) {
      // SW-03a P5: Show replies on a step shows the replies on any tile of its group (`within`, from `groupIdsOf`).
      if (reply.aboutNodeId && within.includes(reply.aboutNodeId)) out.push(replyItem(reply, 0, context));
      else walk(reply.replies);
    }
  };
  walk(thread.replies);
  return out;
}

/** How many replies are about each step, at any depth. */
export function repliesByStep(thread: PostThread): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reply of allReplies(thread)) if (reply.aboutNodeId) counts.set(reply.aboutNodeId, (counts.get(reply.aboutNodeId) ?? 0) + 1);
  return counts;
}

/**
 * SW-03a P5: a step's reply count is the sum over its group, from the counts `repliesByStep` already made (nothing is read again);
 * a tile inside a step keeps its own. Nothing at zero.
 */
export function repliesByGroup(byStep: ReadonlyMap<string, number>, nodes: readonly Pick<CardNode, "id" | "parent_id" | "made_by">[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const node of nodes) {
    const sum = groupIdsOf(nodes, node.id).reduce((total, id) => total + (byStep.get(id) ?? 0), 0);
    if (sum > 0) out.set(node.id, sum);
  }
  for (const [id, n] of byStep) if (!out.has(id) && n > 0) out.set(id, n);
  return out;
}

/** The replies that hold a build, in the Thread's order (pinned first). */
export function buildReplies(thread: PostThread): PostThread[] {
  return threadOrder(allReplies(thread).filter((reply) => reply.attachments.some((attachment) => attachment.kind === "build")));
}

/** "People replying": the people who replied, once each. */
export const peopleReplying = (thread: PostThread): number => new Set(allReplies(thread).map((reply) => reply.authorId)).size;

/* ── the Wall ── */

export type WallCard =
  | {
      kind: "published";
      replyId: string;
      title: string;
      author: ReplyItem["author"];
      /** "Rebuilt from @maya", or "new build". */
      line: string;
      pinned: boolean;
      to: string;
      rebuildTo: string;
    }
  | {
      kind: "in-progress";
      replyId: string;
      title: string;
      author: ReplyItem["author"];
      /** "In progress · 2 sessions". */
      line: string;
      /** "updated 20m ago". */
      updated: string;
      pinned: boolean;
    };

const sessionsWords = (n: number) => `${n} ${n === 1 ? "session" : "sessions"}`;

/** The sessions a build copied from a draft holds: its tiles' sessions, once each. */
export function sessionsInSnapshot(snapshot: Record<string, unknown>): number {
  const children = Array.isArray(snapshot.children) ? (snapshot.children as { payload?: Record<string, unknown> }[]) : [];
  const keys = new Set(children.map((child) => child.payload?.session).filter((key): key is string => typeof key === "string" && key.length > 0));
  return Math.max(1, keys.size);
}

export function wallCards(thread: PostThread, extras: Pick<PostPageExtras, "work" | "facts">, now: number): WallCard[] {
  return buildReplies(thread).flatMap((reply): WallCard[] => {
    const attachment = reply.attachments.find((entry) => entry.kind === "build");
    if (!attachment) return [];
    const author = { id: reply.authorId, name: reply.author?.name?.trim() || reply.author?.handle || "Someone", handle: reply.author?.handle ?? null, avatarUrl: reply.author?.avatarUrl ?? null };
    const pinned = reply.pinnedBy !== null;
    if (attachment.snapshot) {
      const snapshot = attachment.snapshot;
      const source = (snapshot.source ?? {}) as { buildTitle?: unknown };
      const title = (typeof snapshot.title === "string" && snapshot.title.trim()) || (typeof source.buildTitle === "string" && source.buildTitle.trim()) || "Untitled build";
      return [{ kind: "in-progress", replyId: reply.id, title, author, line: `In progress · ${sessionsWords(sessionsInSnapshot(snapshot))}`, updated: `updated ${shortAge(reply.updatedAt, now)} ago`.replace(/ now ago$/, " just now"), pinned }];
    }
    const card = attachment.buildId ? extras.work.builds.get(attachment.buildId) : undefined;
    const facts = attachment.buildId ? extras.facts.get(attachment.buildId) : undefined;
    if (!card?.slug || card.status === "draft") return [];
    const origin = facts?.parentBuildId ? (facts.sourceHandle ? `Rebuilt from @${facts.sourceHandle}` : "Rebuilt") : "new build";
    return [
      {
        kind: "published",
        replyId: reply.id,
        title: card.title?.trim() || "Untitled build",
        author,
        line: origin,
        pinned,
        to: `/b2/${card.slug}`,
        rebuildTo: `/rebuild/${card.slug}`,
      },
    ];
  });
}

/* ── Line up steps ── */

export interface LineCell {
  title: string;
  changed: boolean;
  open: boolean;
}

export interface LineRow {
  key: string;
  /** "The post", or "@kit". */
  name: string;
  author: ReplyItem["author"] | null;
  /** One entry per step number; null where the build has no step there. */
  cells: (LineCell | null)[];
  finished: boolean;
}

/** SW-03 P4: one column of Line up steps: a step's instruction ("Step 2") or a tile inside it ("Step 2.2"). */
export interface LineColumn {
  label: string;
  /** The group it belongs to, from 1. */
  step: number;
}

export interface LineUp {
  /** How many steps (groups) the widest build has. */
  steps: number;
  /** The columns, group by group: each step, then the tiles inside it. */
  columns: LineColumn[];
  rows: LineRow[];
  /** "2 of 2 finished builds changed Step 4.", or null when no finished build changed a step. */
  sentence: string | null;
}

/** The rebuilds of the post's build among the replies' builds, in the Wall's order. */
export function rebuildsInReplies(thread: PostThread, postBuildId: string | null, facts: ReadonlyMap<string, WallBuildFacts>): { reply: PostThread; buildId: string }[] {
  if (!postBuildId) return [];
  return buildReplies(thread).flatMap((reply) => {
    const attachment = reply.attachments.find((entry) => entry.kind === "build" && entry.buildId && !entry.snapshot);
    const fact = attachment?.buildId ? facts.get(attachment.buildId) : undefined;
    return fact && fact.parentBuildId === postBuildId ? [{ reply, buildId: fact.id }] : [];
  });
}

/** Line up steps is offered only with two rebuilds of the post's build in replies. */
export const lineUpOffered = (rebuilds: number): boolean => rebuilds >= 2;

interface ComparedTile {
  kind: string;
  text: string;
  title: string;
}

interface Compared extends ComparedTile {
  open: boolean;
  /** SW-03 P4: the tiles sent with it, in their stored order. A build made before SW-02 has none: a group of one. */
  tiles: ComparedTile[];
}

const comparedOf = (rows: readonly LineStepRow[]): Compared[] => {
  const like = (row: LineStepRow) => ({ ...nodeLike(row), is_gap: row.is_gap, text: row.text, source: row.source });
  const tops = topSteps(rows.filter((row) => row.parent_id === null).map(like));
  const tileOf = (row: ReturnType<typeof like>): ComparedTile => {
    const kind = kindWord(row);
    return { kind, text: (row.type === "code" ? row.source : row.text)?.trim() ?? "", title: row.title?.trim() || kind };
  };
  return tops.map((row) => {
    const inside = rows.filter((one) => one.parent_id === row.id).map(like).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    return { ...tileOf(row), open: row.is_gap, tiles: inside.map(tileOf) };
  });
};

/**
 * SW-03 P4: a build's tiles inside one step, placed on the base build's: paired by kind in order (as `matchNodes` pairs the
 * children of a matched parent); the base's index for a paired tile, or the next extra column for one with no partner.
 */
function placeTiles(base: readonly ComparedTile[], tiles: readonly ComparedTile[]): { at: number[]; extra: number } {
  const taken = new Set<number>();
  let extra = 0;
  const at = tiles.map((tile) => {
    const j = base.findIndex((one, i) => !taken.has(i) && one.kind === tile.kind);
    if (j >= 0) {
      taken.add(j);
      return j;
    }
    extra += 1;
    return base.length + extra - 1;
  });
  return { at, extra };
}

export function lineUpOf(thread: PostThread, postBuildId: string | null, extras: Pick<PostPageExtras, "steps" | "facts">): LineUp {
  const base = comparedOf(postBuildId ? (extras.steps.get(postBuildId) ?? []) : []);
  const rebuilds = rebuildsInReplies(thread, postBuildId, extras.facts).map(({ reply, buildId }) => ({ reply, steps: comparedOf(extras.steps.get(buildId) ?? []) }));
  const steps = Math.max(base.length, ...rebuilds.map((entry) => entry.steps.length), 0);
  /* Group by group: each step's columns are its instruction, the base build's tiles, then one column per tile another build has
     with no partner in the base. A tile with no partner leaves an empty cell; it never shifts the row. */
  const widths = Array.from({ length: steps }, (_, at) => {
    const own = base[at]?.tiles ?? [];
    return 1 + own.length + Math.max(0, ...rebuilds.map((entry) => placeTiles(own, entry.steps[at]?.tiles ?? []).extra));
  });
  const columns: LineColumn[] = widths.flatMap((width, at) => Array.from({ length: width }, (_, k) => ({ label: k === 0 ? `Step ${at + 1}` : `Step ${at + 1}.${k + 1}`, step: at + 1 })));
  const differs = (a: ComparedTile | undefined, b: ComparedTile) => !a || a.kind !== b.kind || a.text !== b.text;
  const cellsOf = (row: readonly Compared[], compare: boolean): (LineCell | null)[] =>
    Array.from({ length: steps }, (_, at) => {
      const cells: (LineCell | null)[] = Array.from({ length: widths[at] }, () => null);
      const step = row[at];
      if (!step) return cells;
      const against = base[at];
      cells[0] = { title: step.title, changed: compare && differs(against, step), open: step.open };
      const own = against?.tiles ?? [];
      const placed = compare ? placeTiles(own, step.tiles).at : step.tiles.map((_, i) => i);
      step.tiles.forEach((tile, i) => {
        cells[1 + placed[i]] = { title: tile.title, changed: compare && differs(placed[i] < own.length ? own[placed[i]] : undefined, tile), open: false };
      });
      return cells;
    }).flat();

  const rows: LineRow[] = [
    {
      key: "post",
      name: "The post",
      author: { id: thread.authorId, name: thread.author?.name?.trim() || thread.author?.handle || "Someone", handle: thread.author?.handle ?? null, avatarUrl: thread.author?.avatarUrl ?? null },
      cells: cellsOf(base, false),
      finished: !base.some((step) => step.open),
    },
    ...rebuilds.map(({ reply, steps: row }) => ({
      key: reply.id,
      name: reply.author?.handle ? `@${reply.author.handle}` : reply.author?.name?.trim() || "Someone",
      author: { id: reply.authorId, name: reply.author?.name?.trim() || reply.author?.handle || "Someone", handle: reply.author?.handle ?? null, avatarUrl: reply.author?.avatarUrl ?? null },
      cells: cellsOf(row, true),
      finished: !row.some((step) => step.open),
    })),
  ];

  // The one fact: the step changed by the most finished builds (the earliest step on a tie).
  const finished = rows.slice(1).filter((row) => row.finished);
  let best = -1;
  let most = 0;
  for (let at = 0; at < steps; at += 1) {
    // A step counts as changed in a build when any tile of its group did.
    const changed = finished.filter((row) => row.cells.some((cell, i) => columns[i].step === at + 1 && cell?.changed)).length;
    if (changed > most) {
      most = changed;
      best = at;
    }
  }
  const sentence = best >= 0 ? `${most} of ${finished.length} finished ${finished.length === 1 ? "build" : "builds"} changed Step ${best + 1}.` : null;
  return { steps, columns, rows, sentence };
}

/* ── the post's own words ── */

/** The heading the reply's draft is named after: `Reply: <heading>`. */
export const replyDraftTitle = (post: Pick<Post, "body">): string => `Reply: ${splitBody(post.body).heading || "a post"}`.slice(0, 140);

/** "6 replies"-style counts for the switch: `Thread · 6`, `Wall · 3 builds`. */
export const threadLabel = (replies: number): string => `Thread ${replies}`;
export const wallLabel = (builds: number): string => `Wall ${builds} ${builds === 1 ? "build" : "builds"}`;
