// What the analytics page says about each build (RC-P23; CS-14): the one reason a
// build needs its maker (topics still open), the table's order and the reason's
// words. Pure functions.

import { describe, expect, it } from "vitest";
import type { BuildStatRow } from "./buildStats";
import { needsYou, needsYouReasons, orderForTable, reasonText } from "./needsYou";

const NOW = Date.parse("2026-09-29T12:00:00.000Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();

function row(over: Partial<BuildStatRow>): BuildStatRow {
  return {
    id: "b",
    slug: "b",
    title: "B",
    published_at: ago(40),
    rebuild_count: 0,
    like_count: 0,
    comment_count: 0,
    save_count: 0,
    still_open: 0,
    ...over,
  };
}

describe("needsYouReasons", () => {
  it("finds nothing on a healthy build", () => {
    expect(needsYouReasons(row({}))).toEqual([]);
  });

  it("names topics still open on the build", () => {
    expect(needsYouReasons(row({ still_open: 2 }))).toEqual([{ kind: "open", count: 2 }]);
  });
});

describe("needsYou", () => {
  it("lists only the builds with something open, one line per build, newest first", () => {
    const builds = [
      row({ id: "old", title: "Old", still_open: 1, published_at: ago(100) }),
      row({ id: "fine", title: "Fine" }),
      row({ id: "new", title: "New", still_open: 3, published_at: ago(5) }),
    ];
    const lines = needsYou(builds);
    expect(lines.map((line) => line.build.id)).toEqual(["new", "old"]);
    expect(lines[0].reasons.map((reason) => reason.kind)).toEqual(["open"]);
  });

  it("is empty when nothing needs the maker", () => {
    expect(needsYou([row({}), row({ id: "c" })])).toEqual([]);
  });
});

describe("reasonText", () => {
  it("says the reason in the page's words", () => {
    expect(reasonText({ kind: "open", count: 3 })).toBe("3 topics still open");
    expect(reasonText({ kind: "open", count: 1 })).toBe("1 topic still open");
  });
});

describe("orderForTable", () => {
  it("orders newest published first, then by title, and puts an unpublished build last", () => {
    const builds = [
      row({ id: "a", title: "A", published_at: ago(10) }),
      row({ id: "b", title: "B", published_at: ago(2) }),
      row({ id: "c", title: "C", published_at: ago(10) }),
      row({ id: "d", title: "D", published_at: null }),
    ];
    expect(orderForTable(builds).map((build) => build.id)).toEqual(["b", "a", "c", "d"]);
  });
});
