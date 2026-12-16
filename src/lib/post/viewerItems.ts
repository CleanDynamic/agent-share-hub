// viewerItems: what the picture viewer shows for a build (PV-01, README Decisions 2 and 3).
//
// Pure: it reads its arguments and nothing else. The items are every picture the build's post shows, in document order,
// then the build's Map when the build page shows it. A picture's caption is the post's own words for it: the text blocks
// between the previous picture and this one (for the first picture, every one before it), kept as the post's nodes so the
// post's renderer draws them, reference links and all. A picture with no words before it takes its ALT text as its caption;
// one with neither has none. Every picture of a grid carries the grid's step, the "From step n" the post draws under it.

import type { GalleryMedia } from "@/lib/build";
import { gridStepOf, mediaAttrsOf, toGrids, type PostBlock, type PostMediaAttrs, type ThreadDoc, type ThreadParagraph } from "@/lib/build/thread";

/** Where a caption's words come from: the post's own, the picture's ALT text, or nowhere. */
export type CaptionSource = "post" | "alt" | null;

export interface ViewerPictureItem {
  /** A video keeps its kind; anything else is a picture. */
  kind: "picture" | "video";
  media: GalleryMedia | undefined;
  /** The node's attributes as readers draw them (`mediaAttrsOf`): crop, warnings and the rest. */
  attrs: PostMediaAttrs;
  alt: string;
  /** The grid's step reference, "node:<id>", or null. */
  step: string | null;
  /** The blocks the caption draws: the post's own, or one paragraph of the ALT text. Empty for none. */
  caption: PostBlock[];
  captionFrom: CaptionSource;
}

export interface ViewerMapItem {
  kind: "map";
  /** The build's head line, "8 sessions · 1 agent · 22 steps · …", the Map's caption. */
  head: string | null;
}

export type ViewerBuildItem = ViewerPictureItem | ViewerMapItem;

export interface ViewerItemsOptions {
  /** The build page shows the build's Map: it comes last, with this head line. Absent or null: no Map. */
  map?: { head: string | null } | null;
}

const TEXT_BLOCKS: ReadonlySet<string> = new Set(["paragraph", "heading", "codeBlock", "bulletList", "orderedList"]);

/** Whether a block says anything: a paragraph or a heading with no words is left out of a caption. */
function hasWords(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  const record = node as { type?: unknown; text?: unknown; content?: unknown };
  if (record.type === "text") return typeof record.text === "string" && record.text.trim().length > 0;
  return Array.isArray(record.content) && record.content.some(hasWords);
}

const altParagraph = (alt: string): ThreadParagraph => ({ type: "paragraph", content: [{ type: "text", text: alt }] });

/** The build's items, in order: its pictures, then its Map. `media` is the build's media by id. */
export function viewerItemsOf(doc: ThreadDoc | null | undefined, media: ReadonlyMap<string, GalleryMedia>, options: ViewerItemsOptions = {}): ViewerBuildItem[] {
  const items: ViewerBuildItem[] = [];
  const blocks = doc && Array.isArray(doc.content) ? toGrids(doc).content : [];
  let words: PostBlock[] = [];
  for (const block of blocks) {
    if (!block || typeof block !== "object") continue;
    if (block.type === "postMediaGrid") {
      const step = gridStepOf(block);
      for (const node of Array.isArray(block.content) ? block.content : []) {
        if (!node || node.type !== "postMedia") continue;
        const attrs = mediaAttrsOf(node);
        const one = media.get(attrs.mediaId);
        const alt = attrs.alt.trim();
        const caption = words.length > 0 ? words : alt ? [altParagraph(alt)] : [];
        items.push({ kind: one?.kind === "video" ? "video" : "picture", media: one, attrs, alt: attrs.alt, step, caption, captionFrom: words.length > 0 ? "post" : alt ? "alt" : null });
        words = [];
      }
    } else if (TEXT_BLOCKS.has(block.type) && hasWords(block)) {
      words = [...words, block as PostBlock];
    }
  }
  if (options.map) items.push({ kind: "map", head: options.map.head });
  return items;
}

/**
 * The Map item's option from the build page's reader view: only when the page itself shows the Map (`mapAvailable`: two or
 * more sessions, and the maker has it on), so the viewer never offers a Map the page does not.
 */
export function viewerMapOf(view: { counts: string; mapAvailable: boolean } | null | undefined): { head: string | null } | null {
  return view?.mapAvailable ? { head: view.counts || null } : null;
}

/** The index of the picture showing `mediaId` among the items (its first, should a picture be shown twice); -1 when none. */
export function viewerIndexOf(items: readonly ViewerBuildItem[], mediaId: string): number {
  return items.findIndex((item) => item.kind !== "map" && item.attrs.mediaId === mediaId);
}

/** The thread's posts back as one document, a `postBreak` between each: what `viewerItemsOf` reads where only the posts are held. */
export function docOfPosts(posts: readonly { content: readonly PostBlock[] }[]): ThreadDoc {
  return { type: "doc", content: posts.flatMap((post, index) => (index > 0 ? [{ type: "postBreak" as const }, ...post.content] : [...post.content])) };
}
