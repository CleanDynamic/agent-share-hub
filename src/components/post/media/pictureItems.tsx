// pictureItems: what the picture viewer says about each of its items (VW-01), for the panel and the phone's block.
//
// A picture: the step it comes from, the build's title, "builder · day · picture n of m" and its caption. The Map: the build's title,
// the builder and the day, and the build's head line. Pictures that belong to no build have no title and no builder.

import type { CSSProperties } from "react";

import type { GalleryMedia } from "@/lib/build";
import { PostBody } from "@/components/post/PostBody";
import { postType } from "@/components/post/postType";
import { usePostRefs } from "@/components/post/RefLinks";
import { pieceHash } from "@/lib/build/addresses";
import { GRID_LINKS_COPY, linkedStep } from "@/lib/build/gridSteps";
import { parseRefTo, type PostBlock } from "@/lib/build/thread";
import type { ViewerBuildItem } from "@/lib/post/viewerItems";
import { t } from "@/lib/theme/tokens";

import type { ViewerBuildValue } from "./MediaViewer";
import { PICTURE_INK } from "./shade";
import { VIEWER_COPY, metaLine } from "./viewerCopy";
import type { ViewerContext, ViewerItemDescription } from "./viewerItem";
import { BLOCK, PANEL } from "./viewerRecipe";
import type { BuildViewerRequest } from "./viewerRequest";

/** The post's words in the panel's type, and in the block's on the scrim. */
const scaleOf = (phone: boolean) => {
  const base = postType(phone);
  const words: CSSProperties = phone
    ? { fontSize: BLOCK.textSize, lineHeight: `${BLOCK.textLine}px`, color: PICTURE_INK, letterSpacing: 0 }
    : { fontSize: PANEL.story.textSize, lineHeight: `${PANEL.story.textLine}px`, color: t.text };
  return phone ? { ...base, title: { ...base.title, ...words }, heading: { ...base.heading, ...words }, body: { ...base.body, ...words }, small: { ...base.small, ...words } } : { ...base, body: { ...base.body, ...words }, small: { ...base.small, ...words } };
};
const PHONE_SCALE = scaleOf(true);
const PANEL_SCALE = scaleOf(false);

const EMPTY_MEDIA: ReadonlyMap<string, GalleryMedia> = new Map();
const EMPTY_SRC = new Map<string, string>();

/** An item's own words: a picture's caption, the Map's head line. */
const wordsOf = (item: ViewerBuildItem): PostBlock[] => (item.kind !== "map" ? item.caption : item.head ? [{ type: "paragraph", content: [{ type: "text", text: item.head }] }] : []);

/** Describes the viewer's items, by their place. */
export function usePictureItems(request: BuildViewerRequest, build: ViewerBuildValue | null, phone: boolean): (at: number) => ViewerItemDescription {
  const refs = usePostRefs();
  const { items } = request;
  const pictures = items.filter((item) => item.kind !== "map").length;
  const maker = request.build ? build?.maker : undefined;

  const contextOf = (step: string | null): ViewerContext | null => {
    const entry = linkedStep(step, refs?.lookup);
    const target = entry ? parseRefTo(entry.to) : null;
    if (!refs || !entry || !target) return null;
    return { badge: entry.number, words: GRID_LINKS_COPY.from(entry), to: { href: pieceHash({ kind: "node", id: target.id }), onGo: (from) => refs.onGo(entry.to, from) } };
  };

  return (at) => {
    const item = items[at];
    const words = wordsOf(item);
    return {
      context: item.kind === "map" ? null : contextOf(item.step),
      title: request.build?.title || null,
      meta: metaLine([maker?.name, maker?.day, item.kind !== "map" && pictures > 1 ? VIEWER_COPY.picture(at + 1, pictures) : null]),
      story: words.length > 0 ? { text: <PostBody post={{ content: words }} mediaById={EMPTY_MEDIA} srcByPath={EMPTY_SRC} phone={phone} scale={phone ? PHONE_SCALE : PANEL_SCALE} /> } : undefined,
    };
  };
}
