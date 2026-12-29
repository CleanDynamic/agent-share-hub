// RE-15 Part 3: a finished making comes through as a credited draft with what they did and nothing else. startRebuild, forkBuild and
// changeSet are the real ones; only the rows are held here.
import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const held = vi.hoisted(() => ({ tree: [] as unknown[], source: {} as Record<string, unknown>, rows: [] as Record<string, unknown>[], draft: {} as Record<string, unknown> }));

vi.mock("@/lib/build/nodes", async (original) => ({ ...(await original<typeof import("@/lib/build/nodes")>()), getNodeTree: async () => held.tree }));
vi.mock("@/lib/build/events", async (original) => ({ ...(await original<typeof import("@/lib/build/events")>()), getEvents: async () => [] }));
vi.mock("@/lib/build/nodeTypes", async (original) => ({ ...(await original<typeof import("@/lib/build/nodeTypes")>()), getNodeTypes: async () => [] }));
vi.mock("@/lib/build/builds", async (original) => ({
  ...(await original<typeof import("@/lib/build/builds")>()),
  getBuildHeader: async () => held.source,
  updateBuild: async (_id: string, patch: Row) => Object.assign(held.draft, patch),
  deleteBuild: async () => undefined,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: "priya" } } }, error: null }) },
    from: (table: string) => ({
      insert: (rows: Row | Row[]) => {
        if (table === "build_nodes") held.rows = rows as Row[];
        else if (table === "builds") held.draft = { id: "draft", making: null, ...(rows as Row) };
        return { error: null, select: () => ({ single: async () => ({ data: held.draft, error: null }) }), then: (ok: (value: unknown) => unknown) => Promise.resolve({ error: null }).then(ok) };
      },
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { username: "amara" }, error: null }) }) }),
    }),
  },
}));

import { changeSet, startRebuild, type BuildRecord, type NodeTree } from "@/lib/build";
import type { MakingCopy, MakingState, MakingStep } from "./makings";
import { withoutValues } from "../../../supabase/functions/_shared/making/text.ts";
import { hasChanges, resultsText, theirValues, versionOf } from "./version";

const STARTED = "2026-12-01T00:00:00Z";
const piece = (id: string, type: string, title: string | null, payload: Row, over: Row = {}): NodeTree =>
  ({ id, build_id: "src", parent_id: null, position: 0, type, title, note: null, payload, source_ref: null, event_id: null, is_gap: false, contributor_id: null, created_at: "2026-11-01T00:00:00Z", children: [], ...over }) as unknown as NodeTree;

/* Two untitled prompts of one kind either side of the step left out: paired by place alone they would be one off. */
const SOURCE = (): NodeTree[] => [
  piece("p1", "prompt", null, { text: "Read the invoice for {firm}." }),
  piece("p2", "prompt", null, { text: "Make it formal." }),
  piece("p3", "prompt", null, { text: "Lay it out in A4 for {firm}." }),
  piece("c1", "eval_run", "The totals match", { tested: "Add the lines up", passing: "They match", evidence: { kind: "test_output", text: "14 of 14" } }),
  piece("p4", "prompt", null, { text: "Save it to {folder}." }),
].map((node, position) => ({ ...node, position }));

const step = (at: number, node: NodeTree, over: Partial<MakingStep> = {}): MakingStep => ({
  at, number: at, step_id: node.id, type: node.type, title: node.title, session: null, reached: true, can_read: true, done: true, changes: [], outcome: null, got: null, said_by: null, went_on: false, ...over,
});
const making = (over: Partial<MakingState> = {}, steps: Record<number, Partial<MakingStep>> = {}): MakingState => ({
  id: "m1", build_id: "src", title: "Invoice tool", builder: "amara", what: "build", what_key: null, what_name: null, place: "harness", tool: null, wants: null, variables: {}, state: "finished", on_step: 5, step_count: 5,
  created_at: STARTED, worked_at: STARTED, done: 5, changed: 0, served: true, slug: "invoice-tool", build_changed: false, frame: {}, next: null, steps: SOURCE().map((node, i) => step(i + 1, node, steps[i + 1])), ...over,
});
const copies = (state: MakingState): MakingCopy[] => SOURCE().map((node, i) => ({ ...state.steps[i], step: { id: node.id, type: node.type, ...(node.title ? { title: node.title } : null), payload: node.payload as Row, pieces: [] } }));

const record = (build: Row, tree: NodeTree[]): BuildRecord => ({ build: { outcome: null, title: "Invoice tool", cover_media_id: null, making: null, ...build }, tree, tray: [], events: [], nodeTypes: [] }) as unknown as BuildRecord;

/** Presses the button: the draft as it is read back, and what the site marks on it. */
async function posted(state: MakingState, shown: string[] = [], now: NodeTree[] = SOURCE()) {
  held.tree = now;
  held.source = { id: "src", creator_id: "amara-id", title: "Invoice tool", outcome: null, making: null, shape: "tool" };
  const draft = await startRebuild({ sourceBuildId: "src", adapt: (nodes) => versionOf(nodes, { making: state, copies: copies(state), shown: new Set(shown) }) });
  const tree = held.rows.filter((row) => row.type !== "decision").map((row) => ({ ...row, children: [] })) as unknown as NodeTree[];
  return { draft: draft as unknown as Row, tree, texts: tree.map((node) => (node.payload as Row).text ?? null), changes: changeSet(record(held.source, now), record(held.draft, tree)) };
}

beforeEach(() => {
  held.rows = [];
  held.draft = {};
});

const THREE = {
  1: { changes: [{ what: "Dates as DD/MM/YYYY", why: "Ours are British", text: "Read the invoice for {firm}. Dates are DD/MM/YYYY." }] },
  2: { changes: [{ what: "Ours is friendly already", kind: "left_out" as const }] },
  3: { changes: [{ what: "Read the total aloud", kind: "added" as const, text: "Say the total before you save." }] },
  4: { outcome: "as_expected" as const, got: "12 of 12", said_by: "you" as const },
};

describe("their version of it", () => {
  it("three changes come through as three marked changes, and nothing else does", async () => {
    const { tree, texts, changes } = await posted(making({}, THREE));
    expect(texts).toEqual(["Read the invoice for {firm}. Dates are DD/MM/YYYY.", "Lay it out in A4 for {firm}.", "Say the total before you save.", null, "Save it to {folder}."]);
    expect(changes.changed.map((one) => [one.source_node_id, one.fields.map((field) => field.key)])).toEqual([["p1", ["note", "text"]]]);
    expect(changes.added).toHaveLength(1);
    expect(changes.removed.map((one) => one.node_id)).toEqual(["p2"]);
    expect(tree[0].note).toBe("Changed: Dates as DD/MM/YYYY. Ours are British.");
    expect(tree.map((node) => node.position)).toEqual([0, 1, 2, 3, 4]);
  });

  it("a Check says what they saw, not what the builder did, and that isn't a change", async () => {
    const { tree, changes } = await posted(making({}, { 4: THREE[4] }));
    expect(tree[3].payload).toMatchObject({ evidence: { kind: "test_output", text: "As expected: 12 of 12", from_making: true } });
    expect(tree[3].payload).not.toHaveProperty("from_original");
    expect([changes.changed, changes.added, changes.removed]).toEqual([[], [], []]);
  });

  it("credits the build as it is called now, frozen on the draft", async () => {
    const state = making({ title: "Its old name" }, THREE);
    held.source.title = "Renamed a minute ago";
    const { draft } = await posted(state);
    expect(draft).toMatchObject({ source_title_at_fork: "Invoice tool", source_handle_at_fork: "amara", parent_build_id: "src", status: "draft" });
  });

  it("a firm's name made a variable is in no piece of it", async () => {
    const state = making({ variables: { firm: "Harwood & Co", folder: "~/work/harwood" } }, {
      1: { changes: [{ what: "Say Harwood & Co at the top", why: "harwood & co want it", text: "Read the invoice for Harwood  & Co." }] },
      4: { outcome: "not_as_expected", got: "HARWOOD & CO missing on two, see ~/work/harwood/two.pdf", said_by: "you", went_on: true },
    });
    const { tree, texts } = await posted(state);
    expect(JSON.stringify(tree)).not.toMatch(/harwood/i);
    expect(texts[0]).toBe("Read the invoice for {firm}.");
    const shown = await posted(state, ["firm"]);
    expect(shown.texts[2]).toBe("Lay it out in A4 for Harwood & Co.");
    expect(JSON.stringify(shown.tree)).not.toContain("~/work");
  });

  it("starts from the copy they followed: an edit, an addition and a deletion since aren't in it", async () => {
    const now = [
      piece("p1", "prompt", null, { text: "Read the invoice. EDITED." }, { position: 0 }),
      piece("new", "prompt", null, { text: "Something added since." }, { position: 1, created_at: "2026-12-20T00:00:00Z" }),
      ...SOURCE().slice(2),
    ];
    const { texts, tree, changes } = await posted(making({ build_changed: true }), [], now);
    expect(texts).toEqual(["Read the invoice for {firm}.", "Make it formal.", "Lay it out in A4 for {firm}.", null, "Save it to {folder}."]);
    expect(tree[0].payload).toMatchObject({ source_was: { payload: { text: "Read the invoice for {firm}." } } });
    // Against the build as it is now, those three are differences, and nothing else is.
    expect(changes.changed.map((one) => one.source_node_id)).toEqual(["p1"]);
    expect(changes.added.map((one) => one.node_id)).toEqual([tree[1].id]);
    expect(changes.removed.map((one) => one.node_id)).toEqual(["new"]);
  });

  it("a step left out takes what it made and what only it was sent", () => {
    const nodes = [piece("p1", "prompt", null, { text: "a", uses: [{ kind: "file", node_id: "f1" }] }), piece("f1", "document", "brief", { attached: true }), piece("k1", "code", "out.ts", { made_by: "p1" }), piece("i1", "agent_config", "Reader", {}, { parent_id: "p1" }), piece("p2", "prompt", null, { text: "b" })];
    const state = { ...making(), steps: [step(1, nodes[0], { changes: [{ what: "No", kind: "left_out" }, { what: "Mine", kind: "added" }] }), step(2, nodes[4])] };
    const out = versionOf(nodes, { making: state, copies: [], shown: new Set(), newId: () => "n1" });
    expect(out.map((node) => [node.id, node.was?.type ?? null])).toEqual([["n1", null], ["p2", "prompt"]]);
    expect((out[0].payload as Row).text).toBe("Mine");
  });
});

describe("whether there is a version to post", () => {
  it("nothing recorded is no change; a value they show is one, and a Check's outcome isn't", () => {
    const state = making({ variables: { firm: "Harwood" } }, { 4: THREE[4] });
    expect(hasChanges({ making: state, copies: copies(state), shown: new Set() })).toBe(false);
    expect(hasChanges({ making: state, copies: copies(state), shown: new Set(["firm"]) })).toBe(true);
    expect(hasChanges({ making: making({}, THREE), copies: [], shown: new Set() })).toBe(true);
  });

  it("the comment offered in its place says what each Check showed, without their values", () => {
    expect(resultsText(making({ variables: { firm: "Harwood" } }, { 4: { outcome: "as_expected", got: "Harwood's 12 match", said_by: "you" } }))).toBe("The totals match: As expected: {firm}'s 12 match");
    expect(resultsText(making())).toBe("");
  });

  it("a value is taken out whole and only where it stands alone; a key is never listed", () => {
    expect(withoutValues("Ada paid Adamson for ada.", [{ name: "who", value: "Ada" }])).toBe("{who} paid Adamson for {who}.");
    expect(withoutValues("$5.00 and 5x00", [{ name: "fee", value: "5.00" }])).toBe("${fee} and 5x00");
    expect(withoutValues("On it", [{ name: "a", value: "On" }])).toBe("On it");
    expect(theirValues({ variables: { firm: " Harwood ", "api key": "x", blank: " " } })).toEqual([{ name: "firm", value: "Harwood" }]);
  });
});
