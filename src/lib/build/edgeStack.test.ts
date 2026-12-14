import { describe, expect, it } from "vitest";

import { TAB_HEIGHT, TAB_OUTSIDE, TAB_STEP, tabRows, tabsReach, type EdgeTab } from "./edgeStack";

const tabs = (n: number): EdgeTab[] => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, name: `file-${i + 1}.md`, note: `Step ${i + 1}`, open: `s${i + 1}` }));
const names = (rows: EdgeTab[][]) => rows.map((row) => row.map((tab) => tab.name));

describe("edgeStack", () => {
  it("overlaps each further row by 3px", () => {
    expect(TAB_HEIGHT - TAB_STEP).toBe(3);
    expect(TAB_OUTSIDE).toBe(6);
  });

  it("puts one tab in one row", () => {
    expect(names(tabRows(tabs(1)))).toEqual([["file-1.md"]]);
    expect(tabsReach(1)).toBe(6);
  });

  it("puts three side by side", () => {
    expect(tabRows(tabs(3))).toHaveLength(1);
    expect(tabsReach(3)).toBe(6);
  });

  it("stacks a fourth in a second row, the row on the border first", () => {
    expect(names(tabRows(tabs(4)))).toEqual([["file-1.md", "file-2.md", "file-3.md"], ["file-4.md"]]);
    expect(tabsReach(4)).toBe(6 + 13);
  });

  it("fills three rows with nine", () => {
    const rows = tabRows(tabs(9));
    expect(rows.map((row) => row.length)).toEqual([3, 3, 3]);
    expect(rows[2][2].name).toBe("file-9.md");
    expect(tabsReach(9)).toBe(6 + 2 * 13);
  });

  it("ends the last row with +n more past nine, its title listing the rest", () => {
    const rows = tabRows(tabs(12));
    expect(rows.map((row) => row.length)).toEqual([3, 3, 3]);
    const more = rows[2][2];
    expect(more.name).toBe("+4 more");
    expect(more.title).toBe("file-9.md, Step 9\nfile-10.md, Step 10\nfile-11.md, Step 11\nfile-12.md, Step 12");
    expect(more.open).toBe("s9");
    expect(tabsReach(12)).toBe(6 + 2 * 13);
  });

  it("reaches nowhere with no tabs", () => expect(tabsReach(0)).toBe(0));
});
