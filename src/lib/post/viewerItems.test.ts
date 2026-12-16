// PV-01 Part 1: the viewer's items on the BP fixture's post (e2e/build-page/build.ts).
import { describe, expect, it } from "vitest";

import type { GalleryMedia } from "@/lib/build";
import type { ThreadDoc } from "@/lib/build/thread";

import { N, media, postDoc } from "../../../e2e/build-page/build";
import { docOfPosts, viewerIndexOf, viewerItemsOf, viewerMapOf, type ViewerBuildItem, type ViewerPictureItem } from "./viewerItems";

const doc = postDoc as unknown as ThreadDoc;
const byId = new Map(media.map((one) => [one.id, one as unknown as GalleryMedia]));
const HEAD = "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec";

/** A block's words, its marks dropped. */
const words = (block: unknown): string => {
  const node = block as { text?: string; content?: unknown[] };
  return typeof node.text === "string" ? node.text : (node.content ?? []).map(words).join("");
};
const pictures = (items: readonly ViewerBuildItem[]) => items.filter((item): item is ViewerPictureItem => item.kind !== "map");

describe("viewerItemsOf", () => {
  const items = viewerItemsOf(doc, byId, { map: { head: HEAD } });

  it("gives the four pictures in the post's order, then the Map", () => {
    expect(items.map((item) => item.kind)).toEqual(["picture", "picture", "picture", "picture", "map"]);
    expect(pictures(items).map((item) => item.media?.id)).toEqual(media.map((one) => one.id));
    expect(items[4]).toEqual({ kind: "map", head: HEAD });
  });

  it("captions each picture with the post's paragraphs since the previous picture", () => {
    const captions = pictures(items).map((item) => item.caption.map(words));
    expect(captions).toEqual([
      [
        "A desk calculator for UK inheritance tax under the 2026/27 rules, built as a Claude artifact for a private banker at Coutts in London. Put in an estate by asset and it gives the bill, the residence band taper, the gift timeline, and what changes when pensions come into the estate on 6 April 2027.",
        "Every client and figure here is hypothetical.",
      ],
      [
        "The figures come from the rules table, gathered in Gemini with web search. The engine matches 40 estates worked by hand to the pound.",
        "For C-0147 the pension adds £534,600 of tax: £2,041,200 before 6 April 2027, £2,575,800 from it.",
      ],
      [
        "No client name appears anywhere: the header shows the desk's client ref only. Print makes one A4 page for the client file, and the letter drafter writes the covering letter, checked against the compliance wording.",
      ],
      [
        "Gifts sit on a seven-year timeline with taper relief, from the gift timeline session. Test data: 240 made-up estates and 612 gifts.",
        "How it was made: Rules and data, Engine, The calculator, Checks and rollout.",
      ],
    ]);
    expect(pictures(items).every((item) => item.captionFrom === "post")).toBe(true);
  });

  it("keeps the post's own nodes, so its reference links still draw", () => {
    const second = pictures(items)[1].caption[0] as { content: { marks?: { type: string; attrs: { to: string } }[] }[] };
    expect(second.content[1].marks?.[0]).toEqual({ type: "ref", attrs: { to: `node:${N[3]}` } });
  });

  it("gives each picture its grid's step", () => {
    expect(pictures(items).map((item) => item.step)).toEqual([`node:${N[17]}`, `node:${N[10]}`, `node:${N[18]}`, `node:${N[16]}`]);
  });

  it("takes the ALT text for a picture first with no words, and nothing with neither", () => {
    const pic = (at: number, alt: string) => ({ type: "postMedia", attrs: { mediaId: media[at].id, alt } });
    const bare = { type: "doc", content: [{ type: "postMediaGrid", attrs: { step: null }, content: [pic(0, "The calculator"), pic(1, "")] }] } as unknown as ThreadDoc;
    const [first, second] = pictures(viewerItemsOf(bare, byId));
    expect(first.captionFrom).toBe("alt");
    expect(first.caption.map(words)).toEqual(["The calculator"]);
    expect(second.captionFrom).toBeNull();
    expect(second.caption).toEqual([]);
    expect(first.step).toBeNull();
  });

  it("gives only the Map for a post with no pictures", () => {
    const text = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Words only." }] }] } as unknown as ThreadDoc;
    expect(viewerItemsOf(text, byId, { map: { head: HEAD } })).toEqual([{ kind: "map", head: HEAD }]);
  });

  it("gives no Map for a build with no steps", () => {
    expect(viewerItemsOf(doc, byId).some((item) => item.kind === "map")).toBe(false);
    expect(viewerItemsOf(doc, byId, { map: null })).toHaveLength(4);
  });

  it("keeps a video's kind", () => {
    const video = new Map(byId);
    video.set(media[1].id, { ...(byId.get(media[1].id) as GalleryMedia), kind: "video" });
    expect(viewerItemsOf(doc, video).map((item) => item.kind)).toEqual(["picture", "video", "picture", "picture"]);
  });

  it("opens on the third picture at index 2", () => {
    expect(viewerIndexOf(items, media[2].id)).toBe(2);
    expect(viewerIndexOf(items, "not-in-the-post")).toBe(-1);
  });

  it("reads the posts back as the same document", () => {
    const posts = [{ content: doc.content.slice(0, 3) }, { content: doc.content.slice(4, 7) }] as never;
    expect(viewerItemsOf(docOfPosts(posts), byId).map((item) => (item as ViewerPictureItem).media?.id)).toEqual([media[0].id, media[1].id]);
  });

  it("offers the Map only where the build page shows it", () => {
    expect(viewerMapOf({ counts: HEAD, mapAvailable: true })).toEqual({ head: HEAD });
    expect(viewerMapOf({ counts: HEAD, mapAvailable: false })).toBeNull();
    expect(viewerMapOf(null)).toBeNull();
  });
});
