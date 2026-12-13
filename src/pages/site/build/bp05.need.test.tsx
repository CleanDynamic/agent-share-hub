// BP-05: What you need grouped by kind, each row with its logo (README Decisions 9 and 10). The example build is
// e2e/build-page/build.ts, the build the BP pictures were made from.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import type { NeedRow } from "@/lib/build/readerSteps";
import { nestNodes } from "@/lib/build/nodes";
import { toolFor } from "@/lib/tools/registry";
import { markFor } from "@/lib/models/marks";

import { build, nodes } from "../../../../e2e/build-page/build";
import { NeedPanel } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { NeedIcon, needKinds, needLine, noteGroupOf, plainType } from "./needIcon";
import { readerViewOf } from "./readerView";

afterEach(cleanup);

const view = readerViewOf(build as never, nestNodes(nodes as never), new Map());
if (!view) throw new Error("the example build has no reader view");
const listed = view.need.filter((group) => group.key === "tools" || group.key === "files").flatMap((group) => group.rows);

describe("needKinds", () => {
  it("groups the example build as harnesses, models, tools, files, each headed by its count", () => {
    const groups = needKinds(listed);
    expect(groups.map((group) => group.name)).toEqual(["6 harnesses", "1 model", "1 tool", "4 files"]);
    expect(groups[0].rows.map((row) => row.title)).toEqual(["Gemini", "Claude", "Claude Code", "Cursor", "Codex", "ChatGPT"]);
  });
  it("leaves an empty kind out and puts Before you connect under the last group that is not files", () => {
    const groups = needKinds([{ title: "a.md", detail: "", kind: "file" }, { title: "Claude", detail: "", kind: "harness" }]);
    expect(groups.map((group) => group.name)).toEqual(["1 harness", "1 file"]);
    expect(noteGroupOf(groups)).toBe("harness");
    expect(noteGroupOf(needKinds(listed))).toBe("tool");
  });
});

describe("needLine", () => {
  it("says only what the group does not", () => {
    expect(needLine({ title: "Claude", detail: "Opus 5.5 and Sonnet 5.5 · steps 1 and 2", kind: "harness", model: "Opus 5.5 and Sonnet 5.5" })).toBe("Opus 5.5 and Sonnet 5.5");
    expect(needLine({ title: "Haiku 5.5", detail: "step 12", kind: "model" })).toBe("");
    expect(needLine({ title: "Microsoft 365", detail: "tool · step 3", kind: "tool", extra: "MCP server", mcp: true })).toBe("MCP server");
    expect(needLine({ title: "Stripe", detail: "tool · step 3", kind: "tool" })).toBe("");
    expect(needLine({ title: "a.md", detail: "Made in step 2 · used in steps 6 and 9", kind: "file" })).toBe("Made in step 2 · used in steps 6 and 9");
  });
  it("reads an Other parts kind as words and drops a line that repeats the name", () => {
    expect(plainType("system_prompt")).toBe("System prompt");
    expect(needLine({ title: "Desk voice", detail: "system_prompt", id: "x" })).toBe("System prompt");
    expect(needLine({ title: "Dataset", detail: "dataset", id: "x" })).toBe("");
    expect(needLine({ title: "When something happened", detail: "a calculation is saved · 1 agent at a time" })).toBe("a calculation is saved · 1 agent at a time");
  });
});

describe("NeedIcon", () => {
  const icon = (row: NeedRow) => {
    render(<NeedIcon row={row} />);
    const tile = screen.getByTestId("need-icon");
    cleanup();
    return tile;
  };
  const mark = (row: NeedRow) => icon(row).querySelector("[data-mark]")?.getAttribute("data-mark") ?? null;
  it("shows a harness's and a model's logo", () => {
    expect(mark({ title: "Claude Code", detail: "", kind: "harness", model: "Opus 5.5" })).toBe("claudecode-color");
    expect(mark({ title: "Haiku 5.5", detail: "", kind: "model" })).toBe("claude-color");
  });
  it("shows Microsoft's logo for Microsoft 365 and its apps, through the registry", () => {
    expect(mark({ title: "Microsoft 365", detail: "", kind: "tool", mcp: true })).toBe("microsoft-color");
    for (const name of ["Teams", "Outlook", "Excel", "SharePoint"]) expect(toolFor(name)?.id, name).toBe("microsoft-365");
    expect(markFor({ tool: "GitHub" })).toBe("github");
    expect(markFor({ tool: "Cloudflare" })).toBe("cloudflare-color");
  });
  it("shows the MCP mark for an MCP server with no brand, and a letter for a tool with no logo", () => {
    expect(mark({ title: "Desk ledger", detail: "", kind: "tool", mcp: true })).toBe("mcp");
    const tile = icon({ title: "stripe", detail: "", kind: "tool" });
    expect(tile.querySelector("[data-mark]")).toBeNull();
    expect(tile.textContent).toBe("S");
  });
  it("shows a file glyph for a file and a picture glyph for a picture", () => {
    const file = icon({ title: "iht-rules-2026-27.md", detail: "", kind: "file" }).innerHTML;
    const picture = icon({ title: "waterfall-style-3.png", detail: "", kind: "file" }).innerHTML;
    expect(file).not.toBe(picture);
    expect(icon({ title: "a.md", detail: "", kind: "file" }).querySelector("svg")).not.toBeNull();
  });
});

describe("NeedPanel", () => {
  it("draws the group heads in order, a logo tile on every row, and Before you connect under the tools", () => {
    render(
      <MemoryRouter>
        <NeedPanel view={view as unknown as BuildStepsView} onOpenOther={() => {}} />
      </MemoryRouter>,
    );
    const kinds = screen.getAllByTestId("need-kind");
    expect(kinds.map((kind) => kind.getAttribute("aria-label"))).toEqual(["6 harnesses", "1 model", "1 tool", "4 files"]);
    expect(within(kinds[2]).getByTestId("need-note").textContent).toMatch(/^Before you connect/);
    for (const kind of kinds) for (const row of within(kind).getAllByTestId("need-row")) expect(within(row).getByTestId("need-icon")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "What you need" })).toBeTruthy();
  });
});
