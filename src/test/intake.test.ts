// Acceptance cover for transcript intake (NS-P14).
//
// The Supabase client is replaced with a stub that records what was written, so
// these assertions are about what src/lib/build/intake.ts actually does: the
// order it writes in, what it puts on each row, what it leaves alone, and what
// a second submission of the same proposal does — which is the one behaviour
// that cannot be checked by looking at a single run.

import { beforeEach, describe, expect, it, vi } from "vitest";

interface Row {
  id: string;
  [key: string]: unknown;
}

const state = vi.hoisted(() => ({
  events: [] as Row[],
  nodes: [] as Row[],
  builds: [] as Row[],
  eventInserts: [] as Record<string, unknown>[][],
  nodeInserts: [] as Record<string, unknown>[][],
  buildUpdates: [] as Record<string, unknown>[],
  readLimits: [] as (number | null)[],
  eventInsertError: null as { message: string } | null,
  nodeInsertError: null as { message: string } | null,
  invoke: null as { data: unknown; error: unknown } | null,
  invokeCalls: [] as { name: string; body: unknown }[],
  seq: 0,
}));

vi.mock("@/integrations/supabase/client", () => {
  const nextId = (prefix: string) => `${prefix}-${++state.seq}`;

  const tableRows = (table: string): Row[] =>
    table === "build_events" ? state.events : table === "build_nodes" ? state.nodes : state.builds;

  const from = (table: string) => {
    let op: "select" | "insert" | "update" = "select";
    let written: unknown = null;
    const filters: [string, unknown][] = [];

    const run = () => {
      const matches = () =>
        tableRows(table).filter((row) => filters.every(([col, val]) => row[col] === val));

      if (op === "insert") {
        const rows = (Array.isArray(written) ? written : [written]) as Record<string, unknown>[];
        if (table === "build_events" && state.eventInsertError) {
          return { data: null, error: state.eventInsertError };
        }
        if (table === "build_nodes" && state.nodeInsertError) {
          return { data: null, error: state.nodeInsertError };
        }
        const created = rows.map((row) => ({ ...row, id: nextId(table) }) as Row);
        tableRows(table).push(...created);
        if (table === "build_events") state.eventInserts.push(rows);
        if (table === "build_nodes") state.nodeInserts.push(rows);
        return { data: created, error: null };
      }

      if (op === "update") {
        const patch = written as Record<string, unknown>;
        state.buildUpdates.push(patch);
        const hit = matches();
        for (const row of hit) Object.assign(row, patch);
        return { data: hit[0] ?? null, error: null };
      }

      return { data: matches(), error: null };
    };

    const builder = {
      select: () => builder,
      insert: (rows: unknown) => {
        op = "insert";
        written = rows;
        return builder;
      },
      update: (patch: unknown) => {
        op = "update";
        written = patch;
        return builder;
      },
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return builder;
      },
      limit: (count: number) => {
        state.readLimits.push(count);
        return builder;
      },
      single: () => ({
        then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) => {
          const out = run();
          const data = Array.isArray(out.data) ? out.data[0] ?? null : out.data;
          return Promise.resolve({ ...out, data }).then(resolve, reject);
        },
      }),
      then: (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
        Promise.resolve(run()).then(resolve, reject),
    };

    return builder;
  };

  return {
    supabase: {
      from,
      functions: {
        invoke: async (name: string, options: { body: unknown }) => {
          state.invokeCalls.push({ name, body: options.body });
          return state.invoke ?? { data: null, error: null };
        },
      },
    },
  };
});

const { keepEverything, materialiseProposal, requestProposal } = await import(
  "@/lib/build/intake"
);
import type { TranscriptProposal } from "@/lib/build/intake";

const BUILD_ID = "11111111-1111-4111-8111-111111111111";
const SESSION = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

/**
 * A transcript of `exchanges` user turns. Turns run 1..N across both speakers,
 * so the user opens on 1, 3, 5 … and each event's source_ref.index is that odd
 * turn, exactly as the parser numbers them.
 */
function proposalOf(exchanges: number, nodes: TranscriptProposal["nodes"] = []): TranscriptProposal {
  return {
    events: Array.from({ length: exchanges }, (_, i) => ({
      ordinal: i + 1,
      kind: "prompt",
      visibility: "folded",
      occurred_at: null,
      payload: { text: `turn ${i * 2 + 1}`, response_summary: `reply ${i * 2 + 2}` },
      source_ref: { source: "transcript", session_id: SESSION, index: i * 2 + 1 },
      inferred: false,
      inferred_reason: null,
    })),
    nodes,
    summary: {
      session_id: SESSION,
      source_hint: null,
      detected_format: "labelled_colon",
      detected_labels: { user: ["You"], assistant: ["ChatGPT"] },
      turn_count: exchanges * 2,
      user_turn_count: exchanges,
      assistant_turn_count: exchanges,
      event_count: exchanges,
      node_count: nodes.length,
      character_count: 100,
      line_count: 10,
      proposed_title: {
        value: "Photo renamer",
        source_ref: { source: "transcript", session_id: SESSION, index: 1 },
        inferred: true,
        inferred_reason: "Taken from the opening line of the first prompt.",
      },
      proposed_outcome: {
        value: "Renames photos by exif date",
        source_ref: { source: "transcript", session_id: SESSION, index: 1 },
        inferred: true,
        inferred_reason: "Read from the closing turn.",
      },
    },
    warnings: [],
  };
}

function codeNode(localId: string, turn: number): TranscriptProposal["nodes"][number] {
  return {
    local_id: localId,
    type: "code",
    title: `${localId}.ts`,
    note: null,
    payload: { language: "ts", source: "const x = 1" },
    source_ref: { source: "transcript", session_id: SESSION, index: turn },
    inferred: false,
    inferred_reason: null,
  };
}

beforeEach(() => {
  state.events = [];
  state.nodes = [];
  state.builds = [{ id: BUILD_ID, title: "Untitled build", outcome: null }];
  state.eventInserts = [];
  state.nodeInserts = [];
  state.buildUpdates = [];
  state.readLimits = [];
  state.eventInsertError = null;
  state.nodeInsertError = null;
  state.invoke = null;
  state.invokeCalls = [];
  state.seq = 0;
});

describe("materialiseProposal", () => {
  it("writes one event per user turn and puts every node in the tray", async () => {
    // Acceptance 1: a 20-turn transcript produces 20 events and its nodes in
    // the tray, all with position null.
    const proposal = proposalOf(20, [codeNode("node-1", 4), codeNode("node-2", 12)]);

    const counts = await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(counts.events).toBe(20);
    expect(counts.nodes).toBe(2);
    expect(state.events).toHaveLength(20);
    expect(state.nodes).toHaveLength(2);
    expect(state.nodes.every((node) => node.position === null)).toBe(true);
  });

  it("writes events before nodes, each in one batched statement", async () => {
    const proposal = proposalOf(3, [codeNode("node-1", 2)]);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    // One insert call per table, not one per row.
    expect(state.eventInserts).toHaveLength(1);
    expect(state.nodeInserts).toHaveLength(1);
    expect(state.eventInserts[0]).toHaveLength(3);
    expect(state.nodeInserts[0]).toHaveLength(1);
  });

  it("numbers event ordinals densely from 1 on a fresh build", async () => {
    const proposal = proposalOf(4);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(state.events.map((e) => e.ordinal)).toEqual([1, 2, 3, 4]);
  });

  it("gives every materialised node a source_ref naming its turn", async () => {
    // Acceptance 2.
    const proposal = proposalOf(6, [codeNode("node-1", 4), codeNode("node-2", 8)]);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(state.nodes.map((n) => n.source_ref)).toEqual([
      { source: "transcript", session_id: SESSION, index: 4, local_id: "node-1" },
      { source: "transcript", session_id: SESSION, index: 8, local_id: "node-2" },
    ]);
  });

  it("folds the event's source_ref into payload, which has no column for it", async () => {
    const proposal = proposalOf(2);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(state.events[0].payload).toEqual({
      text: "turn 1",
      response_summary: "reply 2",
      source_ref: { source: "transcript", session_id: SESSION, index: 1 },
    });
  });

  it("links a node to the event whose exchange it came out of", async () => {
    // Turn 4 is the assistant's reply inside the exchange the user opened on
    // turn 3, so the covering event is the second one.
    const proposal = proposalOf(3, [codeNode("node-1", 4)]);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    const second = state.events.find((e) => e.ordinal === 2);
    expect(state.nodes[0].event_id).toBe(second?.id);
  });

  it("leaves event_id null when the covering event was discarded", async () => {
    const proposal = proposalOf(3, [codeNode("node-1", 4)]);
    await materialiseProposal(BUILD_ID, proposal, {
      eventOrdinals: [],
      nodeLocalIds: ["node-1"],
      title: false,
      outcome: false,
    });

    expect(state.events).toHaveLength(0);
    expect(state.nodes[0].event_id).toBeNull();
  });

  it("applies a kept title and outcome to the build", async () => {
    const proposal = proposalOf(2);
    const counts = await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(counts.titleApplied).toBe(true);
    expect(state.buildUpdates).toEqual([
      { title: "Photo renamer", outcome: "Renames photos by exif date" },
    ]);
  });

  it("leaves the build Untitled when the title is discarded", async () => {
    // Acceptance 3.
    const proposal = proposalOf(2);
    const counts = await materialiseProposal(BUILD_ID, proposal, {
      eventOrdinals: proposal.events.map((e) => e.ordinal),
      nodeLocalIds: [],
      title: false,
      outcome: false,
    });

    expect(counts.titleApplied).toBe(false);
    expect(state.buildUpdates).toEqual([]);
    expect(state.builds[0].title).toBe("Untitled build");
  });

  it("does not double the rows when the same proposal is submitted twice", async () => {
    // Acceptance 4.
    const proposal = proposalOf(20, [codeNode("node-1", 4), codeNode("node-2", 12)]);
    const selections = keepEverything(proposal);

    const first = await materialiseProposal(BUILD_ID, proposal, selections);
    const second = await materialiseProposal(BUILD_ID, proposal, selections);

    expect(first.alreadyMaterialised).toBe(false);
    expect(second.alreadyMaterialised).toBe(true);
    expect(second.events).toBe(0);
    expect(second.nodes).toBe(0);
    expect(state.events).toHaveLength(20);
    expect(state.nodes).toHaveLength(2);
    // The header was settled on the first pass and may have been edited since.
    expect(state.buildUpdates).toHaveLength(1);
  });

  it("finishes a run that failed after the events were written", async () => {
    const proposal = proposalOf(3, [codeNode("node-1", 4)]);
    const selections = keepEverything(proposal);

    state.nodeInsertError = { message: "connection reset" };
    await expect(materialiseProposal(BUILD_ID, proposal, selections)).rejects.toThrow(
      /connection reset/
    );
    expect(state.events).toHaveLength(3);
    expect(state.nodes).toHaveLength(0);

    state.nodeInsertError = null;
    const retry = await materialiseProposal(BUILD_ID, proposal, selections);

    // The events were already there, so only the missing node is written.
    expect(retry.events).toBe(0);
    expect(retry.nodes).toBe(1);
    expect(state.events).toHaveLength(3);
    expect(state.nodes).toHaveLength(1);
  });

  it("continues the ordinal sequence when the build already holds events", async () => {
    // A long transcript is split and accepted into the same build in parts.
    state.events = [
      { id: "prior-1", build_id: BUILD_ID, ordinal: 1, payload: {} },
      { id: "prior-2", build_id: BUILD_ID, ordinal: 2, payload: {} },
    ];

    const proposal = proposalOf(3);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    const written = state.events.filter((e) => e.id.startsWith("build_events"));
    expect(written.map((e) => e.ordinal)).toEqual([3, 4, 5]);
  });

  it("writes only the events and nodes the creator kept", async () => {
    const proposal = proposalOf(4, [codeNode("node-1", 2), codeNode("node-2", 6)]);

    const counts = await materialiseProposal(BUILD_ID, proposal, {
      eventOrdinals: [2, 4],
      nodeLocalIds: ["node-2"],
      title: false,
      outcome: true,
    });

    expect(counts.events).toBe(2);
    expect(counts.nodes).toBe(1);
    expect(state.nodes[0].title).toBe("node-2.ts");
    expect(state.buildUpdates).toEqual([{ outcome: "Renames photos by exif date" }]);
  });

  it("refuses a proposal that carries no id", async () => {
    const proposal = proposalOf(1);
    proposal.summary.session_id = "";

    await expect(
      materialiseProposal(BUILD_ID, proposal, keepEverything(proposal))
    ).rejects.toThrow(/carries no id/);
  });
});

describe("a Lovable proposal (NS-P20)", () => {
  // Acceptance 4: materialiseProposal writes it with no source-specific branch.
  // The proposal here is not hand-written — it is whatever parse-lovable's own
  // reading returns for a real export shape, so this breaks if the two
  // envelopes ever drift apart.

  const LOVABLE_EXPORT = JSON.stringify({
    exportedAt: "2026-08-20T18:04:11.522Z",
    url: "https://lovable.dev/projects/recipe-box-planner",
    messageCount: 4,
    messages: [
      { id: "umsg_01", role: "user", timestampText: "Aug 18, 2026, 9:12 AM", topPx: 120,
        contentHtml: "", contentText: "Build me a recipe box." },
      { id: "amsg_01", role: "ai", timestampText: "Aug 18, 2026, 9:13 AM", topPx: 340,
        contentHtml: "",
        contentText: "Done.\n\n```tsx src/components/RecipeCard.tsx\nexport const RecipeCard = () => null;\n```" },
      { id: "umsg_02", role: "user", timestampText: "Aug 18, 2026, 10:02 AM", topPx: 560,
        contentHtml: "", contentText: "Publish it." },
      { id: "amsg_02", role: "ai", timestampText: "Aug 18, 2026, 10:03 AM", topPx: 780,
        contentHtml: "", contentText: "Published. Your app is live at https://recipe-box-planner.lovable.app" },
    ],
  });

  async function lovableProposal(): Promise<TranscriptProposal> {
    const { parseLovable } = await import("../../supabase/functions/_shared/intake/parsers/lovable.ts");
    return parseLovable(LOVABLE_EXPORT, {
      session_id: SESSION,
      source_hint: "lovable export",
    }) as unknown as TranscriptProposal;
  }

  it("writes events and tray nodes through the same path a transcript takes", async () => {
    const proposal = await lovableProposal();
    state.builds.push({ id: BUILD_ID, title: "Untitled build" });

    const counts = await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(counts.events).toBe(proposal.events.length);
    expect(counts.nodes).toBe(proposal.nodes.length);

    // Ordinals are renumbered against the build, as for any proposal.
    const written = state.eventInserts[0];
    expect(written.map((row) => row.ordinal)).toEqual(
      proposal.events.map((_, index) => index + 1),
    );

    // build_events has no source_ref column, so provenance is folded into
    // payload — and it carries "lovable", untouched by the writer.
    expect((written[0].payload as { source_ref: { source: string } }).source_ref.source).toBe(
      "lovable",
    );

    // Everything lands in the tray. Nothing is auto-placed.
    for (const row of state.nodeInserts[0]) expect(row.position).toBeNull();
  });

  it("keeps the event kinds the export earned", async () => {
    const proposal = await lovableProposal();
    state.builds.push({ id: BUILD_ID, title: "Untitled build" });

    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    // A deploy read out of the reply survives as kind 'deploy' rather than
    // being flattened to 'prompt' on the way in.
    const kinds = state.eventInserts[0].map((row) => row.kind);
    expect(kinds).toContain("prompt");
    expect(kinds).toContain("deploy");
  });

  it("links a code node to the event that produced it", async () => {
    const proposal = await lovableProposal();
    state.builds.push({ id: BUILD_ID, title: "Untitled build" });

    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    // The fence came out of message 2, which the prompt on message 1 opened.
    const code = state.nodeInserts[0].find((row) => row.type === "code");
    expect(code).toBeTruthy();
    expect(code!.event_id).toBeTruthy();
    expect((code!.source_ref as { source: string }).source).toBe("lovable");
  });

  it("applies the proposed title and outcome to the build header", async () => {
    const proposal = await lovableProposal();
    state.builds.push({ id: BUILD_ID, title: "Untitled build" });

    const counts = await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(counts.titleApplied).toBe(true);
    expect(state.buildUpdates[0].title).toBe("recipe box planner");
  });

  it("is idempotent, exactly as a transcript proposal is", async () => {
    const proposal = await lovableProposal();
    state.builds.push({ id: BUILD_ID, title: "Untitled build" });

    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));
    const second = await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(second.events).toBe(0);
    expect(second.nodes).toBe(0);
    expect(second.alreadyMaterialised).toBe(true);
  });
});

describe("requestProposal", () => {
  it("sends raw_text and build_id to the function", async () => {
    state.invoke = { data: proposalOf(1), error: null };
    await requestProposal(BUILD_ID, "You: hi", "chatgpt");

    expect(state.invokeCalls[0]).toEqual({
      name: "parse-transcript",
      body: { raw_text: "You: hi", build_id: BUILD_ID, source_hint: "chatgpt" },
    });
  });

  it("surfaces the function's own message rather than the generic non-2xx one", async () => {
    // The function distinguishes 401 from 403 from 413 deliberately; supabase-js
    // collapses all of them to one string unless the body is read.
    state.invoke = {
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: {
          json: async () => ({ error: "raw_text is 500,000 characters, over the limit." }),
        },
      },
    };

    await expect(requestProposal(BUILD_ID, "x")).rejects.toThrow(/over the limit/);
  });

  it("rejects a response it does not understand", async () => {
    state.invoke = { data: { nonsense: true }, error: null };
    await expect(requestProposal(BUILD_ID, "x")).rejects.toThrow(/does not understand/);
  });
});

describe("keepEverything", () => {
  it("starts a review with every item kept", () => {
    // The creator has already done this work elsewhere; opting each piece back
    // in would be asking them to do it twice.
    const proposal = proposalOf(3, [codeNode("node-1", 2), codeNode("node-2", 4)]);
    const selection = keepEverything(proposal);

    expect([...selection.eventOrdinals]).toEqual([1, 2, 3]);
    expect([...selection.nodeLocalIds]).toEqual(["node-1", "node-2"]);
    expect(selection.title).toBe(true);
    expect(selection.outcome).toBe(true);
  });

  it("keeps no title when the parser proposed none", () => {
    const proposal = proposalOf(1);
    proposal.summary.proposed_title = null;

    expect(keepEverything(proposal).title).toBe(false);
  });
});

describe("the idempotency reads", () => {
  it("caps both reads rather than leaving it to the server", async () => {
    // An unbounded select is capped at PostgREST's own max-rows. A read
    // truncated there would fail to see rows that are already present, which
    // is the one way the no-double-write guarantee could break — on exactly
    // the large build where it matters most.
    const proposal = proposalOf(2, [codeNode("node-1", 2)]);
    await materialiseProposal(BUILD_ID, proposal, keepEverything(proposal));

    expect(state.readLimits).toEqual([2000, 2000]);
  });
});

describe("SW-04: a grouped export", () => {
  // A Claude.ai export where one message sent two files and the reply returned one, read by the shared reader and landed by the
  // session writer's rows: the files are items of their message and land as one group with its prompt.
  const CLAUDE_EXPORT = JSON.stringify([{
    name: "Recipe card",
    updated_at: "2026-05-04T10:00:00Z",
    chat_messages: [
      {
        sender: "human",
        created_at: "2026-05-04T09:00:00Z",
        content: [{ type: "text", text: "Make a card from these." }],
        attachments: [{ file_name: "recipe.md", file_type: "text/markdown", file_size: 14, extracted_content: "Two eggs\nFlour" }],
        files: [{ file_name: "photo.jpg", file_uuid: "f-1" }],
      },
      { sender: "assistant", created_at: "2026-05-04T09:01:00Z", content: [{ type: "text", text: "Here it is." }], files: [{ file_name: "card.png", file_uuid: "f-2" }] },
    ],
  }]);

  it("lands a message and its files as one group, the returned file made by its prompt", async () => {
    const { parseClaudeExport } = await import("../../supabase/functions/_shared/intake/readers/claude.ts");
    const { promptsOfProposal, promptGroups } = await import("@/lib/build/addSession");
    const proposal = parseClaudeExport(CLAUDE_EXPORT, { session_id: SESSION }) as unknown as TranscriptProposal;
    const prompts = promptsOfProposal(proposal);
    expect(prompts[0].items?.map((item) => [item.role, item.name])).toEqual([["sent", "recipe.md"], ["sent", "photo.jpg"], ["made", "card.png"]]);

    const [first, second] = promptGroups(BUILD_ID, "imp", null, prompts, 1);
    const titles = first.files.map((row) => (row.payload as { title: string }).title);
    expect(titles).toEqual(["recipe.md", "photo.jpg", "card.png"]);
    expect((first.prompt.payload as { uses: { node_id: string }[] }).uses.map((use) => use.node_id)).toEqual([first.files[0].id, first.files[1].id]);
    expect((first.files[2].payload as { made_by: string }).made_by).toBe(first.prompt.id);
    // The prompt's text loses the files marker and keeps the attachment's text under its own.
    expect((first.prompt.payload as { text: string }).text).toBe("Make a card from these.\n\n[attachment: recipe.md]\nTwo eggs\nFlour");
    // The reply's turn names its file no more: the file is with the prompt it answered.
    expect((second.prompt.payload as { text: string }).text).toBe("Here it is.");
    expect(second.files).toEqual([]);
  });

  it("adds a Lovable patch path as made by the prompt it answered", async () => {
    const { parseLovable } = await import("../../supabase/functions/_shared/intake/parsers/lovable.ts");
    const trajectory = JSON.stringify([
      { id: "umsg_1", role: "user", content: "Add a list page.", createdAt: "2026-08-18T09:12:00.000Z", patch: [] },
      { id: "amsg_1", role: "assistant", content: "Added the list.", createdAt: "2026-08-18T09:13:00.000Z", patch: [{ path: "src/pages/Recipes.tsx", action: "create" }] },
    ]);
    const proposal = parseLovable(trajectory, { session_id: SESSION });
    const prompt = proposal.events.find((event) => event.kind === "prompt");
    expect(prompt?.payload.items).toEqual([{ role: "made", name: "src/pages/Recipes.tsx", text: null, mime: null, size: null, hash: null }]);
  });
});
