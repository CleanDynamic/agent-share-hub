// viewerRequest: what opens the picture viewer (PV-01, PV-06): a build's items, or a set of pictures that belong to no build,
// opened on one of them.

import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import type { PostMediaAttrs } from "@/lib/build/thread";
import type { ViewerBuildItem, ViewerPictureItem } from "@/lib/post/viewerItems";

import type { ViewerLayout } from "./viewerDev";

/** The build a viewer's items belong to. */
export interface ViewerBuild {
  id: string;
  slug: string;
  title: string;
}

/** A picture to open, as a grid holds it: its attributes and its media row. */
export interface ViewerItem {
  attrs: PostMediaAttrs;
  media: GalleryMedia | undefined;
}

/** What opens the viewer: a build's items (or a set of pictures that belong to no build), opened on one of them. */
export interface BuildViewerRequest {
  /** The build the items belong to. Null for pictures that belong to none (a topic's, a message's): no actions, no comment box. */
  build: ViewerBuild | null;
  /** `viewerItemsOf`: the build's pictures in the post's order, then its Map. */
  items: readonly ViewerBuildItem[];
  index: number;
  srcByPath: MediaSrcMap;
  /** Where focus goes back to. */
  returnTo: HTMLElement | null;
  /** The layout a development link asked for (`?viewer=`); absent, the window's width decides. */
  layout?: ViewerLayout;
}

export type OpenViewerRequest = BuildViewerRequest;

/** PV-06: pictures that belong to no build, as viewer items: each one's ALT text is its caption, and there is no Map. */
export function requestOfPictures(pictures: readonly ViewerItem[], index: number, srcByPath: MediaSrcMap, returnTo: HTMLElement | null): BuildViewerRequest {
  const items = pictures.map((picture): ViewerPictureItem => {
    const alt = picture.attrs.alt.trim();
    return {
      kind: picture.media?.kind === "video" ? "video" : "picture",
      media: picture.media,
      attrs: picture.attrs,
      alt: picture.attrs.alt,
      step: null,
      caption: alt ? [{ type: "paragraph", content: [{ type: "text", text: alt }] }] : [],
      captionFrom: alt ? "alt" : null,
    };
  });
  return { build: null, items, index, srcByPath, returnTo };
}
