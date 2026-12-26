/* UX-10: the profile as a feed. The pure rules the head, the feed and the side column follow: what each line says, what drops
   out, which filter options show, how a build is drawn. NOTHING HERE FETCHES. */

import type { ProfileFilter } from "@/lib/profile/getProfileFeed";
import type { BuildDisplay, FeedFilter } from "@/lib/profile/settings";
import { REPOST_COPY } from "@/lib/reposts/copy";

/** 1,284: `en-GB` grouping everywhere a count is printed. */
const count = (n: number): string => n.toLocaleString("en-GB");
const plural = (n: number, one: string, many: string = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** "Feb 2026" from a timestamp; null for one that is not a date. */
export function joinedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  return at.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

/* ── the head ── */

export interface MetaPart {
  key: "handle" | "place" | "joined" | "followers" | "following";
  text: string;
  /** The followers and following parts link to their lists. */
  to?: string;
}

/** `@maya · Leeds · joined Feb 2026 · 412 followers · 180 following`: the parts that exist; a zero count drops out. */
export function metaParts(input: { handle: string; place: string | null; joined: string | null; followers: number; following: number }): MetaPart[] {
  const parts: MetaPart[] = [];
  if (input.handle) parts.push({ key: "handle", text: `@${input.handle}` });
  if (input.place?.trim()) parts.push({ key: "place", text: input.place.trim() });
  if (input.joined) parts.push({ key: "joined", text: `joined ${input.joined}` });
  if (input.followers > 0) parts.push({ key: "followers", text: plural(input.followers, "follower"), to: `/profile/${input.handle}/followers` });
  if (input.following > 0) parts.push({ key: "following", text: `${count(input.following)} following`, to: `/profile/${input.handle}/following` });
  return parts;
}

export interface RecordFigures {
  builds: number;
  rebuiltFrom: number;
  firstRebuildSlug: string | null;
  topicsAndReplies: number;
}

export interface RecordPart {
  key: "rebuilt";
  text: string;
  to: string;
}

/** `rebuilt from 6 times`; a zero part drops out. Synth 12: no reproduction count. CS-13: the counts of builds, and of topics and
    replies, are not social counts (comments, suggestions, rebuilds, saves, likes, followers), so they are not shown: the lists are. */
export function recordParts(handle: string, figures: RecordFigures): RecordPart[] {
  const feed = (show: FeedFilter) => `/profile/${handle}?show=${show}`;
  const parts: RecordPart[] = [];
  if (figures.rebuiltFrom > 0) {
    parts.push({
      key: "rebuilt",
      text: `rebuilt from ${plural(figures.rebuiltFrom, "time")}`,
      to: figures.firstRebuildSlug ? `/b2/${figures.firstRebuildSlug}` : feed("builds"),
    });
  }
  return parts;
}

/** One line about them: up to 160 characters, on one line. */
export const ONE_LINE_SHOWN = 160;
export function oneLineOf(bio: string | null | undefined): string | null {
  const line = (bio ?? "").replace(/\s+/g, " ").trim();
  if (!line) return null;
  const chars = [...line];
  return chars.length > ONE_LINE_SHOWN ? `${chars.slice(0, ONE_LINE_SHOWN - 1).join("")}…` : line;
}

/** A link as the head shows it: the host alone, without www. */
export function linkHostOf(link: string): string {
  try {
    return new URL(link).host.replace(/^www\./, "");
  } catch {
    return link;
  }
}

/** `@maya's profile is private.` */
export const privateLine = (handle: string): string => `@${handle}'s profile is private.`;

/* ── the feed ── */

/** CN-10 H18: the page's filters: the owner can open on any of `FeedFilter`; Suggestions, and RP-03's Reposts, are only ever chosen. */
export type ShownFilter = ProfileFilter | "suggestions";

export const FEED_OPTIONS: readonly { value: ShownFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "builds", label: "Builds" },
  { value: "topics", label: "Posts" },
  { value: "replies", label: "Replies" },
  { value: "reposts", label: REPOST_COPY.profile.filter },
  { value: "suggestions", label: "Suggestions" },
];

export interface KindCounts {
  builds: number;
  topics: number;
  replies: number;
  notes: number;
  /** CN-10: theirs that a builder used. Absent: not known, so not offered. */
  suggestions?: number;
  /** RP-03: whether they have a plain repost. Absent: not known, or reposts aren't live, so not offered. */
  reposts?: boolean;
}

/** The filter's options: an option with no items is hidden, All never is. Unknown counts hide nothing but Suggestions and Reposts. Synth 12: no Notes. */
export function feedOptions(counts: KindCounts | null): { value: ShownFilter; label: string }[] {
  return FEED_OPTIONS.filter((option) => option.value === "all" || (option.value === "reposts" ? counts?.reposts === true : option.value === "suggestions" ? (counts?.suggestions ?? 0) > 0 : !counts || (counts[option.value as Exclude<keyof KindCounts, "reposts">] ?? 0) > 0));
}

/** The filter the feed opens on: `?show=` wins, then the owner's, then All; an option that is hidden falls back to All. */
export function shownFilter(param: string | null, ownerDefault: FeedFilter, counts: KindCounts | null): ShownFilter {
  const options = feedOptions(counts).map((option) => option.value);
  const asked = FEED_OPTIONS.some((option) => option.value === param) ? (param as ShownFilter) : ownerDefault;
  return options.includes(asked) ? asked : "all";
}

/** How a build shows: its own choice, else the owner's, else its first post when it has one; with no first post, its Map card. */
export function buildDisplayOf(own: BuildDisplay | null, ownerDefault: BuildDisplay | null, hasFirstPost: boolean): BuildDisplay {
  const chosen = own ?? ownerDefault ?? "first_post";
  return chosen === "first_post" && !hasFirstPost ? "map" : chosen;
}

export interface EmptyFeed {
  line: string;
  /** On your own profile, one action. */
  action: { label: string; to: string } | null;
}

/** An empty filter: one sentence and, on your own profile, one action. */
export function emptyFeed(filter: ShownFilter, own: boolean): EmptyFeed {
  switch (filter) {
    case "builds":
      return { line: "No builds yet.", action: own ? { label: "New build", to: "/compose/new" } : null };
    case "topics":
      return { line: "No posts yet.", action: own ? { label: "New post", to: "/openbuilds?new=1" } : null };
    case "replies":
      return { line: "No replies yet.", action: null };
    case "reposts":
      return { line: REPOST_COPY.profile.none, action: null };
    case "notes":
      return { line: "No notes yet.", action: null };
    default:
      return { line: "Nothing here yet.", action: own ? { label: "New build", to: "/compose/new" } : null };
  }
}

/** `Replied to @kit in <space>`, or `Replied to @kit's topic` when the topic is in no space. */
export function repliedToLine(rootHandle: string | null, spaceName: string | null): string {
  const who = rootHandle ? `@${rootHandle}` : "someone";
  return spaceName ? `Replied to ${who} in ${spaceName}` : `Replied to ${who}'s post`;
}

/** `Rebuilt from @maya`, or the source's title when the handle is not known. */
export function rebuiltFromLine(handle: string | null, title: string | null): string | null {
  if (handle) return `Rebuilt from @${handle}`;
  return title?.trim() ? `Rebuilt from ${title.trim()}` : null;
}

/* ── the side column ── */

/** Decision 9: roles written out. CM-11: the people who run a space say so. */
export const STANDING_LABEL = { runner: "Runs this space", created: "Created", moderator: "Moderator", member: "Member" } as const;

export interface OthersLine {
  key: "rebuilt" | "step" | "suggestions";
  text: string;
  to: string;
}

/** CN-10: the words of the two lines after the rebuilds, and a used suggestion's second line. */
export const WHERE_COPY = {
  stepUsed: (step: string, builds: number) => `${step} used in ${plural(builds, "build")}`,
  suggestionsUsed: (n: number) => `${plural(n, "suggestion")} used`,
  suggestionLine: (build: string, builder: string | null, date: string) => [build, builder ? `@${builder}` : null, date].filter(Boolean).join(" · "),
} as const;

/** "12 Oct 2026": the date a suggestion was used. */
export const usedOn = (iso: string): string => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** What others did with it: the rebuilds, the most reused step and the suggestions used, each dropping out at zero. CS-13: the counts of steps added and topics started are not social counts. */
export function othersLines(handle: string, figures: { rebuiltFrom: number; firstRebuildSlug: string | null; stepsAdded: number; topicsStarted: number; reusedStep?: { step: string; builds: number; to: string } | null; suggestionsUsed?: number }): OthersLine[] {
  const lines: OthersLine[] = [];
  if (figures.rebuiltFrom > 0) lines.push({ key: "rebuilt", text: `Rebuilt from here ${plural(figures.rebuiltFrom, "time")}`, to: figures.firstRebuildSlug ? `/b2/${figures.firstRebuildSlug}` : `/profile/${handle}?show=builds` });
  if (figures.reusedStep && figures.reusedStep.builds > 0) lines.push({ key: "step", text: WHERE_COPY.stepUsed(figures.reusedStep.step, figures.reusedStep.builds), to: figures.reusedStep.to });
  if ((figures.suggestionsUsed ?? 0) > 0) lines.push({ key: "suggestions", text: WHERE_COPY.suggestionsUsed(figures.suggestionsUsed as number), to: `/profile/${handle}?show=suggestions` });
  return lines;
}

/** At most this many spaces before Show all. */
export const SPACES_SHOWN = 5;
