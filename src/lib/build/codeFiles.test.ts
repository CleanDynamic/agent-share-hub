// VW-05 Part 1: the files, the earlier version each is shown against, the lines and the counts.
import { describe, expect, it } from "vitest";

import { N } from "../../../e2e/build-page/build";
import { ENGINE_BEFORE, ENGINE_NOW, viewerNodes } from "../../../e2e/viewers/fixture-viewers";
import { codeFilesOf, codeRowsOf, lineCountOf } from "./codeFiles";
import { diffCounts } from "./lineDiff";
import { nestNodes } from "./nodes";
import type { NodeTree } from "./types";

type Change = Record<string, Record<string, unknown>>;
const treeOf = (change: Change = {}) => nestNodes(viewerNodes.map((node) => (change[node.id] ? { ...node, payload: { ...node.payload, ...change[node.id] } } : node)) as never) as NodeTree[];
const filesOf = (change: Change = {}, openId?: string) => codeFilesOf(treeOf(change), openId);
const engine = (change: Change = {}, openId?: string) => filesOf(change, openId).find((file) => file.name === "src/engine/iht.ts")!;

describe("the files", () => {
  it("are one each, in step order, on the newest version", () => {
    expect(filesOf().map((file) => [file.name, file.id])).toEqual([
      ["src/engine/iht.ts", ENGINE_NOW],
      ["tests/edge-cases.test.ts", N[14]],
      ["src/engine/gifts.ts", N[16]],
    ]);
  });
  it("open on an earlier version when that is the one pressed", () => {
    expect(engine({}, ENGINE_BEFORE)).toMatchObject({ id: ENGINE_BEFORE, change: null, changedBy: null });
    expect(filesOf({}, ENGINE_BEFORE)).toHaveLength(3);
  });
});

describe("the earlier version", () => {
  it("is the one the code names", () => {
    const file = engine();
    expect(file.step!.id).toBe(N[13]);
    expect(file.change!.from!.id).toBe(N[9]);
    expect(file.madeBy!.id).toBe(N[9]);
    expect(file.changedBy!.id).toBe(N[13]);
    expect(diffCounts(file.change!.diff)).toBe("+2 −2");
  });
  it("is an earlier step's of the same name when it names none", () => {
    const file = engine({ [ENGINE_NOW]: { based_on: undefined } });
    expect(file).toMatchObject({ id: ENGINE_NOW });
    expect(file.change!.from!.id).toBe(N[9]);
    expect(diffCounts(file.change!.diff)).toBe("+2 −2");
  });
  it("is none for a file only one step made", () => {
    const gifts = filesOf().find((file) => file.id === N[16])!;
    expect(gifts).toMatchObject({ change: null, changedBy: null });
    expect(gifts.madeBy!.id).toBe(N[15]);
    expect(gifts.lines).toBe(lineCountOf(gifts.source));
  });
});

describe("the lines", () => {
  it("number the file's own lines, and none on a line taken out", () => {
    const file = engine();
    const rows = codeRowsOf(file);
    const now = rows.filter((row) => row.kind !== "remove");
    expect(now.map((row) => row.number)).toEqual(now.map((_, at) => at + 1));
    expect(now).toHaveLength(file.lines);
    expect(now.map((row) => row.text).join("\n")).toBe(file.source.replace(/\n$/, ""));
    expect(rows.filter((row) => row.kind === "remove").map((row) => row.number)).toEqual([null, null]);
  });
  it("are counted without the empty one after the last break", () => {
    expect(["", "a", "a\n", "a\r\nb\r\n", "a\n\n"].map(lineCountOf)).toEqual([0, 1, 1, 2, 2]);
  });
});

describe("code that is not shared", () => {
  it("says so, with no lines and no change", () => {
    const file = filesOf({ [N[16]]: { shared: "none", source: "SECRET" } }).find((one) => one.id === N[16])!;
    if (!file.notShared) throw new Error("not read as not shared");
    expect(file).toMatchObject({ source: "", lines: 0, change: null });
  });
  it("gives nothing away through the version made from it", () => {
    expect(engine({ [ENGINE_BEFORE]: { shared: "none" } }).change).toBeNull();
  });
});
