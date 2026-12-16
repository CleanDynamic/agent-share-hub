// viewerRequest: what opens the picture viewer (PV-01). A build's items opened on one of them, or (until PV-06 moves every
// caller) one grid's pictures; and the request the body draws today.

import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import type { ViewerBuildItem } from "@/lib/post/viewerItems";

import type { ViewerRequest } from "./MediaViewer";
import type { ViewerLayout } from "./viewerDev";

/** The build a viewer's items belong to. */
export interface ViewerBuild {
  id: string;
  slug: string;
  title: string;
}

/** PV-01: a build's items, opened on one of them. */
export interface BuildViewerRequest {
  build: ViewerBuild;
  /** `viewerItemsOf`: the build's pictures in the post's order, then its Map. */
  items: readonly ViewerBuildItem[];
  index: number;
  srcByPath: MediaSrcMap;
  /** Where focus goes back to. */
  returnTo: HTMLElement | null;
  /** The layout a development link asked for (`?viewer=`); absent, the window's width decides. */
  layout?: ViewerLayout;
}

/** What opens the viewer: a build's items, or (until PV-06 moves every caller) one grid's pictures. */
export type OpenViewerRequest = ViewerRequest | BuildViewerRequest;

export function isBuildRequest(request: OpenViewerRequest): request is BuildViewerRequest {
  return "build" in request;
}

/** The request the body draws today: a build's pictures, its Map left out until PV-02 and PV-04 draw it. */
export function drawnRequest(request: OpenViewerRequest): ViewerRequest {
  if (!isBuildRequest(request)) return request;
  const pictures = request.items.flatMap((item, at) => (item.kind === "map" ? [] : [{ at, item: { attrs: item.attrs, media: item.media } }]));
  const shown = pictures.findIndex((one) => one.at >= request.index);
  return { items: pictures.map((one) => one.item), index: shown < 0 ? Math.max(0, pictures.length - 1) : shown, srcByPath: request.srcByPath, returnTo: request.returnTo, layout: request.layout };
}
