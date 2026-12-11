// SW-04a Part 2: a file sent again is linked to where it was first sent, drawn as "From Step n", and counted once.

import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { AttachmentItem } from "@/components/build/AttachmentStrip";
import { sourceFiles } from "@/pages/site/compose/sourcesModel";

import { attachBlock, sentAgainOf } from "./attachments";
import { attachmentOwners, buildSteps, FILE_TYPE } from "./graph";
import { filesByHash, groupRows, rowsOfGroups, type ImportItem, type PromptGroup } from "./importGroups";
import { runtimeFolder } from "./runtimeFolder";
import { runtimeNeeds } from "./runtimeNeeds";
import type { BuildNode, NodeTree } from "./types";

const H1 = "a".repeat(64);
const H2 = "b".repeat(64);
const ref = (index: number) => ({ source: "claude", session_id: "s", index });
const sent = (name: string, hash: string | null): ImportItem => ({ role: "sent", name, text: hash ? "content" : null, mime: null, size: 10, hash });
const prompt = (index: number, items: ImportItem[]): PromptGroup => ({ text: `Prompt ${index}`, reply: null, sourceRef: ref(index), items });

const ids = () => {
  let n = 0;
  return () => `id-${++n}`;
};

const asTree = (rows: readonly object[]): NodeTree[] => rows.map((row) => ({ children: [], ...row }) as unknown as NodeTree);

/** Five prompts; notes.md sent with Steps 3 and 5. */
const fiveSteps = (fifth: ImportItem[] = [sent("notes.md", H1)]) =>
  asTree(rowsOfGroups(groupRows({ buildId: "b", importId: "imp", model: null, from: 1, newId: ids(), prompts: [prompt(1, []), prompt(2, []), prompt(3, [sent("notes.md", H1)]), prompt(4, []), prompt(5, fifth)] })));

const files = (tree: readonly NodeTree[]) => tree.filter((node) => node.type === FILE_TYPE);
const promptNo = (tree: readonly NodeTree[], n: number) => tree.filter((node) => node.type === "prompt")[n - 1];

describe("SW-04a: landing a file sent again", () => {
  it("lands the same file sent with Steps 3 and 5 as one File node and one link", () => {
    const tree = fiveSteps();
    expect(files(tree)).toHaveLength(1);
    const [file] = files(tree);
    expect((file.source_ref as { content_hash: string }).content_hash).toBe(H1);
    expect(sentAgainOf(promptNo(tree, 5).payload)).toEqual([{ node_id: file.id, at: 0 }]);
    expect((promptNo(tree, 5).payload as { uses?: unknown }).uses).toBeUndefined();
  });

  it("lands two files with the same name and other content as two files", () => {
    const tree = fiveSteps([sent("notes.md", H2)]);
    expect(files(tree)).toHaveLength(2);
    expect(sentAgainOf(promptNo(tree, 5).payload)).toEqual([]);
  });

  it("never matches by name alone: a file with no content hash is written again", () => {
    const tree = asTree(rowsOfGroups(groupRows({ buildId: "b", importId: "imp", model: null, from: 1, newId: ids(), prompts: [prompt(1, [sent("shot.png", null)]), prompt(2, [sent("shot.png", null)])] })));
    expect(files(tree)).toHaveLength(2);
  });

  it("links a file the build already held to it, with no row written", () => {
    const before = fiveSteps();
    const known = filesByHash(before as unknown as BuildNode[]);
    const groups = groupRows({ buildId: "b", importId: "imp2", model: null, from: 20, newId: () => "new", known, prompts: [prompt(1, [sent("renamed.md", H1)])] });
    expect(groups[0].files).toEqual([]);
    expect(sentAgainOf(groups[0].prompt.payload)).toEqual([{ node_id: files(before)[0].id, at: 0 }]);
  });
});

describe("SW-04a: drawing a link", () => {
  it("keeps the file Step 3's attachment and draws it in Step 5 as From Step 3, opening the original", () => {
    const tree = fiveSteps();
    const [file] = files(tree);
    expect(attachmentOwners(tree).get(file.id)).toBe(promptNo(tree, 3).id);
    const steps = buildSteps(tree);
    expect(steps).toHaveLength(5);
    expect(steps[2].attachments?.map((attachment) => [attachment.id, attachment.from])).toEqual([[file.id, undefined]]);
    // The link is the original File: its id opens the original.
    expect(steps[4].attachments?.map((attachment) => [attachment.id, attachment.from])).toEqual([[file.id, "3"]]);
  });

  it("puts a link in its place among the prompt's own attachments", () => {
    const tree = fiveSteps([sent("a.png", H2), sent("notes.md", H1)]);
    expect(buildSteps(tree)[4].attachments?.map((attachment) => [attachment.name, attachment.from ?? null])).toEqual([["a.png", null], ["notes.md", "3"]]);
  });

  it("draws From Step 3 in place of the size line", () => {
    render(createElement(AttachmentItem, { attachment: { id: "f", name: "notes.md", mediaId: null, size: 10, mime: null, kind: "text", from: "3" }, side: 56 }));
    expect(screen.getByText("From Step 3")).toBeTruthy();
    expect(screen.queryByText(/Not imported/)).toBeNull();
  });

  it("says in Copy where the file was first sent", () => {
    expect(attachBlock([{ name: "notes.md", from: "3" }], "before")).toBe("Attach this file first:\n1. notes.md (From Step 3)");
  });
});

describe("SW-04a: counted once", () => {
  it("is one row in Sources, sent with step 3 and sent again with step 5", () => {
    const tree = fiveSteps();
    const steps = buildSteps(tree);
    const rows = sourceFiles(tree as unknown as BuildNode[], [], steps);
    expect(rows.map((row) => [row.name, row.note])).toEqual([["notes.md", "sent with step 3 · sent again with step 5"]]);
  });

  it("is one file in the build's counts, and the export names it once, then as From Step 3", () => {
    const tree = fiveSteps();
    expect(tree.filter((node) => node.type === FILE_TYPE).length).toBe(1);
    const steps = buildSteps(tree);
    const list = new TextDecoder().decode(runtimeFolder(steps).entries.find((entry) => entry.path === "ATTACHMENTS.md")?.data);
    expect(list.match(/notes\.md/g)).toHaveLength(2);
    expect(list).toContain("1. notes.md\n");
    expect(list).toContain("1. notes.md (From Step 3)");
    expect(runtimeNeeds(steps)).toEqual([]);
  });
});

describe("SW-04a: a build made before this", () => {
  it("draws and counts a file held twice as before, and writes nothing", () => {
    const node = (id: string, type: string, payload: object, position: number) => ({ id, type, parent_id: null, position, payload, source_ref: null, children: [] }) as unknown as NodeTree;
    const tree = [
      node("p1", "prompt", { text: "One", uses: [{ kind: "file", node_id: "f1" }] }, 1),
      node("f1", "document", { title: "notes.md", attached: true }, 2),
      node("p2", "prompt", { text: "Two", uses: [{ kind: "file", node_id: "f2" }] }, 3),
      node("f2", "document", { title: "notes.md", attached: true }, 4),
    ];
    expect(filesByHash(tree as unknown as BuildNode[]).size).toBe(0);
    const steps = buildSteps(tree);
    expect(steps.map((step) => step.attachments?.map((attachment) => [attachment.id, attachment.from ?? null]))).toEqual([[["f1", null]], [["f2", null]]]);
    expect(sourceFiles(tree as unknown as BuildNode[], [], steps).map((row) => row.note)).toEqual(["sent with step 1", "sent with step 2"]);
  });
});
