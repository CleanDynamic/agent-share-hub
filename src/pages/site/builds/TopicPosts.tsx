/* CN-08 H27: a topic page's Posts, as OpenBuilds draws a list of posts. Its own chunk: only the Posts tab loads the cards. */

import { useIsPhone } from "@/components/shell/useMinWidth";
import { toCardData, topicHref } from "@/components/post/postCardModel";
import { engagementFor, useEngagement } from "@/hooks/useEngagement";
import type { CardsPage } from "@/lib/openbuilds/cardWork";
import { PostList } from "@/pages/site/openbuilds/OpenBuildsFeedView";

export default function TopicPosts({ pages }: { pages: readonly CardsPage[] }) {
  const phone = useIsPhone();
  const now = Date.now();
  const cards = pages.flatMap((page) => page.posts.map((post) => toCardData(post, { work: page.extras.work, signed: page.extras.signed, digests: page.extras.digests, labelled: page.extras.labelled, now, hrefOf: (target) => topicHref(target.id) })));
  const engagement = useEngagement(cards.flatMap((card) => (card.engagementBuild ? [card.engagementBuild.id] : [])));
  return <PostList phone={phone} items={cards.map((card) => ({ card, engagement: card.engagementBuild ? engagementFor(engagement, card.engagementBuild.id) : undefined }))} />;
}
