// The gallery's counts: the lens row and the stats row.
//
// A stand-in for the PostgREST builder records every call, so the claims are
// about which filters each count sends. The lens filters themselves are
// listGallery's (gallery.test.ts holds those); what is asserted here is that
// each count applies the SAME ones.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface Recorded {
  method: string;
  args: unknown[];
  builder: number;
}

let calls: Recorded[] = [];
let builders = 0;
let answer: (own: Recorded[]) => { count: number | null; error: unknown } = () => ({
  count: 0,
  error: null,
});

function builder() {
  const id = (builders += 1);
  const self: Record<string, unknown> = {};
  for (const method of ["select", "in", "or", "eq", "gte", "lt", "lte", "contains", "order", "limit", "range", "overlaps"]) {
    self[method] = (...args: unknown[]) => {
      calls.push({ method, args, builder: id });
      return self;
    };
  }
  self.then = (resolve: (value: unknown) => unknown) =>
    Promise.resolve({
      data: null,
      ...answer(calls.filter((call) => call.builder === id)),
    }).then(resolve);
  return self;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      calls.push({ method: "from", args: [table], builder: builders + 1 });
      return builder();
    },
    rpc: vi.fn(),
  },
}));

import {
  GALLERY_LENSES,
  GALLERY_THRESHOLD,
  GALLERY_SHAPES,
  countBuildsTable,
  countGalleryLenses,
  listBuildsTable,
  resetBuildsCountColumns,
  resetReviewColumn,
  getGalleryShapeFacets,
  getGalleryStats,
  listGallery,
  type GalleryLens,
} from "@/lib/build/gallery";

const NOW = "2026-10-01T12:00:00Z";

const callsOf = (builderId: number) => calls.filter((call) => call.builder === builderId);
const named = (own: Recorded[], method: string) => own.filter((call) => call.method === method).map((call) => call.args);

/** Every filter a request sent, with the select string and head option, for comparing requests. */
function filtersOf(own: Recorded[]) {
  return {
    select: named(own, "select")[0],
    status: named(own, "in"),
    or: named(own, "or"),
    eq: named(own, "eq"),
    gte: named(own, "gte"),
  };
}

beforeEach(() => {
  calls = [];
  builders = 0;
  answer = () => ({ count: 0, error: null });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(NOW));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("countGalleryLenses", () => {
  it("sends one estimated head count per lens, together, and returns each under its lens", async () => {
    const counts: Record<string, number> = { all: 40, rebuilt: 5, unsolved: 7 };
    answer = (own) => {
      const gte = named(own, "gte");
      const lens = named(own, "eq").some((args) => args[0] === "has_open_ask")
        ? "unsolved"
        : gte.some((args) => args[0] === "rebuild_count")
          ? "rebuilt"
          : "all";
      return { count: counts[lens], error: null };
    };

    const result = await countGalleryLenses();

    expect(result).toEqual(counts);
    expect(Object.keys(result)).toEqual([...GALLERY_LENSES]);
    expect(calls.filter((call) => call.method === "from").map((call) => call.args[0])).toEqual([
      "builds",
      "builds",
      "builds",
    ]);
    for (let id = 1; id <= 3; id += 1) {
      expect(named(callsOf(id), "select")[0][1]).toEqual({ count: "estimated", head: true });
      expect(named(callsOf(id), "select")[0][0]).not.toBe("*");
    }
  });

  it("applies each lens the same filter listGallery applies", async () => {
    for (const lens of GALLERY_LENSES) {
      calls = [];
      builders = 0;
      await countGalleryLenses();
      const counted = filtersOf(callsOf(GALLERY_LENSES.indexOf(lens) + 1));

      calls = [];
      builders = 0;
      await listGallery({ lens });
      const listed = filtersOf(callsOf(1));

      // Membership and lens clauses are the same; only the select string and the
      // embed filters (which a page needs and a count does not) differ.
      expect(counted.status).toEqual([["status", ["published", "gallery"]]]);
      expect(counted.or).toEqual(listed.or);
      expect(counted.gte).toEqual(listed.gte);
      // UX-08 P4: the Still open lens counts builds with an open request or a still-open topic (`has_open_ask`), not an inner join.
      expect(counted.eq.find((args) => args[0] === "has_open_ask")).toEqual(lens === "unsolved" ? ["has_open_ask", true] : undefined);
    }
  });

  it("uses the gallery's thresholds in the membership clause", async () => {
    await countGalleryLenses();
    const clause = String(named(callsOf(1), "or")[0][0]);
    expect(clause).toContain("status.eq.gallery");
    for (const [shape, bar] of Object.entries(GALLERY_THRESHOLD)) {
      expect(clause).toContain(`and(shape.eq.${shape},completeness.gte.${bar})`);
    }
  });

  it("UX-08 P4: joins no bounties under any lens while has_open_ask is there", async () => {
    await countGalleryLenses();
    GALLERY_LENSES.forEach((lens: GalleryLens, index) => {
      const select = String(named(callsOf(index + 1), "select")[0][0]);
      expect(select).toBe("id");
    });
  });

  it("returns 0 for a lens whose count comes back empty", async () => {
    answer = () => ({ count: null, error: null });
    await expect(countGalleryLenses()).resolves.toEqual({ all: 0, rebuilt: 0, unsolved: 0 });
  });

  it("throws an error naming the operation when a request fails", async () => {
    answer = () => ({ count: null, error: { message: "boom" } });
    await expect(countGalleryLenses()).rejects.toThrow("countGalleryLenses failed: boom");
  });
});

describe("getGalleryStats", () => {
  it("reports the gallery's size and nothing else", async () => {
    answer = () => ({ count: 200, error: null });
    await expect(getGalleryStats()).resolves.toEqual({ inGallery: 200 });
  });

  it("treats an empty count as 0", async () => {
    answer = () => ({ count: null, error: null });
    await expect(getGalleryStats()).resolves.toEqual({ inGallery: 0 });
  });

  it("throws an error naming the operation when a count fails", async () => {
    answer = () => ({ count: null, error: { message: "boom" } });
    await expect(getGalleryStats()).rejects.toThrow(/getGalleryStats.* failed: boom/);
  });
});


/* ── BF-08 P2 (A2) ── */

describe("countBuildsTable", () => {
  const OPTIONS = { lens: "rebuilt" as const, facets: ["field:law", "stack:claude-code"], shapes: ["agent"], pattern: "router" as never, stillOpen: true, ranges: { steps: { min: 5, max: 30 } }, worksOn: "opus-5-5" };
  /** The filters a request sent: everything but the table, the columns, the order, the page and the runs embed's window. */
  const predicates = (own: Recorded[]) =>
    own.filter((call) => !["from", "select", "order", "limit", "range"].includes(call.method) && call.args[0] !== "build_reproductions.confirmed_at").map((call) => [call.method, ...call.args]);

  beforeEach(() => {
    resetBuildsCountColumns();
    resetReviewColumn();
  });

  it("countBuildsTable applies the same filters as the list and asks for an exact head count", async () => {
    await listBuildsTable(OPTIONS);
    const list = predicates(callsOf(1));
    calls = [];
    builders = 0;
    answer = () => ({ count: 7, error: null });
    await expect(countBuildsTable(OPTIONS)).resolves.toBe(7);
    const own = callsOf(1);
    expect(named(own, "select")[0]).toEqual(["id", { count: "exact", head: true }]);
    expect(predicates(own)).toEqual(list);
    expect(list.length).toBeGreaterThan(8);
    expect(named(own, "range")).toEqual([]);
  });

  it("countBuildsTable asks again without the stored counts when they are missing", async () => {
    answer = (own) => (named(own, "gte").some((args) => args[0] === "step_count") ? { count: null, error: { code: "42703", message: "column builds.step_count does not exist" } } : { count: 3, error: null });
    await expect(countBuildsTable({ ranges: { steps: { min: 2 } } })).resolves.toBe(3);
    expect(calls.filter((call) => call.method === "from")).toHaveLength(2);
    expect(named(callsOf(2), "gte").some((args) => args[0] === "step_count")).toBe(false);
  });
});

/* ── BF-08 P3 (C1) ── */

describe("countGalleryLenses and the filters", () => {
  beforeEach(() => {
    resetBuildsCountColumns();
    resetReviewColumn();
  });

  it("countGalleryLenses with no filter asks three estimated counts, as before", async () => {
    await countGalleryLenses({ facets: [], shapes: [], stillOpen: false });
    const selects = calls.filter((call) => call.method === "select").map((call) => call.args);
    expect(selects).toHaveLength(3);
    for (const args of selects) expect(args[1]).toEqual({ count: "estimated", head: true });
  });

  it("countGalleryLenses with a filter asks three exact counts, each with the list's filters and its own lens", async () => {
    answer = (own) => ({ count: named(own, "eq").some((args) => args[0] === "has_open_ask") ? 1 : 5, error: null });
    const result = await countGalleryLenses({ facets: ["field:law"], shapes: ["agent"] });
    expect(result).toEqual({ all: 5, rebuilt: 5, unsolved: 1 });
    for (let id = 1; id <= 3; id += 1) {
      const own = callsOf(id);
      expect(named(own, "select")[0][1]).toEqual({ count: "exact", head: true });
      expect(named(own, "overlaps")).toContainEqual(["facets", ["field:law"]]);
      expect(named(own, "in")).toContainEqual(["shape", ["agent"]]);
    }
    expect(named(callsOf(2), "gte").map((args) => args[0])).toContain("rebuild_count");
  });

  it("the Still open lens with the Still open filter on applies the ask filter once", async () => {
    await countGalleryLenses({ stillOpen: true });
    const asks = (id: number) => named(callsOf(id), "eq").filter((args) => args[0] === "has_open_ask").length;
    expect([asks(1), asks(2), asks(3)]).toEqual([1, 1, 1]);
  });
});
