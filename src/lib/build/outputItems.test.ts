// VW-03 Part 1: the outputs and their order, and which stage draws each.
import { describe, expect, it } from "vitest";

import type { BuildComment } from "@/lib/social/types";
import { N } from "../../../e2e/build-page/build";
import { ENGINE_NOW, OUTPUTS, viewerMedia, viewerNodes } from "../../../e2e/viewers/fixture-viewers";
import { inlineOf, markdownBlocksOf } from "./markdownBlocks";
import { nestNodes } from "./nodes";
import { outputItemsOf, outputStageOf, TEXT_STAGE_MAX_BYTES } from "./outputItems";
import { waveOf } from "./outputSource";
import type { BuildMedia, NodeTree } from "./types";

const tree = nestNodes(viewerNodes as never) as NodeTree[];
const media = viewerMedia as unknown as BuildMedia[];
const items = outputItemsOf(tree, media);
const comment = (extra: Partial<BuildComment>) => ({ id: "c1", nodeId: null, workKind: "output", mediaPath: "entries/a/b.png", mediaKind: "image", isHidden: false, deletedAt: null, ...extra }) as BuildComment;

describe("the build's outputs", () => {
  it("lists every made file in step order, and no code", () => {
    expect(items.map((item) => item.id)).toEqual([OUTPUTS.text.node, N[7], OUTPUTS.html.node, OUTPUTS.picture.node, OUTPUTS.document.node, OUTPUTS.audio.node, OUTPUTS.video.node]);
    expect(items.some((item) => item.id === ENGINE_NOW)).toBe(false);
  });

  it("knows each one's number, the step that made it, its size and its file", () => {
    const html = items.find((item) => item.id === OUTPUTS.html.node)!;
    expect(html).toMatchObject({ from: "step", name: "iht-desk-calculator.html", stage: "html", size: 96_000, words: "The artifact, as published", source: { bucket: "build-media", kind: "file" } });
    expect(html.number).toBe(`${html.step!.number}.${html.number!.split(".")[1]}`);
    expect(html.step!.id).toBe(N[17]);
  });

  it("gives a file with nothing stored its card, whatever it is called", () => {
    expect(items.find((item) => item.id === N[7])).toMatchObject({ name: "estates-clean.csv", stage: "file", source: null });
  });

  it("puts what no step is known to have made last", () => {
    const loose = viewerNodes.map((node) => (node.id === OUTPUTS.text.node ? { ...node, payload: { ...node.payload, made_by: "gone" } } : node));
    const list = outputItemsOf(nestNodes(loose as never) as NodeTree[], media);
    if (list.some((item) => item.id === OUTPUTS.text.node)) expect(list[list.length - 1]).toMatchObject({ id: OUTPUTS.text.node, step: null, number: null });
  });
});

describe("a comment's output", () => {
  it("stands after what its step made", () => {
    const list = outputItemsOf(tree, media, comment({ nodeId: N[17] }));
    const at = list.findIndex((item) => item.id === "c1");
    expect(list[at - 1].id).toBe(OUTPUTS.html.node);
    expect(list[at]).toMatchObject({ from: "comment", number: null, stage: "picture", ending: "png", step: { id: N[17] } });
  });
  it("is its step's when it is on a piece of the step", () => {
    expect(outputItemsOf(tree, media, comment({ nodeId: OUTPUTS.html.node })).find((item) => item.id === "c1")!.step!.id).toBe(N[17]);
  });
  it("is last with no step, and none when hidden, deleted or not an output", () => {
    expect(outputItemsOf(tree, media, comment({})).at(-1)!.id).toBe("c1");
    for (const gone of [{ isHidden: true }, { deletedAt: "2026-01-01" }, { workKind: "quote" as const }, { mediaPath: null }]) expect(outputItemsOf(tree, media, comment(gone))).toHaveLength(items.length);
  });
});

describe("the stage", () => {
  it.each([
    ["notes.md", "text/markdown", "text"], ["app.json", null, "text"], ["rows.csv", "text/csv", "text"],
    ["page.html", "text/plain", "html"], ["page.htm", null, "html"], ["x", "text/html; charset=utf-8", "html"],
    ["a.png", null, "picture"], ["a", "image/webp", "picture"],
    ["a.pdf", null, "document"], ["a.wav", null, "audio"], ["a", "audio/mpeg", "audio"], ["a.mp4", null, "video"],
    ["a.xlsx", null, "file"], ["a.zip", "application/zip", "file"], ["a.docx", null, "file"],
  ] as const)("%s (%s) is %s", (name, mime, stage) => expect(outputStageOf(name, mime)).toBe(stage));
  it("leaves a very long text to its download", () => expect(outputStageOf("log.txt", "text/plain", TEXT_STAGE_MAX_BYTES + 1)).toBe("file"));
});

describe("the words of a markdown file", () => {
  it("reads headings, a table, lists, code and quotes", () => {
    expect(markdownBlocksOf("# One **two**\n\n| a | b |\n| --- | --- |\n| 1 | `x` |\n| only |\n\n- p\n- q\n\n1. r\n\n```ts\n# not a heading\n```\n> said\n\nlast\nline").map((block) => block.kind)).toEqual(["heading", "table", "list", "list", "code", "quote", "paragraph"]);
    const [table] = markdownBlocksOf("| a | b |\n|---|---|\n| 1 |");
    expect(table).toEqual({ kind: "table", head: [[{ text: "a" }], [{ text: "b" }]], rows: [[[{ text: "1" }], []]] });
  });
  it("keeps HTML as words, and a link as its name", () => {
    expect(inlineOf("<img src=x onerror=alert(1)> [gov.uk](javascript:alert(1))").map((part) => part.text).join("")).toContain("<img src=x onerror=alert(1)> gov.uk");
  });
  it("closes a code block that never ends", () => expect(markdownBlocksOf("```\na")).toEqual([{ kind: "code", text: "a" }]));
});

describe("the waveform", () => {
  it("is each share's loudest moment against the loudest of all", () => expect(waveOf([0, 0.1, -0.5, 0.2, 0, 0.25], 3)).toEqual([0.2, 1, 0.5]));
  it("is flat for silence", () => expect(waveOf([0, 0, 0, 0], 2)).toEqual([0, 0]));
});
