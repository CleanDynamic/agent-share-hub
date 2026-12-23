// SV-11: the Builds table's read. The claims: ONE REQUEST with only the table's columns (no nodes, pictures or post),
// the maker and the open asks embedded; the gallery's membership rule; facets as an OR within and an AND across; Tools
// and stack also matching made_with; the lens and the open-requests filter; the sort; and the rows read as the table
// draws them.

import { beforeEach, describe, expect, it, vi } from "vitest";

interface Recorded {
  method: string;
  args: unknown[];
}

let calls: Recorded[] = [];
let response: { data: unknown[]; error: unknown; count: number | null } = { data: [], error: null, count: 0 };
/** Answers given first, one to a request, before `response`. */
let queue: (typeof response)[] = [];

function builder() {
  const self: Record<string, unknown> = {};
  for (const method of ["select", "in", "or", "overlaps", "contains", "order", "limit", "range", "eq", "gte", "lt", "lte", "ilike", "neq"]) {
    self[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return self;
    };
  }
  self.then = (resolve: (value: unknown) => unknown) => Promise.resolve(queue.length > 0 ? queue.shift() : response).then(resolve);
  return self;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      calls.push({ method: "from", args: [table] });
      return builder();
    },
  },
}));

import { countBuildsTable, datasetUseCounts, getCountSpread, getModelCounts, listBuildsTable, resetBuildsCountColumns, stackAllClause, stackClause } from "@/lib/build/gallery";
import { MODEL_VERSIONS, modelLabel } from "@/lib/models/registry";

const call = (method: string) => calls.filter((entry) => entry.method === method);
/** The `gte` filters on the build's own columns (the runs window on the embedded runs is its own claim). */
const gteOnBuild = () => call("gte").filter((entry) => !String(entry.args[0]).startsWith("build_reproductions."));

beforeEach(() => {
  resetBuildsCountColumns();
  queue = [];
  calls = [];
  response = { data: [], error: null, count: 0 };
});

describe("listBuildsTable", () => {
  it("is one request for the table's columns, with the maker and the open asks, and nothing a table never draws", async () => {
    await listBuildsTable();
    expect(call("from").map((entry) => entry.args[0])).toEqual(["builds"]);
    const select = call("select")[0].args[0] as string;
    expect(select).toContain("maker:profiles!builds_creator_id_fkey(username, display_name)");
    expect(select).toContain("still_open_topics:still_open_topic_count");
    expect(select).not.toContain("bounties");
    expect(select).toContain("classification");
    for (const heavy of ["build_nodes", "build_media", "post_doc"]) expect(select).not.toContain(heavy);
    expect(call("select")[0].args[1]).toEqual({ count: "exact" });
    expect(call("in")).toContainEqual({ method: "in", args: ["status", ["published", "gallery"]] });
  });

  it("orders by newest by default, then id", async () => {
    await listBuildsTable();
    expect(call("order").map((entry) => entry.args[0])).toEqual(["published_at", "id"]);
    await listBuildsTable({ sort: "rebuilt" });
    expect(call("order").map((entry) => entry.args[0]).slice(2)).toEqual(["rebuild_count", "published_at", "id"]);
  });

  /* ── BF-12 (B3) ── */

  it("sorts by the stored steps or sessions, empty last, with the same tie-breakers", async () => {
    await listBuildsTable({ sort: "steps" });
    expect(call("order").map((entry) => entry.args)).toEqual([
      ["step_count", { ascending: false, nullsFirst: false }],
      ["published_at", { ascending: false, nullsFirst: false }],
      ["id", { ascending: true }],
    ]);
    calls = [];
    await listBuildsTable({ sort: "sessions", ascending: true });
    expect(call("order").map((entry) => entry.args)[0]).toEqual(["session_count", { ascending: true, nullsFirst: false }]);
  });

  it("without the stored counts, a steps sort keeps only the tie-breakers", async () => {
    queue = [{ data: [], error: { code: "42703", message: 'column builds.step_count does not exist' }, count: null }];
    await listBuildsTable({ sort: "steps" });
    const orders = call("order").map((entry) => entry.args[0]);
    expect(orders.slice(-2)).toEqual(["published_at", "id"]);
    expect(orders.slice(3)).not.toContain("step_count");
  });

  it("puts facets of one kind in one OR, and each kind in an AND", async () => {
    await listBuildsTable({ facets: ["field:education", "field:law", "skill:no-coding"] });
    expect(call("overlaps")).toEqual([
      { method: "overlaps", args: ["facets", ["field:education", "field:law"]] },
      { method: "overlaps", args: ["facets", ["skill:no-coding"]] },
    ]);
  });

  it("matches a Tools and stack value on the facet or on made_with", async () => {
    await listBuildsTable({ facets: ["stack:ai-applications.claude-code"] });
    const clause = call("or").map((entry) => entry.args[0] as string).find((value) => value.startsWith("facets.ov"));
    expect(clause).toBe(stackClause(["stack:ai-applications.claude-code"]));
    expect(clause).toContain('made_with.ov.{"Claude Code"');
  });

  it('CL-08: "All selected" asks for every tool with one cs clause, or for made_with naming each; one tool is as it was', async () => {
    const two = ["stack:ai-applications.claude-code", "stack:data-storage.supabase"];
    const clauses = () => call("or").map((entry) => entry.args[0] as string).filter((value) => value.startsWith("facets."));
    await listBuildsTable({ facets: two, toolsAll: true });
    expect(clauses()).toEqual([stackAllClause(two)]);
    expect(clauses()[0]).toMatch(/^facets\.cs\.\{"stack:ai-applications\.claude-code","stack:data-storage\.supabase"\}/);
    expect(clauses()[0]).not.toContain("facets.ov");
    calls = [];
    await listBuildsTable({ facets: two });
    expect(clauses()).toEqual([stackClause(two)]);
    calls = [];
    await listBuildsTable({ facets: two.slice(0, 1), toolsAll: true });
    expect(clauses()).toEqual([stackClause(two.slice(0, 1))]);
  });

  it("CL-08: made_with stands in for All only when every key names a tool", () => {
    expect(stackAllClause(["stack:ai-applications.claude-code", "stack:ai-applications.cursor"])).toMatch(/,and\(made_with\.ov\.\{[^}]+\},made_with\.ov\.\{[^}]+\}\)$/);
    expect(stackAllClause(["stack:ai-applications.claude-code", "stack:languages.sql"])).not.toContain("made_with");
  });

  it("CL-08: a role and an action are lists of their own, each ANDed with the tool", async () => {
    await listBuildsTable({ facets: ["stack:data-storage.supabase", "tool-role:authentication", "action:sends-nothing", "action:nonsense"] });
    expect(call("or").some((entry) => String(entry.args[0]).startsWith("facets.ov"))).toBe(true);
    expect(call("overlaps").map((entry) => entry.args)).toEqual([["facets", ["tool-role:authentication"]], ["facets", ["action:sends-nothing"]]]);
  });

  it("UX-08 P4: the Still open lens and filter read has_open_ask (an open request or a still-open topic), not an inner join", async () => {
    await listBuildsTable({ lens: "unsolved" });
    expect(call("select")[0].args[0]).not.toContain("!inner(");
    expect(call("select")[0].args[0]).toContain("still_open_topics:still_open_topic_count");
    expect(call("eq")).toContainEqual({ method: "eq", args: ["has_open_ask", true] });
    calls = [];
    await listBuildsTable({ stillOpen: true });
    expect(call("eq")).toContainEqual({ method: "eq", args: ["has_open_ask", true] });
    calls = [];
    await listBuildsTable();
    expect(call("eq").map((entry) => entry.args[0])).not.toContain("has_open_ask");
  });

  it("pages with a range", async () => {
    await listBuildsTable({ offset: 50 });
    expect(call("range")[0].args).toEqual([50, 99]);
  });

  it("reads a row as the table draws it", async () => {
    response = {
      data: [
        {
          id: "b1", slug: "inbox", title: "Inbox triage", shape: "prompt", made_with: ["Claude Code"],
          published_at: "2026-09-01T00:00:00Z",
          rebuild_count: 1, classification: { declared: { field: [{ id: "education" }] } }, maker: { username: "kit", display_name: " Kit " },
          still_open_topics: 2,
        },
      ],
      error: null,
      count: 1,
    };
    const page = await listBuildsTable();
    expect(page.total).toBe(1);
    expect(page.builds[0]).toMatchObject({ title: "Inbox triage", madeWith: ["Claude Code"], maker: { handle: "kit", name: "Kit" }, open: { count: 2 } });
    expect(page.builds[0].classifiedAs?.declared.field).toEqual([{ id: "education" }]);
  });

  it("throws a named error when the read fails", async () => {
    response = { data: [], error: { message: "boom" }, count: null };
    await expect(listBuildsTable()).rejects.toThrow(/listBuildsTable/);
  });
});

describe("the stored counts (SV-23 P1)", () => {
  const rows = [{ id: "a", slug: "a", title: "A", shape: "app", made_with: [], rebuild_count: 0, step_count: 12, session_count: 2, maker: null }];

  it("reads them in the list's own select, and says they are live", async () => {
    response = { data: rows, error: null, count: 1 };
    const page = await listBuildsTable();
    expect(call("select")).toHaveLength(1);
    expect(call("select")[0].args[0]).toContain("step_count, session_count");
    expect(page.countsLive).toBe(true);
    expect(page.builds[0]).toMatchObject({ stepCount: 12, sessionCount: 2 });
  });

  /* BF-03 P3 (D3): session_count defaults to 0 and an older writer filled it, so it is trusted only beside a step_count. */
  it("a row whose step_count is null has no session count, whatever session_count holds", async () => {
    response = { data: [{ ...rows[0], step_count: null, session_count: 1 }], error: null, count: 1 };
    const page = await listBuildsTable();
    expect(page.builds[0]).toMatchObject({ stepCount: null, sessionCount: null });
  });

  it("a row with both counts written keeps both", async () => {
    response = { data: [{ ...rows[0], step_count: 4, session_count: 3 }], error: null, count: 1 };
    const page = await listBuildsTable();
    expect(page.builds[0]).toMatchObject({ stepCount: 4, sessionCount: 3 });
  });

  it("filters a range on the stored column, from and to", async () => {
    await listBuildsTable({ ranges: { steps: { min: 5, max: 30 }, sessions: { min: 2 } } });
    expect(gteOnBuild()).toEqual([
      { method: "gte", args: ["step_count", 5] },
      { method: "gte", args: ["session_count", 2] },
    ]);
    expect(call("lte")).toEqual([{ method: "lte", args: ["step_count", 30] }]);
  });

  it("reads again without the counts when the columns are missing, and does not ask for them again", async () => {
    queue = [
      { data: [], error: { code: "42703", message: "column builds.step_count does not exist" }, count: null },
      { data: rows.map(({ step_count: _a, session_count: _b, ...rest }) => rest), error: null, count: 1 },
    ];
    const page = await listBuildsTable();
    const asked = call("select").map((entry) => entry.args[0] as string);
    expect(asked).toHaveLength(2);
    expect(asked[0]).toContain("step_count");
    expect(asked[1]).not.toContain("step_count");
    expect(page.countsLive).toBe(false);
    expect(page.builds[0].stepCount).toBeNull();

    calls = [];
    await listBuildsTable({ ranges: { steps: { min: 5 } } });
    expect(call("select")).toHaveLength(1);
    expect(call("select")[0].args[0]).not.toContain("step_count");
    expect(gteOnBuild()).toEqual([]);
  });
});

describe("the ranges (SV-23 P2)", () => {
  it("filters Rebuilds and Likes as ranges on their columns", async () => {
    await listBuildsTable({ ranges: { rebuilds: { min: 1, max: 4 }, likes: { max: 10 } } });
    expect(gteOnBuild()).toEqual([{ method: "gte", args: ["rebuild_count", 1] }]);
    expect(call("lte")).toEqual([
      { method: "lte", args: ["rebuild_count", 4] },
      { method: "lte", args: ["like_count", 10] },
    ]);
  });

  it("reads Model as the models the steps used: models_used holds any spelling of the model, with or without the stored counts (CS-13)", async () => {
    await listBuildsTable({ worksOn: "opus-5-5" });
    const [call0] = call("overlaps").filter((entry) => entry.args[0] === "models_used");
    expect(call0).toBeDefined();
    const spellings = call0.args[1] as string[];
    expect(spellings).toContain("Opus 5.5");
    expect(call("overlaps").filter((entry) => entry.args[0] === "worked_models")).toEqual([]);
    calls = [];
    await listBuildsTable({ worksOn: "no-such-model" });
    expect(call("overlaps").filter((entry) => entry.args[0] === "models_used")).toEqual([]);
  });

});

describe("getCountSpread", () => {
  it("is null when the function is not there yet", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    const { supabase } = await import("@/integrations/supabase/client");
    (supabase as unknown as { rpc: unknown }).rpc = rpc;
    expect(await getCountSpread()).toBeNull();
  });

  it("maps each kind's values to the builds at them", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { kind: "steps", value: 4, builds: 3 },
        { kind: "steps", value: 60, builds: 1 },
        { kind: "sessions", value: 1, builds: 5 },
        { kind: "steps", value: "x", builds: 2 },
      ],
      error: null,
    });
    const { supabase } = await import("@/integrations/supabase/client");
    (supabase as unknown as { rpc: unknown }).rpc = rpc;
    const spread = await getCountSpread();
    expect(rpc).toHaveBeenCalledWith("builds_count_spread");
    expect(spread?.steps?.get(4)).toBe(3);
    expect(spread?.steps?.get(60)).toBe(1);
    expect(spread?.sessions?.get(1)).toBe(5);
    expect(spread?.steps?.size).toBe(2);
  });
});

describe("getModelCounts (CS-13)", () => {
  it("is null when the read fails", async () => {
    response = { data: null, error: { code: "XX000" }, count: null };
    expect(await getModelCounts()).toBeNull();
  });

  it("counts each model the registry knows once per build, most builds first, and leaves out a name it does not", async () => {
    response = {
      data: [
        { models_used: ["Sonnet 5.5", "Opus 5.5"] },
        { models_used: ["Sonnet 5.5", "sonnet-5-5"] },
        { models_used: ["some model nobody named"] },
        { models_used: null },
      ],
      error: null,
      count: null,
    };
    const counts = await getModelCounts();
    expect(counts?.map((entry) => [entry.model.id, entry.builds])).toEqual([
      ["sonnet-5-5", 2],
      ["opus-5-5", 1],
    ]);
  });
});

/* ── BF-10 P2 ── */

describe("the four new columns' data", () => {
  const row = { id: "a", slug: "a", title: "A", shape: "app", made_with: [], rebuild_count: 0, maker: null };

  it("a row carries its likes, its patterns and the models its steps used", async () => {
    const key = MODEL_VERSIONS[0].name;
    response = { data: [{ ...row, step_count: 3, session_count: 1, like_count: 4, patterns: ["router"], models_used: [key] }], error: null, count: 1 };
    const page = await listBuildsTable();
    const select = call("select")[0].args[0] as string;
    expect(select).toContain("like_count, patterns");
    expect(select).toContain("models_used");
    expect(select).toContain("step_count, session_count");
    expect(call("select")).toHaveLength(1);
    expect(page.builds[0]).toMatchObject({ likeCount: 4, patterns: ["router"], modelsUsed: [key] });
    expect(modelLabel(key)).toBe(MODEL_VERSIONS[0].name);
  });

  it("a row read without the stored counts still has its models, and no counts", async () => {
    queue = [
      { data: [], error: { code: "42703", message: "column builds.step_count does not exist" }, count: null },
      { data: [{ ...row, like_count: 2, patterns: null }], error: null, count: 1 },
    ];
    const page = await listBuildsTable();
    expect(call("select")[1].args[0]).not.toContain("step_count");
    expect(page.countsLive).toBe(false);
        expect(page.builds[0]).toMatchObject({ likeCount: 2, patterns: [] });
  });
});

describe("CN-07: builds holding a dataset", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const clause = [`id.eq.${A},source_ref->>node_id.eq.${A}`, { referencedTable: "dataset_nodes" }];

  it("joins the builds that hold it or a copy, on the list and on its count", async () => {
    await listBuildsTable({ dataset: A });
    expect(call("select")[0].args[0]).toContain("dataset_nodes:build_nodes!build_nodes_build_id_fkey!inner(id)");
    expect(call("or").map((entry) => entry.args)).toContainEqual(clause);
    calls = [];
    await countBuildsTable({ dataset: A });
    expect(call("select")[0].args[0]).toContain("dataset_nodes:build_nodes!build_nodes_build_id_fkey!inner(id)");
    expect(call("or").map((entry) => entry.args)).toContainEqual(clause);
  });

  it("joins nothing without one, and never puts a value that is not an id in the request", async () => {
    await listBuildsTable();
    expect(call("select")[0].args[0]).not.toContain("dataset_nodes");
    calls = [];
    await listBuildsTable({ dataset: "x),status.eq.draft" });
    expect(call("or").some((entry) => String(entry.args[0]).includes("status.eq.draft"))).toBe(false);
  });

  it("counts the other builds: the one the tile is on is left out, and a dataset in none is absent", async () => {
    response = { data: [], error: null, count: 2 };
    expect([...(await datasetUseCounts("here", [{ id: "t1", dataset: A }, { id: "t2", dataset: A }]))]).toEqual([["t1", 2], ["t2", 2]]);
    expect(call("neq").map((entry) => entry.args)).toEqual([["id", "here"]]);
    response = { data: [], error: null, count: 0 };
    expect((await datasetUseCounts("here", [{ id: "t1", dataset: A }])).size).toBe(0);
  });
});

describe("RT-11: the search reads custom names", () => {
  const searched = () => call("or").map((entry) => String(entry.args[0])).filter((clause) => clause.startsWith("title.ilike"));

  it("asks for the name as it is compared, on the list and on its count", async () => {
    await listBuildsTable({ query: "Night-Ledger v1.5 (beta)" });
    await countBuildsTable({ query: "Night-Ledger v1.5 (beta)" });
    expect(searched()).toHaveLength(2);
    for (const clause of searched()) expect(clause).toMatch(/,custom_names\.ilike\.%nightledgerv15beta%$/);
  });

  it("matches one character as a whole name", async () => {
    await listBuildsTable({ query: "Q." });
    expect(searched()[0]).toContain("custom_names.ilike.%|q|%");
  });

  it("without the migration, searches as it did, keeps the stored counts, and doesn't ask for the names again", async () => {
    queue = [{ data: [], error: { code: "42703", message: "column builds.custom_names does not exist" }, count: null }];
    expect((await listBuildsTable({ query: "night ledger" })).countsLive).toBe(true);
    await countBuildsTable({ query: "night ledger" });
    expect(searched().map((clause) => clause.includes("custom_names"))).toEqual([true, false, false]);
  });
});
