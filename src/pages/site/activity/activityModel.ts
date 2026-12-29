/* Synth 12 Part C: runs are no longer drawn. A "reproduced" notification ("ran your build") is left out of the list, the
   Show me switches and the phone's choices; the days are Today, Yesterday, This week, then dates; a row's words are the
   ones `resolveTarget.ts` writes ("rebuilt your build", "liked your build"), with the actor's handle split out so the view
   can set it in 600. A topic started from your build carries the "topic" square.

   UI-P35 — the Activity page's pure pieces: the kinds it draws a badge for, the
   days it groups by, the filter, and one notification as the row the view draws.

   THE KINDS ARE THE ONES THE DATABASE WRITES. The reference draws seven, and all
   seven are `BUILD_NOTIFICATION_KINDS` (RC-P19, 20261001200000): rc_notify writes
   them with the build in `metadata.build_id`. Older client-written kinds
   (`new_follower`, `engagement`, messages, mentions,
   system notices) still show, with their stored message and no badge: they have
   no drawn kind, so none is invented for them.

   WHAT A ROW SAYS. Who (the actor's handle), what (a short verb, so the build's
   title reads inline after it, as drawn), which build (its title, read live),
   and a detail only when the stored message says more than the verb: rc_notify's
   messages are fixed text, so a run's says whether it worked and the rest repeat
   the verb. A message that is not one of those fixed texts is shown whole. */

import { stepPhrase } from "@/lib/build/placement";
import {
  BUILD_NOTIFICATION_KINDS,
  isBuildNotificationKind,
  isPostNotificationKind,
  notificationHref,
  notificationMessage,
  type BuildNotificationKind,
  type Notification,
} from "@/lib/notifications";

/* ── the kinds ── */

export type ActivityKind = BuildNotificationKind;

/** The "Show me" panel's order. Synth 12: no "reproduced"; runs are not drawn. */
export const ACTIVITY_KINDS: readonly ActivityKind[] = [
  "rebuilt",
  "comment",
  "reply",
  "like",
  "follow",
  "published",
];

/** CS-11: the three kinds with no switch of their own are filtered with the one they belong to: a suggestion is a comment, and a used
    step is a rebuild. */
const FILTERED_WITH: Partial<Record<ActivityKind, ActivityKind>> = { mentioned: "comment", suggestion: "comment", suggestion_used: "comment", step_edited: "comment", piece_used: "rebuilt" };
export const filterKindOf = (kind: ActivityKind): ActivityKind => FILTERED_WITH[kind] ?? kind;

/** The phone's chips after "All": one kind each, as the mobile board draws them. */
export const PHONE_CHIPS: ReadonlyArray<{ kind: ActivityKind; label: string }> = [
  { kind: "rebuilt", label: "Rebuilt" },
  { kind: "comment", label: "Comments" },
  { kind: "reply", label: "Replies" },
  { kind: "like", label: "Likes" },
  { kind: "follow", label: "Follows" },
  { kind: "published", label: "Posted" },
];

/** What each kind's switch in Show me is called. */
export const KIND_LABEL: Readonly<Record<ActivityKind, string>> = {
  reproduced: "Runs",
  rebuilt: "Rebuilt",
  comment: "Comments",
  reply: "Replies",
  like: "Likes",
  follow: "Follows",
  published: "Posted",
  suggestion: "Suggestions",
  suggestion_used: "Suggestions used",
  piece_used: "Steps used",
  mentioned: "Mentions",
  step_edited: "Steps edited",
};

/** The square on a row's avatar: a kind, or a topic started from your build. */
export type ActivitySquare = Exclude<ActivityKind, "reproduced"> | "topic";

/** Whether a switch in Show me is on: everything shows when none is chosen. */
export function kindShown(kind: ActivityKind, chosen: ReadonlySet<ActivityKind>): boolean {
  return chosen.size === 0 || chosen.has(kind);
}

/** Flip one kind's switch. With everything showing, turning one off chooses the rest; turning the last one back on shows
    everything again. The filter underneath is the same chosen set as before. */
export function switchKind(chosen: ReadonlySet<ActivityKind>, kind: ActivityKind, kinds: readonly ActivityKind[] = ACTIVITY_KINDS): Set<ActivityKind> {
  const shown = new Set(chosen.size === 0 ? kinds : chosen);
  if (shown.has(kind)) shown.delete(kind);
  else shown.add(kind);
  return shown.size === kinds.length ? new Set() : shown;
}

export type KindCounts = Readonly<Record<ActivityKind, number>>;

export const NO_KIND_COUNTS: KindCounts = Object.fromEntries(
  BUILD_NOTIFICATION_KINDS.map((kind) => [kind, 0]),
) as unknown as KindCounts;

/** How many of the loaded rows are of each kind. */
export function countKinds(rows: ReadonlyArray<{ kind: ActivityKind | null }>): KindCounts {
  const counts: Record<ActivityKind, number> = { ...NO_KIND_COUNTS };
  for (const row of rows) if (row.kind) counts[filterKindOf(row.kind)] += 1;
  return counts;
}

/** None chosen shows everything; otherwise a row shows when its kind is chosen. */
export function matchesKinds(kind: ActivityKind | null, chosen: ReadonlySet<ActivityKind>): boolean {
  return chosen.size === 0 || (kind !== null && chosen.has(filterKindOf(kind)));
}

/** The set with `kind` turned on or off. */
export function toggleKind(chosen: ReadonlySet<ActivityKind>, kind: ActivityKind): Set<ActivityKind> {
  const next = new Set(chosen);
  if (next.has(kind)) next.delete(kind);
  else next.add(kind);
  return next;
}

/* ── the rows ── */

export interface ActivityActor {
  /** Seeds the avatar's hue. */
  id: string;
  /** The avatar's initials and accessible name. */
  name: string;
  avatarUrl?: string | null;
  /** Force a hue, 0 to 5 (the dev fixtures). */
  hue?: number;
}

export interface ActivityCover {
  /** The signed thumbnail, or null for the fallback landscape. */
  src: string | null;
  /** The build id: the fallback's sky. */
  seed: string;
  sky?: number;
}

export interface ActivityRow {
  id: string;
  /** Null for a kind with no drawn badge. */
  kind: ActivityKind | null;
  /** The square on the avatar's shoulder; null for none. */
  square?: ActivitySquare | null;
  /** The actor as the line opens with them ("@kit"), set in 600; null when the line does not open with them. */
  actorLabel?: string | null;
  /** ISO time it happened. */
  at: string;
  actor: ActivityActor;
  /** Who did what: the Figtree run before the title. */
  who: string;
  /** The build's title, inline after `who`. */
  title: string | null;
  /** The mono line under it. */
  detail: string | null;
  /** Null when the row is about no build: the track stays empty. */
  cover: ActivityCover | null;
  unread: boolean;
  /** Where the row leads, or null when it leads nowhere. */
  href: string | null;
  /** CS-11: why the person got it: "Your build", "You commented on this build", "You saved this build"; null when no reason is drawn. */
  why?: string | null;
  /** CS-11: the build the row is about, for Mute; null when there is none. */
  buildId?: string | null;
  muted?: boolean;
  /** CN-09 H14: the thread the row is in, and whether the reader muted it; null when it is in none, or its levels are not there yet. */
  thread?: { kind: "build" | "post"; key: string; muted: boolean } | null;
  /** CS-11: how many repeated events the row stands for. */
  count?: number;
  /** CS-09b: the rebuild a `rebuilt` row is about, whose first change the row draws; null on every other row. */
  rebuildId?: string | null;
}

/** The words each kind is told with, before the build's title: `resolveTarget.ts`'s. */
const LEAD: Record<ActivityKind, string> = {
  reproduced: "ran your build",
  rebuilt: "rebuilt your build",
  comment: "commented on your build",
  reply: "replied to your comment",
  like: "liked your build",
  follow: "started following you",
  published: "posted a new build",
  suggestion: "suggested an edit to",
  suggestion_used: "used your suggestion in",
  piece_used: "used a step of your build in",
  mentioned: "mentioned you in",
  step_edited: "edited the step that uses your suggestion in",
};

/**
 * rc_notify's fixed messages, per kind (20261001200000_rc_build_notifications.sql).
 * A run's two say whether it worked, which the verb does not; the rest say no
 * more than the verb.
 */
const FIXED: Record<ActivityKind, Readonly<Record<string, string | null>>> = {
  reproduced: {
    "ran your build and it worked": "it worked",
    "ran your build and it did not work": "it did not work",
  },
  rebuilt: { "rebuilt your build": null },
  published: { "posted a new build": null },
  comment: { "commented on your build": null, commented: null },
  reply: { "replied to your comment": null },
  like: { "liked your build": null },
  follow: { "started following you": null },
  suggestion: { "suggested an edit": null },
  suggestion_used: { "used your suggestion": null },
  piece_used: { "used a step of your build": null },
  mentioned: { "mentioned you": null },
  step_edited: { "edited a step after using your suggestion": null },
};

/** CS-11: the words a row says, from CONNECTIVITY.md section 9. A step number is worked out when the row is shown (`n.step`). */
export const ACTIVITY_COPY = {
  suggestionOn: (step: string | null) => (step ? `suggested an edit to ${stepPhrase(step)} of` : "suggested an edit to"),
  pieceUsed: (step: string | null) => (step ? `used ${stepPhrase(step)} of your build in` : "used a step of your build in"),
  /** CN-12: the step your suggestion went into, edited since. */
  stepEdited: (step: string | null) => (step ? `edited ${stepPhrase(step)}, which uses your suggestion, in` : "edited the step that uses your suggestion in"),
  postReply: "replied to your post",
  /** CN-09: a comment on someone else's build, in a thread or a build the reader watches. */
  commentedOn: "commented on",
  whyBuild: "Your build",
  whyCommented: "You commented here",
  whyWatch: "You watch this build",
  whyMentioned: "You were mentioned",
  whyPublished: "You asked for new builds",
  whySaved: "You saved this build",
  whyPost: "Your post",
  /** CM-09: why a post's row reached this person, from `metadata.why`. */
  whyFollow: { started: "You started this", replied: "You replied", followed: "You follow this", mentioned: "You were mentioned", built: "Your build" } as Record<string, string>,
  grouped: (n: number) => `${n} in the last day`,
  muteThread: "Mute this thread",
  unmuteThread: "Unmute this thread",
  muted: "Muted",
  mute: "Mute this build",
  unmute: "Unmute this build",
  rowOptions: "Options for this row",
  /** RE-17: what's new from people they follow, in their AI. */
  caughtUpNever: "Ask your AI what's new from people you follow. Press this when you've seen it, and next time it starts from there.",
  caughtUpAt: (ago: string) => `You caught up ${ago === "now" ? "just now" : `${ago} ago`}. When you ask your AI what's new from people you follow, it starts from there.`,
  markCaughtUp: "Mark as caught up",
} as const;

/** Why this person got the row. A saver of a build (a node or collection row) is told only what a saver hears. */
export function whyLineOf(n: Pick<Notification, "kind" | "target_type"> & { metadata?: Notification["metadata"] }): string | null {
  if (n.target_type === "node" || n.target_type === "collection") return ACTIVITY_COPY.whySaved;
  // CM-09: a post's row says why it reached this person ("You started this", "You replied"), as the database wrote it.
  const why = typeof n.metadata?.why === "string" ? ACTIVITY_COPY.whyFollow[n.metadata.why] : undefined;
  if (why && n.target_type === "post") return why;
  // CN-09: a comment's row says it the same way when the database wrote it.
  if (n.metadata?.why === "watching") return ACTIVITY_COPY.whyWatch;
  if (n.metadata?.why === "commented") return ACTIVITY_COPY.whyCommented;
  // A new build is told only to a follower who asked; before that migration its row gives no reason.
  if (n.metadata?.why === "asked") return ACTIVITY_COPY.whyPublished;
  switch (n.kind) {
    case "comment":
    case "suggestion":
    case "rebuilt":
    case "piece_used":
    case "like":
      return ACTIVITY_COPY.whyBuild;
    case "reply":
    case "suggestion_used":
    case "step_edited":
      return ACTIVITY_COPY.whyCommented;
    case "mentioned":
      return ACTIVITY_COPY.whyMentioned;
    case "post_reply":
    case "post_thread":
      return ACTIVITY_COPY.whyPost;
    default:
      return null;
  }
}

/** Savers hear that a saved build changed, never what was said on it: a saver row of any comment kind is dropped. */
export function isSaverComment(n: Pick<Notification, "kind" | "target_type">): boolean {
  return (n.target_type === "node" || n.target_type === "collection") && ["comment", "reply", "suggestion", "suggestion_used", "step_edited"].includes(n.kind);
}

/** "@handle", else their name, else null. */
function actorLabel(n: Pick<Notification, "actor">): string | null {
  const handle = n.actor?.username?.trim();
  if (handle) return `@${handle.replace(/^@/, "")}`;
  return n.actor?.display_name?.trim() || null;
}

const threadOf = (n: Notification): ActivityRow["thread"] => (n.thread && n.thread.muted !== null ? { kind: n.thread.kind, key: n.thread.key, muted: n.thread.muted } : null);

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The mono line: what the stored message adds to the verb, or the message itself when it is not a fixed one. */
function detailOf(kind: ActivityKind, stored: string): string | null {
  if (!stored) return null;
  const fixed = FIXED[kind];
  return Object.prototype.hasOwnProperty.call(fixed, stored) ? fixed[stored] : stored;
}

/** One notification as the row the view draws. `coverSrc` is the signed thumbnail, when there is one. */
export function activityRowOf(n: Notification, coverSrc: string | null): ActivityRow {
  const kind = isBuildNotificationKind(n.kind) ? n.kind : null;
  const name = actorLabel(n);
  const message = notificationMessage(n);
  const stored = n.body?.trim() ?? "";
  const title = kind !== null && kind !== "follow" ? n.build?.title?.trim() || null : null;

  let who: string;
  let detail: string | null = null;
  if (isPostNotificationKind(n.kind)) {
    // UX-07 P5: a topic or a reply: who, the fixed words, then the topic's heading (or, for a topic started from a build, the
    // build's title). The row is the same row; it leads to the topic, at the reply where there is one.
    return {
      id: n.id,
      kind: null,
      square: n.kind === "post_started" ? "topic" : n.kind === "post_reply" || n.kind === "post_thread" ? "reply" : n.kind === "post_like" ? "like" : null,
      actorLabel: name,
      at: n.created_at,
      actor: { id: n.actor?.id ?? n.actor_id ?? n.id, name: n.actor?.display_name?.trim() || n.actor?.username?.trim() || "Someone", avatarUrl: n.actor?.avatar_url ?? null },
      who: name ? `${name} ${n.kind === "post_reply" ? ACTIVITY_COPY.postReply : message}` : capitalise(n.kind === "post_reply" ? ACTIVITY_COPY.postReply : message),
      why: whyLineOf(n),
      thread: threadOf(n),
      title: n.kind === "post_started" ? n.build?.title?.trim() || null : n.target?.title?.trim() || null,
      detail: null,
      cover: n.kind === "post_started" && n.build ? { src: coverSrc, seed: n.build.id } : null,
      unread: !n.is_read,
      href: notificationHref(n),
    };
  }
  if (kind === null) {
    // No drawn kind: its stored message, which names its own actor — except a
    // direct message's, which is only the verb.
    who = n.kind === "message_received" && name ? `${name} ${message}` : message;
  } else if (kind !== "follow" && title === null) {
    // The build has gone, or this reader cannot read it: the message says what
    // happened, with nothing to hang a title on.
    who = name ? `${name} ${message}` : capitalise(message);
  } else {
    const lead = kind === "suggestion" ? ACTIVITY_COPY.suggestionOn(n.step) : kind === "piece_used" ? ACTIVITY_COPY.pieceUsed(n.step) : kind === "step_edited" ? ACTIVITY_COPY.stepEdited(n.step) : kind === "comment" && stored === "commented" ? ACTIVITY_COPY.commentedOn : LEAD[kind];
    who = `${name ?? "Someone"} ${lead}`;
    detail = detailOf(kind, stored);
  }

  return {
    id: n.id,
    kind,
    square: kind === null || kind === "reproduced" ? null : kind,
    actorLabel: name && who.startsWith(name) ? name : null,
    at: n.created_at,
    actor: {
      id: n.actor?.id ?? n.actor_id ?? n.id,
      name: n.actor?.display_name?.trim() || n.actor?.username?.trim() || "Someone",
      avatarUrl: n.actor?.avatar_url ?? null,
    },
    who,
    title,
    detail: (n.group_count ?? 1) > 1 ? ACTIVITY_COPY.grouped(n.group_count as number) : detail,
    why: whyLineOf(n),
    thread: threadOf(n),
    buildId: n.build?.id ?? null,
    muted: n.muted,
    count: n.group_count ?? 1,
    cover: n.build ? { src: coverSrc, seed: n.build.id } : null,
    unread: !n.is_read,
    href: notificationHref(n),
    rebuildId: kind === "rebuilt" ? n.build?.id ?? null : null,
  };
}

/* ── the days ── */

/** The named days. Before this week a day is its date ("12 Nov"), or "Earlier" for a time that cannot be read. */
export const ACTIVITY_DAYS = ["Today", "Yesterday", "This week", "Earlier"] as const;
export type ActivityDay = string;

export interface ActivityGroup {
  day: ActivityDay;
  rows: ActivityRow[];
}

/**
 * The viewer's local day a row falls in. The week starts on Monday, as the
 * week's challenges do; on a Monday, "Earlier this week" is empty. Midnights
 * are built from the calendar, never by subtracting 24 hours, so a change of
 * clocks moves nothing into the wrong day.
 */
export function dayOf(at: string, now: Date): ActivityDay {
  const time = Date.parse(at);
  if (!Number.isFinite(time)) return "Earlier";
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  if (time >= new Date(y, m, d).getTime()) return "Today";
  if (time >= new Date(y, m, d - 1).getTime()) return "Yesterday";
  if (time >= new Date(y, m, d - ((now.getDay() + 6) % 7)).getTime()) return "This week";
  const when = new Date(time);
  return when.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(when.getFullYear() === y ? null : { year: "numeric" }) });
}

/** The rows under their days: the named days first in their order, then the dated days newest first (the order the rows
    came in), each keeping its own order. Empty days are left out. */
export function groupByDay(rows: readonly ActivityRow[], now: Date): ActivityGroup[] {
  const byDay = new Map<ActivityDay, ActivityRow[]>();
  for (const row of rows) {
    const day = dayOf(row.at, now);
    byDay.set(day, [...(byDay.get(day) ?? []), row]);
  }
  const named = ["Today", "Yesterday", "This week"];
  const dated = [...byDay.keys()].filter((day) => !named.includes(day) && day !== "Earlier");
  const order = [...named, ...dated, "Earlier"];
  return order.filter((day) => byDay.has(day)).map((day) => ({ day, rows: byDay.get(day)! }));
}

/** The groups with only the chosen kinds' rows, and never a run ("ran your build" is not drawn); a day left empty goes. */
export function filterGroups(groups: readonly ActivityGroup[], chosen: ReadonlySet<ActivityKind>): ActivityGroup[] {
  return groups
    .map((group) => ({ day: group.day, rows: group.rows.filter((row) => row.kind !== "reproduced" && matchesKinds(row.kind, chosen)) }))
    .filter((group) => group.rows.length > 0);
}

/* ── the words around the list ── */

const count = (n: number) => n.toLocaleString("en-GB");

/** The list's subtitle: "3 unread · live", the second half only while the channel is live. */
export function unreadLine(unread: number, live: boolean): string {
  return `${count(unread)} unread${live ? " · live" : ""}`;
}

/** The phone's heading. */
export function unreadHeading(unread: number): string {
  return unread === 0 ? "All caught up" : `${count(unread)} unread`;
}
