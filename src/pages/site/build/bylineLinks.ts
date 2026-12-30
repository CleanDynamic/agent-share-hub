/* CN-02 H2, H22: the links after `@builder` in the byline. Pure.

   Rebuilt from <build> · <n> rebuilds · <n> posts, read from `useRelations` (CN-00's one read of every link), then, on the builder's
   own rebuild, Source changed Step <n>. A link with nothing to show is left out, so a build with no links draws the byline it drew
   before (F5). The words are the README's (CN series, "The words"); the longer sentence each link stands for is its hover title.

   Until CN-00's view is applied `useRelations` answers nothing, and the byline must not lose the credit in the meantime: each link
   then falls back to what the page already reads (the frozen credit and the source's slug, the page's rebuild list, the posts about the
   build). With the view applied the relations decide. */

import { pathOf, type Relation } from "@/lib/relations/relations";

export type BylineLinkKey = "rebuilt-from" | "rebuilds" | "posts" | "source-changed";

export interface BylineLink {
  key: BylineLinkKey;
  /** What the byline says. */
  label: string;
  to: string;
  /** The longer sentence, for the hover title and the accessible name. */
  title: string;
  /** VW-08: the rebuild a press opens in the rebuild viewer. Absent: the link is only a link. */
  opens?: string;
}

export const BYLINE_LINKS_COPY = {
  rebuiltFrom: (title: string) => `Rebuilt from ${title}`,
  rebuiltFromTitle: (title: string, handle: string | null) => (handle ? `Rebuilt from ${title} by @${handle}` : `Rebuilt from ${title}`),
  rebuilds: (n: number) => `${n} ${n === 1 ? "rebuild" : "rebuilds"}`,
  rebuildsTitle: "See the family on the lineage page",
  posts: (n: number) => `${n} ${n === 1 ? "post" : "posts"}`,
  postsTitle: (n: number) => (n === 1 ? "Open the post about this build" : "Open the newest post about this build"),
  sourceChanged: (steps: readonly string[]) => (steps.length === 1 ? `Source changed Step ${steps[0]}` : `Source changed ${steps.length} steps`),
  sourceChangedTitle: (source: string) => `${source} changed after you rebuilt it. Open it in the composer to take the change or keep yours.`,
  /** The group's accessible name. */
  group: "Links of this build",
} as const;

/** A post's address: its topic, without the reply. */
const postOf = (address: string): string | null => {
  const path = pathOf(address);
  return path.startsWith("/openbuilds/topics/") ? path : null;
};

export interface BylineLinksInput {
  /** The build's slug: where its lineage page is. */
  slug: string;
  /** The build's links, from both ends, its pieces' included (`useRelations(…, { inside: true })`), newest first. */
  relations: readonly Relation[];
  /** The frozen credit (`source_title_at_fork`, `source_handle_at_fork`); null when the build is not a rebuild. */
  credit: { title: string; handle: string | null } | null;
  /** Until the view is applied: the source's slug as the page read it. */
  sourceSlug?: string | null;
  /** Until the view is applied: how many rebuilds the page's own list holds. */
  rebuildCount?: number;
  /** VW-08: the build's rebuild, where it has one. With several, which one is meant is not known, so the count goes to the lineage page. */
  onlyRebuild?: string | null;
  /** Until the view is applied: the posts about the build, newest first, as the page read them. */
  posts?: readonly { to: string }[];
  /** H22: the builder's own rebuild whose source changed steps they have not answered. */
  sourceChanged?: { steps: readonly string[]; to: string; source: string } | null;
}

/** The byline's links, in the README's order. Empty: the byline draws as it did. */
export function bylineLinksOf(input: BylineLinksInput): BylineLink[] {
  const links: BylineLink[] = [];
  const fromView = input.relations.length > 0;

  /* Rebuilt from: the build's own `rebuilt_from` link out, else the frozen credit with the source's slug. The words are the frozen
     title, so a source renamed or taken down keeps its credit (rebuildCredit.ts). */
  const out = input.relations.find((relation) => relation.kind === "rebuilt_from" && relation.direction === "out" && !relation.from.includes("#"));
  const sourceTo = out ? pathOf(out.other) : input.sourceSlug ? `/b2/${input.sourceSlug}` : null;
  if (input.credit && sourceTo) {
    links.push({ key: "rebuilt-from", label: BYLINE_LINKS_COPY.rebuiltFrom(input.credit.title), to: sourceTo, title: BYLINE_LINKS_COPY.rebuiltFromTitle(input.credit.title, input.credit.handle), opens: input.slug });
  }

  /* <n> rebuilds: the rebuilds of the build itself, not of its pieces. It opens the lineage page. */
  const rebuilds = fromView
    ? input.relations.filter((relation) => relation.kind === "rebuilt_from" && relation.direction === "in" && !relation.to.includes("#")).length
    : (input.rebuildCount ?? 0);
  if (rebuilds > 0) links.push({ key: "rebuilds", label: BYLINE_LINKS_COPY.rebuilds(rebuilds), to: `/b2/${input.slug}/lineage`, title: BYLINE_LINKS_COPY.rebuildsTitle, ...(rebuilds === 1 && input.onlyRebuild ? { opens: input.onlyRebuild } : null) });

  /* <n> posts: each post once, however many of its replies or of the build's pieces it touches. It opens the newest; the rest are
     in Discussions about this build, which stays where it is. */
  const posts: string[] = [];
  if (fromView) {
    for (const relation of input.relations) {
      if (relation.direction !== "out" || (relation.kind !== "discussed_in" && relation.kind !== "answers")) continue;
      const post = postOf(relation.other);
      if (post && !posts.includes(post)) posts.push(post);
    }
  } else {
    for (const post of input.posts ?? []) if (!posts.includes(post.to)) posts.push(post.to);
  }
  if (posts.length > 0) links.push({ key: "posts", label: BYLINE_LINKS_COPY.posts(posts.length), to: posts[0], title: BYLINE_LINKS_COPY.postsTitle(posts.length) });

  if (input.sourceChanged && input.sourceChanged.steps.length > 0) {
    links.push({ key: "source-changed", label: BYLINE_LINKS_COPY.sourceChanged(input.sourceChanged.steps), to: input.sourceChanged.to, title: BYLINE_LINKS_COPY.sourceChangedTitle(input.sourceChanged.source) });
  }
  return links;
}
