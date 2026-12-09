import { describe, expect, it } from "vitest";

import { attachmentOwners, buildSteps, madeFilesOf } from "./graph";
import { groupBatches, groupRows, itemCounts, itemsOfPrompt, proposalPlacesFiles, rowsOfGroups, type ImportItem, type PromptGroup } from "./importGroups";
import type { NodeTree } from "./types";

const ref = (index: number) => ({ source: "claude", session_id: "s", index });
const item = (role: ImportItem["role"], name: string, extra: Partial<ImportItem> = {}): ImportItem => ({ role, name, text: null, mime: null, size: null, hash: null, ...extra });

const ids = () => {
  let n = 0;
  return () => `id-${++n}`;
};

/** The rows as the tree the List reads, so the group is checked the way it is drawn. */
const treeOf = (prompts: readonly PromptGroup[]): NodeTree[] =>
  rowsOfGroups(groupRows({ buildId: "b", importId: "imp", model: null, prompts, from: 1, newId: ids() })).map(
    (row) => ({ ...row, children: [] }) as unknown as NodeTree,
  );

describe("SW-04: the items of an imported prompt", () => {
  it("reads the items a reader carried, in order, and nothing that is not one", () => {
    const payload = { text: "Hi", items: [item("sent", "a.md", { text: "x" }), { role: "other", name: "z" }, item("made", "out.png"), { role: "sent", name: " " }] };
    expect(itemsOfPrompt(payload).map((found) => [found.role, found.name])).toEqual([["sent", "a.md"], ["made", "out.png"]]);
  });

  it("reads an old proposal's files marker as sent with the prompt", () => {
    expect(itemsOfPrompt({ text: "Look\n\n[files on this turn: a.png, b.md]" }).map((found) => [found.role, found.name])).toEqual([["sent", "a.png"], ["sent", "b.md"]]);
  });

  it("reads no files on a turn without items when the proposal places files elsewhere", () => {
    const events = [{ payload: { text: "Draw", items: [item("made", "out.png")] } }, { payload: { text: "Here\n\n[files on this turn: out.png]" } }];
    expect(proposalPlacesFiles(events)).toBe(true);
    expect(itemsOfPrompt(events[1].payload, true)).toEqual([]);
    expect(proposalPlacesFiles([{ payload: { text: "x" } }])).toBe(false);
  });

  it("takes an empty items list at its word, even with a marker in the text", () => {
    expect(itemsOfPrompt({ text: "Look\n\n[files on this turn: a.png]", items: [] })).toEqual([]);
  });
});

describe("SW-04: a prompt lands as a group", () => {
  it("writes a message with two attachments as the prompt and its two attachments, in the export's order", () => {
    const groups = groupRows({
      buildId: "b",
      importId: "imp",
      model: "Opus 5.5",
      from: 4,
      newId: ids(),
      prompts: [{ text: "Read both\n\n[attachment: a.md]\nfirst\n\n[files on this turn: shot.png]", reply: null, sourceRef: ref(1), items: [item("sent", "a.md", { text: "first", mime: "text/markdown", size: 5 }), item("sent", "shot.png")] }],
    });
    const [{ prompt, files }] = groups;
    expect(prompt.id).toBe("id-1");
    expect(prompt.position).toBe(4);
    // The marker of named files goes; an attachment's text stays under its marker, so nothing the export carried is dropped.
    expect(prompt.payload).toEqual({ text: "Read both\n\n[attachment: a.md]\nfirst", model: "Opus 5.5", uses: [{ kind: "file", node_id: "id-2" }, { kind: "file", node_id: "id-3" }] });
    expect(files.map((file) => [file.id, file.position, file.type, file.parent_id])).toEqual([["id-2", 5, "document", null], ["id-3", 6, "document", null]]);
    expect(files[0].payload).toEqual({ title: "a.md", size: 5, mime: "text/markdown", preview: ["first"], attached: true });
    expect(files[1].payload).toEqual({ title: "shot.png", attached: true });
    expect(files[0].source_ref).toEqual({ source: "claude", session_id: "s", import_session_id: "imp", turn: 1 });
  });

  it("draws the attachments inside their prompt, and the prompt as one step", () => {
    const tree = treeOf([{ text: "Read", reply: null, sourceRef: ref(1), items: [item("sent", "a.md"), item("sent", "b.png")] }]);
    expect([...attachmentOwners(tree).entries()]).toEqual([["id-2", "id-1"], ["id-3", "id-1"]]);
    const steps = buildSteps(tree);
    expect(steps).toHaveLength(1);
    expect(steps[0].attachments?.map((attachment) => attachment.name)).toEqual(["a.md", "b.png"]);
  });

  it("writes a file the harness returned as made by the prompt it answered", () => {
    const tree = treeOf([{ text: "Draw it", reply: null, sourceRef: ref(1), items: [item("made", "out.png")] }]);
    expect([...madeFilesOf(tree).entries()]).toEqual([["id-2", "id-1"]]);
    expect(buildSteps(tree)).toHaveLength(1);
  });

  it("writes a file the reader could not place as a tile of its own", () => {
    const tree = treeOf([{ text: "Hello", reply: null, sourceRef: ref(1), items: [item("loose", "early.png")] }]);
    // SW-04a: marked unplaced, so the composer offers it under "Not sent with a step".
    expect(tree[1].payload).toEqual({ title: "early.png", step: true, unplaced: true });
    expect(buildSteps(tree).map((step) => step.kind)).toEqual(["prompt", "file"]);
    expect(buildSteps(tree)[1].unplaced).toBe(true);
  });

  it("places groups one after another", () => {
    const groups = groupRows({
      buildId: "b",
      importId: "imp",
      model: null,
      from: 1,
      newId: ids(),
      prompts: [
        { text: "One", reply: null, sourceRef: ref(1), items: [item("sent", "a.png")] },
        { text: "Two", reply: null, sourceRef: ref(3), items: [] },
      ],
    });
    expect(rowsOfGroups(groups).map((row) => [row.position, row.type])).toEqual([[1, "prompt"], [2, "document"], [3, "prompt"]]);
  });

  it("counts what the groups place", () => {
    expect(itemCounts([{ items: [item("sent", "a"), item("made", "b")] }, { items: [item("loose", "c"), item("sent", "d")] }])).toEqual({ sent: 2, made: 1, loose: 1 });
  });
});

describe("SW-04: batches never split a group", () => {
  const group = (files: number) => ({ prompt: { id: "p" } as never, files: Array.from({ length: files }, () => ({ id: "f" }) as never) });

  it("closes a batch before a group that would not fit", () => {
    const batches = groupBatches([group(1), group(1), group(2)], 5);
    expect(batches.map((batch) => [batch.rows.length, batch.prompts])).toEqual([[4, 2], [3, 1]]);
  });

  it("gives a group larger than a batch a batch of its own", () => {
    const batches = groupBatches([group(0), group(6), group(0)], 5);
    expect(batches.map((batch) => [batch.rows.length, batch.prompts])).toEqual([[1, 1], [7, 1], [1, 1]]);
  });
});
