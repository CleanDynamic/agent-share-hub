/* CN-00 Part 1: OpenBuilds and a space with sample posts, for `/dev/kit/pages/vision-openbuilds` (`?view=space` for the space).

   Modelled on the connectivity reference's scratch page (`design/reference/connectivity/source/ScratchOpenBuilds.tsx.txt`), which
   this replaces: the same three posts, the same spaces, read through the views' own props as they are today. Presentation only. */

import { readOf } from "@/components/pagestate/pageStateModel";
import type { PostCardData } from "@/components/post/postCardModel";
import type { OpenSpaceRow } from "@/pages/site/openbuilds/openBuildsFeedModel";
import type { FeedItem, OpenBuildsFeedViewProps } from "@/pages/site/openbuilds/OpenBuildsFeedView";
import type { SpaceViewProps } from "@/pages/site/openbuilds/SpaceView";
import type { ThreadRow, WaitingRow } from "@/pages/site/openbuilds/yourThreads";

const noop = () => undefined;

const slugOf = (name: string): string => name.toLowerCase().replace(/ /g, "-");

const card = (id: string, name: string, handle: string, age: string, space: string, heading: string, text: string, stillOpen: boolean, replies: number): FeedItem => {
  const data: PostCardData = {
    id,
    to: `/openbuilds/topics/${id}`,
    author: { id: handle, name, handle, avatarUrl: null },
    age,
    spaces: [{ slug: slugOf(space), name: space }],
    heading,
    text,
    attachments: [],
    stillOpen,
    tags: [],
    replies: replies ? { count: replies, people: [], detail: "Last reply 20m ago", to: `/openbuilds/topics/${id}` } : null,
    pinned: false,
    hidden: null,
    engagementBuild: null,
  };
  return { card: data };
};

/** The three posts of the reference, newest first. */
export const OPENBUILDS_POSTS: readonly FeedItem[] = [
  card("t1", "Ana Reyes", "ana", "2h", "Design systems", "Keeping layouts consistent across generated pages", "Each new page drifts from the first. How do you keep spacing and type the same?", true, 8),
  card("t2", "Sam Okafor", "sam", "5h", "Prompt evals", "Best way to test a Cursor rule before sharing it?", "I have three versions of a rule and no way to compare them.", true, 3),
  card("t3", "Lee Park", "lee", "1d", "Claude Code", "Show your homepage builds", "Post a homepage you built this month, with the steps.", false, 14),
];

/** The right column's rows, as `YourThreads` takes them. */
export const OPENBUILDS_THREADS: readonly ThreadRow[] = [
  { id: "t1", title: "Keeping layouts consistent across generated pages", line: "You replied · 2h", at: "2026-12-15T10:00:00Z", unseen: 2, reason: "started", space: null, to: "/openbuilds/topics/t1#reply-r9" },
  { id: "t3", title: "Show your homepage builds", line: "You started it · 1d", at: "2026-12-14T09:00:00Z", unseen: 0, reason: "started", space: null, to: "/openbuilds/topics/t3" },
];

export const OPENBUILDS_WAITING: readonly WaitingRow[] = [{ id: "t4", title: "Why does my agent stop after one tool call?", line: "Ask for help · Claude Code · 8h", to: "/openbuilds/topics/t4" }];

export function visionOpenBuildsProps(show: "mine" | "everyone" | "unanswered" = "mine"): Omit<OpenBuildsFeedViewProps, "right"> {
  return {
    signedIn: true,
    scope: show === "mine" ? "mine" : "everyone",
    onScope: noop,
    open: false,
    onOpen: noop,
    notAnswered: show === "unanswered",
    onNotAnswered: noop,
    onPost: noop,
    onFindSpaces: noop,
    signInTo: "/openbuilds",
    spaces: {
      read: readOf("ready"),
      rows: [
        { id: "1", slug: "design-systems", name: "Design systems", fresh: 3 },
        { id: "2", slug: "claude-code", name: "Claude Code", fresh: 0 },
        { id: "3", slug: "prompt-evals", name: "Prompt evals", fresh: 1 },
      ],
    },
    posts: { read: readOf("ready"), items: OPENBUILDS_POSTS.filter((item) => show !== "unanswered" || item.card.stillOpen) },
  };
}

export function visionSpaceProps(tab: "posts" | "shared" = "posts", empty = false): SpaceViewProps {
  return {
    name: "Design systems",
    description: "Keeping generated pages consistent: tokens, type and spacing.",
    meta: "Run by @ana and @kofi",
    orderLine: "Newest first, by when posted",
    rules: "Show the build.\nSay what you tried.",
    role: "member",
    tab,
    work: { read: readOf("ready"), cards: empty ? [] : SPACE_WORK },
    onTab: noop,
    onJoin: noop,
    onPost: noop,
    posts: { status: "ready", onRetry: noop, read: readOf("ready"), items: OPENBUILDS_POSTS.filter((item) => item.card.spaces.some((space) => space.slug === "design-systems")).concat(OPENBUILDS_POSTS.slice(2)).map((item) => ({ ...item, card: { ...item.card, spaces: [] } })) },
  };
}

/* ── CN-06 ── */

/** The spaces the reader is not in, newest first. */
export const OPENBUILDS_SPACES: readonly OpenSpaceRow[] = [
  { id: "s4", slug: "data-work", name: "Data work", purpose: "Cleaning, joining and checking tables with a model.", posts: "12 posts" },
  { id: "s5", slug: "agents-in-ci", name: "Agents in CI", purpose: "Runs that open, review and fix pull requests.", posts: "1 post" },
  { id: "s6", slug: "small-tools", name: "Small tools", purpose: "One page, one job.", posts: null },
];

const work = (id: string, name: string, handle: string, age: string, heading: string, text: string, replies: number): PostCardData => ({ ...card(id, name, handle, age, "Design systems", heading, text, false, replies).card, spaces: [] });

/** The reference's three cards of Work. */
export const SPACE_WORK: readonly PostCardData[] = [
  work("w1", "Ana Reyes", "ana", "2h", "Consistent page layouts", "Answers ‘Keeping layouts consistent’", 8),
  work("w2", "Sam Okafor", "sam", "5h", "Step 2 · Write the tokens", "Quoted in ‘Naming colour tokens’", 3),
  work("w3", "Lee Park", "lee", "1d", "Bakery homepage", "Shared in ‘Show your homepage builds’", 14),
];
