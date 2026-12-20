// CN-02 H2, H22: the byline's links, from the relations, with nothing drawn at zero.

import { describe, expect, it } from "vitest";

import { CONNECTED_RELATIONS, CONNECTED_SLUG } from "@/lib/relations/relations.fixture";
import { relationsOf } from "@/lib/relations/relations";

import { bylineLinksOf } from "./bylineLinks";

const relations = relationsOf(CONNECTED_RELATIONS, `/b2/${CONNECTED_SLUG}`, { inside: true });
const credit = { title: "Corner café", handle: "kofi" };

describe("bylineLinksOf", () => {
  it("reads Rebuilt from, the rebuilds and the posts from the relations, in that order", () => {
    const links = bylineLinksOf({ slug: CONNECTED_SLUG, relations, credit });
    expect(links.map((link) => link.label)).toEqual(["Rebuilt from Corner café", "1 rebuild", "2 posts"]);
    expect(links.map((link) => link.to)).toEqual(["/b2/corner-cafe", `/b2/${CONNECTED_SLUG}/lineage`, "/openbuilds/topics/t1"]);
    expect(links[0].title).toBe("Rebuilt from Corner café by @kofi");
  });

  it("counts a post once, however many of its replies or of the build's pieces it touches", () => {
    const posts = bylineLinksOf({ slug: CONNECTED_SLUG, relations, credit: null }).find((link) => link.key === "posts");
    expect(posts?.label).toBe("2 posts");
  });

  it("leaves out each link with nothing to show, and draws nothing for a build with no links (F5)", () => {
    expect(bylineLinksOf({ slug: "x", relations: [], credit: null })).toEqual([]);
    expect(bylineLinksOf({ slug: "x", relations: [], credit, sourceSlug: null })).toEqual([]);
  });

  it("before CN-00's view is applied, falls back to what the page reads, so the credit is never lost", () => {
    const links = bylineLinksOf({ slug: "x", relations: [], credit, sourceSlug: "corner-cafe", rebuildCount: 3, posts: [{ to: "/openbuilds/topics/a" }, { to: "/openbuilds/topics/b" }] });
    expect(links.map((link) => link.label)).toEqual(["Rebuilt from Corner café", "3 rebuilds", "2 posts"]);
  });

  it("H22: says which step the source changed, or how many", () => {
    const one = bylineLinksOf({ slug: "x", relations: [], credit, sourceSlug: "corner-cafe", sourceChanged: { steps: ["4"], to: "/compose/r?source=n4", source: "Corner café" } });
    expect(one.map((link) => link.label)).toEqual(["Rebuilt from Corner café", "Source changed Step 4"]);
    expect(one[1].to).toBe("/compose/r?source=n4");
    const three = bylineLinksOf({ slug: "x", relations: [], credit, sourceChanged: { steps: ["2", "4", "6"], to: "/compose/r", source: "Corner café" } });
    expect(three.map((link) => link.label)).toEqual(["Source changed 3 steps"]);
  });
});
