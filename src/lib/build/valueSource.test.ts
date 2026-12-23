// TR-09 (tile rule Decisions 11 to 13): what is missing, where a value came from, and a piece whose producing step was not recorded.

import { beforeEach, describe, expect, it, vi } from "vitest";

const upsertNode = vi.fn();
vi.mock("./nodes", async (original) => ({ ...(await original<typeof import("./nodes")>()), upsertNode: (...a: unknown[]) => upsertNode(...a) }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { cliMissing, CUT_OUTPUT, MISSING_IDS } from "../../../e2e/fixtures/map-visualiser/missing";

import { completenessOf, isMissing, withPart } from "./completeness";
import { buildSteps, isMakerUnknown, makersOf, placeInStep, setCodeSource, setFile, setText } from "./graph";
import { lightFieldsOf, lightNode } from "./lightRows";
import { nestNodes } from "./nodes";
import { madePieces, placementOf, unplacedBySession } from "./placement";
import { makerUnknownIn } from "./sessionEdit";
import type { BuildNode, NodeTree } from "./types";
import { cameFromOf, valueSourceOf, withOriginal } from "./valueSource";

const tree = nestNodes(cliMissing.nodes as unknown as BuildNode[]) as NodeTree[];
const nodeOf = (id: string, of: readonly NodeTree[] = tree) => of.find((node) => node.id === id) as NodeTree;
const written = () => upsertNode.mock.calls.at(-1)?.[0] as BuildNode & { payload: Record<string, unknown> };
const pieces = (of: readonly NodeTree[]) => madePieces(of, buildSteps(of));
const LOG = { source: "transcript", session_id: "s1", index: 2, record_index: 40 };

beforeEach(() => {
  upsertNode.mockReset();
  upsertNode.mockImplementation(async (row: unknown) => row);
});

describe("what is missing (Part 1)", () => {
  it("is read by one function, whatever the kind", () => {
    expect(completenessOf(nodeOf(MISSING_IDS.command).payload).cut).toEqual({ lines: 440 });
    expect(completenessOf(nodeOf(MISSING_IDS.plan).payload).cut).toEqual({ lines: null });
    expect(completenessOf(nodeOf(MISSING_IDS.schema).payload).secrets).toEqual([{ kind: "openai_key", count: 2 }]);
    expect(CUT_OUTPUT.split("\n")).toHaveLength(200);
  });

  it("a piece with nothing recorded says nothing is missing, and does not claim to be whole", () => {
    expect(isMissing(completenessOf({}))).toBe(false);
    expect(isMissing(completenessOf({ completeness: { unknown: true } }))).toBe(true);
  });
});

describe("where a value came from (Part 2)", () => {
  it("is a session's record, a file, or what the tool that made the draft said of it", () => {
    expect(cameFromOf(LOG)).toBe("session");
    expect(cameFromOf({ source: "upload", entry: "exports/a.json", record_index: 0 })).toBe("file");
    expect(cameFromOf({ composed: { values: { command: { source: "quoted" }, title: { source: "ai_written" } } } })).toBe("quoted");
    expect(cameFromOf({ composed: { values: { title: { source: "from_conversation" } } } })).toBe("conversation");
  });

  it("is nothing for a piece made here, one copied from another build, or one whose record does not say", () => {
    for (const source of [null, {}, { content_hash: "abc" }, { node_id: "n1", build_id: "b1" }, { composed: {} }]) expect(cameFromOf(source)).toBeNull();
  });

  it("a builder's change keeps what it said beside it, once, and the source is untouched", async () => {
    const node = { ...nodeOf(MISSING_IDS.plan), source_ref: LOG } as unknown as BuildNode;
    const text = (node.payload as { text: string }).text;
    await setText(node, { heading: "One schema", text, plan: null, part: null });
    expect(written().payload.as_imported).toEqual({ heading: "One typed schema, then the commands", items: expect.stringContaining("Add a migration for v1 files") });
    expect(written().source_ref).toEqual(LOG);
    const first = written().payload.as_imported;
    await setText(written(), { heading: "Another heading", text, plan: null, part: null });
    expect(written().payload.as_imported).toEqual(first);
  });

  it("a value put back as it came in is no longer a change", async () => {
    const node = nodeOf(MISSING_IDS.schema) as unknown as BuildNode;
    expect(valueSourceOf(node.payload, node.source_ref)).toMatchObject({ from: "session", edited: true });
    await setCodeSource(node, { source: (node.payload as { as_imported: { source: string } }).as_imported.source });
    expect(written().payload).not.toHaveProperty("as_imported");
  });

  it("a secret the builder takes out is not kept in what it said", () => {
    const secret = ["sk", "proj", "a1B2c3D4e5F6g7H8i9J0k1L2m3N4"].join("-");
    const next = withOriginal("code", { source: `key = "${secret}"` }, { source: "key = env.KEY" }, LOG);
    expect(JSON.stringify(next)).not.toContain(secret);
    expect(valueSourceOf(next, LOG)?.original).toHaveLength(1);
  });

  it("the builder can say there was a change and keep none of the words", async () => {
    const node = { ...nodeOf(MISSING_IDS.schema), payload: { source: "let a = 1", language: "ts" } } as unknown as BuildNode;
    await setCodeSource(node, { source: "let a = 2", keepOriginal: false });
    expect(written().payload.as_imported).toEqual({ source: null });
    expect(valueSourceOf(written().payload, written().source_ref)).toEqual({ from: "session", edited: true, original: [] });
  });

  it("a piece made here, and a file whose words did not change, record nothing", async () => {
    const file = { ...tree.find((node) => node.type === "document"), source_ref: null } as unknown as BuildNode;
    await setFile(file, { title: "Another name", description: null, workflow: null });
    expect(written().payload).not.toHaveProperty("as_imported");
    const payload = file.payload as { title: string; summary: string };
    await setFile({ ...file, source_ref: LOG } as unknown as BuildNode, { title: payload.title, description: payload.summary, workflow: null });
    expect(written().payload).not.toHaveProperty("as_imported");
  });
});

describe("a producing step that was not recorded (Part 3)", () => {
  const loose = nodeOf(MISSING_IDS.unplaced);

  it("sits on its session with no number, no step made for it, and no number taken from a step", () => {
    expect(isMakerUnknown(loose, makersOf(tree))).toBe(true);
    expect(placementOf(tree).get(loose.id)).toEqual({ sits: "unplaced" });
    const unplaced = unplacedBySession(pieces(tree));
    expect(Object.keys(unplaced)).toEqual([MISSING_IDS.session]);
    expect(unplaced[MISSING_IDS.session].map((piece) => [piece.id, piece.number])).toEqual([[loose.id, ""]]);
    const numbers = (of: readonly NodeTree[]) => buildSteps(of).map((step) => [step.id, step.number]);
    expect(numbers(tree)).toEqual(numbers(nestNodes(MAP_VISUALISER_BUILDS["cli-plain"].nodes as unknown as BuildNode[])));
  });

  it("moves into a step last, with the same id and the same source", async () => {
    const step = buildSteps(tree).find((one) => one.title === "Write the schema from the audit")!;
    const moved = await placeInStep(loose as unknown as BuildNode, tree, step.id);
    expect(moved).toMatchObject({ id: loose.id, source_ref: loose.source_ref, payload: { made_by: step.id, order: 3 } });
    expect(moved.payload).not.toHaveProperty("unplaced");
    const after = tree.map((node) => (node.id === moved.id ? { ...node, ...moved } : node)) as NodeTree[];
    expect(unplacedBySession(pieces(after))).toEqual({});
    expect(pieces(after).find((piece) => piece.step.id === loose.id)?.step.codeView?.number).toBe(`${step.number}.3`);
  });

  it("a piece that has a step is refused, and code a builder wrote as a step is not one of these", async () => {
    await expect(placeInStep(nodeOf(MISSING_IDS.schema) as unknown as BuildNode, tree, MISSING_IDS.command)).rejects.toThrow();
    const { unplaced: _unplaced, ...payload } = loose.payload as Record<string, unknown>;
    expect(isMakerUnknown({ ...loose, payload } as NodeTree, new Map())).toBe(false);
  });

  it("a command or a text with no maker is one of these with no mark, and light rows keep the mark", () => {
    const command = nodeOf(MISSING_IDS.command);
    const { made_by: _made, ...payload } = command.payload as Record<string, unknown>;
    expect(isMakerUnknown({ ...command, payload } as NodeTree, new Map())).toBe(true);
    expect(isMakerUnknown(lightNode({ ...loose, payload: undefined, ...lightFieldsOf(loose.payload as Record<string, unknown>) } as never) as unknown as NodeTree, new Map())).toBe(true);
  });

  it("goes where its session goes", () => {
    expect(makerUnknownIn(tree, MISSING_IDS.session)).toEqual([loose.id]);
    expect(makerUnknownIn(tree, "another")).toEqual([]);
  });
});

describe("I pasted only part of it (Part 4)", () => {
  it("is cut by the source with no count unless the builder gives one, on code as on a text", async () => {
    const node = nodeOf(MISSING_IDS.schema) as unknown as BuildNode;
    await setCodeSource(node, { part: { lines: null } });
    expect(written().payload.completeness).toEqual({ cut_by_source: {}, secrets_removed: [{ kind: "openai_key", count: 2 }] });
    await setCodeSource(node, { part: { lines: 60 } });
    expect(written().payload.completeness).toMatchObject({ cut_by_source: { lines: 60 } });
    expect(withPart(written().payload, null).completeness).toEqual({ secrets_removed: [{ kind: "openai_key", count: 2 }] });
  });
});
