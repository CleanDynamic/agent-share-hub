/* RP-03: a reposted session or step in a feed, at either size, with who reposted it over it. */

import { Suspense, lazy } from "react";

import type { XSize } from "@/components/gallery/xFeed";
import { RepostLine } from "@/components/reposts/RepostLine";

import type { HomePiecePost } from "./homeModel";

const PieceCard = lazy(() => import("@/components/reposts/PieceCard"));

/** Its card is loaded with the first one: a feed without one never downloads a build's tiles. */
export function PieceItem({ item, size, now }: { item: HomePiecePost; size: XSize; now: number }) {
  return (
    <>
      <RepostLine reposted={item.piece.reposted} size={size} now={now} builderId={item.piece.builder.id} repost={item.repost} />
      <Suspense fallback={<div aria-busy="true" style={{ minHeight: 200 }} />}>
        <PieceCard item={item.piece} size={size} now={now} repost={item.repost} />
      </Suspense>
    </>
  );
}
