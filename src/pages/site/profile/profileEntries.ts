/* UX-10 P6: the feed's items as the entries ProfileFeed draws. PURE: the page reads, this maps.

   A build's display follows `buildDisplayOf`: its own choice, else the owner's, else its first post when it has one, otherwise
   its Map card. Both drawings are mapped, so the `···` switch needs no read; the Map's drawing fills in when the Maps arrive. */

import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import { replyHref, headingOf, toCardData, topicHref } from "@/components/post/postCardModel";
import type { RowEngagement } from "@/components/social/EngagementRow";
import type { BuildMap } from "@/lib/build/buildsMaps";
import type { BuildsTableBuild, GalleryPostBuild } from "@/lib/build/gallery";
import type { CardExtras } from "@/lib/openbuilds/cardWork";
import type { ProfileFeedItem, ProfileRepostItem } from "@/lib/profile/getProfileFeed";
import type { RepostAction } from "@/lib/reposts/live";
import type { RepostTarget } from "@/lib/reposts/types";
import type { BuildDisplay } from "@/lib/profile/settings";
import { cardOf } from "@/pages/site/builds/mapsModel";

import type { FeedEntry } from "./ProfileFeed";
import { buildDisplayOf, rebuiltFromLine, repliedToLine } from "./profileFeedModel";

export interface EntryContext {
  maker: { id: string; handle: string; name: string; avatarUrl: string | null };
  ownerDisplay: BuildDisplay;
  extras: CardExtras;
  srcByPath: MediaSrcMap;
  engagement: (buildId: string) => RowEngagement | undefined;
  /** RP-03: each thing's Repost. */
  repost?: (target: RepostTarget) => RepostAction | undefined;
  /** The Maps read so far, by build id. */
  maps: ReadonlyMap<string, BuildMap>;
  /** The Maps' read failed. */
  mapsFailed: boolean;
  now: number;
}

/** The Builds table's shape of a build, which the Map card's model reads. */
export function tableBuildOf(build: GalleryPostBuild, maker: EntryContext["maker"]): BuildsTableBuild {
  return {
    id: build.id,
    slug: build.slug,
    title: build.title,
    shape: build.shape,
    madeWith: build.made_with ?? [],
    publishedAt: build.published_at ?? null,
    rebuildCount: build.rebuild_count ?? 0,
    ...(build.classifiedAs ? { classifiedAs: build.classifiedAs } : null),
    maker: { handle: maker.handle, name: maker.name },
    open: { count: 0 },
  };
}

/** Whether the build has a first post to show: its write-up's thread. */
export const hasFirstPost = (build: Pick<GalleryPostBuild, "post_doc">): boolean => Boolean(build.post_doc);

/** RP-03: a plain repost: the line names the profile's owner, and the card is the thing's own. */
function repostEntryOf(item: ProfileRepostItem, context: EntryContext): FeedEntry {
  const { repost, post } = item;
  const { maker } = context;
  const base = { kind: "repost" as const, key: item.key, id: item.id, pinned: false, reposted: { people: [{ id: maker.id, handle: maker.handle, name: maker.name, avatarUrl: maker.avatarUrl, at: item.at }], count: 1 } };
  if (repost.of === "piece") {
    return { ...base, heading: repost.piece.build.title || "Untitled build", builderId: repost.piece.builder.id, repost: context.repost?.(repost.piece.target), of: { kind: "piece", piece: { ...repost.piece, reposted: base.reposted } } };
  }
  if (repost.of === "post" && post) {
    const to = post.parentId ? replyHref(post.rootId, post.id) : topicHref(post.id);
    const card = toCardData(post, { ...context.extras, now: context.now, hrefOf: () => to, strip: !post.parentId });
    return { ...base, heading: card.heading || "Untitled post", builderId: post.authorId, repost: post.hiddenBy ? undefined : context.repost?.({ kind: "post", postId: post.id }), of: { kind: "post", card } };
  }
  const { build, builder } = repost as Extract<typeof repost, { of: "build" }>;
  const action = context.repost?.({ kind: "build", buildId: build.id });
  return {
    ...base,
    heading: build.title || "Untitled build",
    builderId: builder.id,
    repost: action,
    of: {
      kind: "build",
      post: { build, srcByPath: context.srcByPath, makerHandle: builder.handle, makerName: builder.name ?? builder.handle ?? "Someone", makerAvatar: builder.avatarUrl, modelsUsed: build.models_used ?? [], classification: build.classifiedAs ?? null, engagement: context.engagement(build.id), repost: action },
    },
  };
}

export function entryOf(item: ProfileFeedItem, context: EntryContext): FeedEntry {
  const pinned = item.pinned !== null;
  switch (item.kind) {
    case "build": {
      const { build } = item;
      return {
        kind: "build",
        key: item.key,
        id: item.id,
        heading: build.title || "Untitled build",
        pinned,
        display: buildDisplayOf(item.display, context.ownerDisplay, hasFirstPost(build)),
        rebuiltFrom: build.parent_build_id ? rebuiltFromLine(build.source_handle_at_fork ?? null, build.source_title_at_fork ?? null) : null,
        rebuild: build.parent_build_id ? { id: build.id, note: build.rebuild_note ?? null } : null,
        post: {
          build,
          srcByPath: context.srcByPath,
          makerHandle: context.maker.handle,
          makerName: context.maker.name,
          makerAvatar: context.maker.avatarUrl,
          modelsUsed: build.models_used ?? [],
          classification: build.classifiedAs ?? null,
          engagement: context.engagement(build.id),
          repost: context.repost?.({ kind: "build", buildId: build.id }),
        },
        map: cardOf(tableBuildOf(build, context.maker), context.maps.get(build.id), context.now, context.mapsFailed),
      };
    }
    case "repost":
      return repostEntryOf(item, context);
    case "topic": {
      const card = toCardData(item.post, { ...context.extras, now: context.now, hrefOf: () => topicHref(item.post.id), strip: true });
      return { kind: "topic", key: item.key, id: item.id, heading: card.heading || "Untitled post", pinned, card };
    }
    case "reply": {
      const to = replyHref(item.post.rootId, item.post.id);
      const card = toCardData(item.post, { ...context.extras, now: context.now, hrefOf: () => to, strip: false });
      const rootHeading = item.root ? headingOf(item.root) : "";
      return {
        kind: "reply",
        key: item.key,
        id: item.id,
        heading: card.heading || (rootHeading ? `Reply in ${rootHeading}` : "Reply"),
        pinned,
        card,
        repliedTo: { text: repliedToLine(item.root?.author?.handle ?? null, item.root?.spaces[0]?.name ?? null), to },
      };
    }
  }
}
