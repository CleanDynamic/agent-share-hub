// RP-01: what a build card's More holds, on the phone's sheet and in the desktop's menu alike. Rebuild is first once reposts are live,
// because its place in the row is Repost's then. Copy link comes last: the phone's sheet adds its own (and Share).
import type { MoreItem } from "@/components/shell/phoneBarRegistry";
import { REPOST_COPY } from "@/lib/reposts/copy";

export interface BuildMoreOf {
  slug: string;
  /** The builder's handle, where the card offers their profile. */
  handle?: string | null;
  /** A rebuild's card says "Open rebuild". */
  rebuild?: boolean;
}

export const buildMoreItems = ({ slug, handle, rebuild = false }: BuildMoreOf, live: boolean): MoreItem[] => [
  ...(live ? [{ label: REPOST_COPY.rebuild, to: `/rebuild/${slug}` }] : []),
  { label: rebuild ? REPOST_COPY.openRebuild : REPOST_COPY.openBuild, to: `/b2/${slug}` },
  ...(handle ? [{ label: `@${handle}`, to: `/profile/${encodeURIComponent(handle)}` }] : []),
];
