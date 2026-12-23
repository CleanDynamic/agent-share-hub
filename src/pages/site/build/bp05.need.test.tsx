// BP-05: What you need grouped by kind, each row with its logo (README Decisions 9 and 10). The example build is
// e2e/build-page/build.ts, the build the BP pictures were made from.

import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import type { NeedRow } from "@/lib/build/readerSteps";
import { nestNodes } from "@/lib/build/nodes";
import { existsSync } from "node:fs";

import { ModelMark } from "@/components/brand/ModelMark";
import { LOGO_KEYS, toolFor } from "@/lib/tools/registry";
import { markFor } from "@/lib/models/marks";
import { MODEL_VERSIONS } from "@/lib/models/registry";

import { build, nodes } from "../../../../e2e/build-page/build";
import { NeedPanel } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { NeedIcon, NeedName, needKinds, needLine, noteGroupOf, plainType } from "./needIcon";
import { readerViewOf } from "./readerView";

afterEach(cleanup);

const view = readerViewOf(build as never, nestNodes(nodes as never), new Map());
if (!view) throw new Error("the example build has no reader view");
const listed = view.need.filter((group) => group.key === "tools" || group.key === "files").flatMap((group) => group.rows);

describe("needKinds", () => {
  it("groups the example build as harnesses, models, tools, files, each headed by its count", () => {
    const groups = needKinds(listed);
    expect(groups.map((group) => group.name)).toEqual(["6 harnesses", "1 model", "1 tool", "7 files"]);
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
  it("RT-08: marks how a tool was connected after its name, and never in place of its logo; a tool with no logo keeps its letter", () => {
    expect(mark({ title: "GitHub", detail: "", kind: "tool", mcp: true, connection: "mcp" })).toBe("github");
    const ledger = icon({ title: "Desk ledger", detail: "", kind: "tool", mcp: true, connection: "mcp" });
    expect(ledger.querySelector("[data-mark]")).toBeNull();
    expect(ledger.textContent).toBe("D");
    expect(render(<NeedName row={{ title: "Desk ledger", connection: "mcp" }} />).container.textContent).toBe("Desk ledgerMCP");
    /* LG-02: Stripe has its logo now; Gamma is still missing in logos.csv. */
    const tile = icon({ title: "gamma", detail: "", kind: "tool" });
    expect(tile.querySelector("[data-mark]")).toBeNull();
    expect(tile.textContent).toBe("G");
  });
  it("looks a prerequisite up as a tool: Vercel, an account, shows Vercel's logo; an unknown one keeps its letter", () => {
    expect(mark({ title: "Vercel", detail: "an account" })).toBe("vercel");
    expect(mark({ title: "Gmail", detail: "an account" })).toBe("google-gmail");
    const tile = icon({ title: "A paper notebook", detail: "prerequisite" });
    expect(tile.querySelector("[data-mark]")).toBeNull();
    expect(tile.textContent).toBe("A");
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
    expect(kinds.map((kind) => kind.getAttribute("aria-label"))).toEqual(["6 harnesses", "1 model", "1 tool", "7 files"]);
    expect(within(kinds[2]).getByTestId("need-note").textContent).toMatch(/^Before you connect/);
    for (const kind of kinds) for (const row of within(kind).getAllByTestId("need-row")) expect(within(row).getByTestId("need-icon")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "What you need" })).toBeTruthy();
  });
});

describe("the logos the pack has (BP-05, README Decision 10)", () => {
  it("ships a file for every key, and ModelMark draws each one", () => {
    for (const key of LOGO_KEYS) {
      if (key === "mail") continue;
      /* LG-01: a one-colour file in `tool-logos/` is named `<key>-mono.svg`. */
      const file = [`node_modules/@lobehub/icons-static-svg/icons/${key}.svg`, `src/assets/tool-logos/${key}.svg`, `src/assets/tool-logos/${key}-mono.svg`].find((path) => existsSync(path));
      expect(file, key).toBeDefined();
      const { container } = render(<ModelMark mark={key} size={20} />);
      expect(container.querySelector(`[data-mark="${key}"]`), key).not.toBeNull();
      cleanup();
    }
  });
  it("gives each named tool its logo", () => {
    const tools: Record<string, string> = {
      Ollama: "ollama", "LM Studio": "lmstudio", LangGraph: "langgraph-color", LangSmith: "langsmith-color", CrewAI: "crewai-color",
      vLLM: "vllm-color", Langfuse: "langfuse-color", Obsidian: "obsidian-color", OpenRouter: "openrouter-color", GitHub: "github", Cloudflare: "cloudflare-color", "Microsoft 365": "microsoft-color",
    };
    for (const [name, key] of Object.entries(tools)) expect(markFor({ tool: name }), name).toBe(key);
  });
  it("gives each lab's model its product mark and the lab its own mark", () => {
    const models: Record<string, string> = { "Kimi K3": "kimi-color", "GLM 5.3": "zai", "Nemotron 3 Ultra": "nvidia-color", "Seedance 2.5": "bytedance-color", "Qwen2.5": "alibaba-color", "Flux 2": "flux", "Ideogram 4.5": "ideogram" };
    for (const [name, key] of Object.entries(models)) expect(markFor({ model: name }), name).toBe(key);
    const labs: Record<string, string> = { Moonshot: "moonshot", "Z.ai": "zai", NVIDIA: "nvidia-color", ByteDance: "bytedance-color", Alibaba: "alibaba-color", MiniMax: "minimax-color", "Black Forest Labs": "bfl", Ideogram: "ideogram" };
    for (const [lab, key] of Object.entries(labs)) expect(markFor({ lab }), lab).toBe(key);
  });
  it("never borrows another product's logo: Deep Agents shows LangChain's, a GLM model shows Z.ai, every MiniMax model shows MiniMax", () => {
    /* LG-02: Deep Agents takes its maker's mark (logos.csv). */
    expect(toolFor("LangChain Deep Agents")?.logo).toBe("langchain-color");
    expect(markFor({ tool: "LangChain Deep Agents" })).toBe("langchain-color");
    expect(markFor({ model: "GLM 5.3" })).toBe("zai");
    expect(markFor({ model: "Hailuo 2.3" })).toBe("minimax-color");
    const minimax = MODEL_VERSIONS.filter((version) => version.lab === "MiniMax");
    expect(minimax.length).toBeGreaterThan(0);
    for (const version of minimax) expect(markFor({ model: version.name }), version.name).toBe("minimax-color");
    expect(LOGO_KEYS).not.toContain("chatglm-color");
    expect(LOGO_KEYS).not.toContain("hailuo-color");
  });
  it("leaves the tools logos.csv marks missing on their name alone", () => {
    /* LG-02: TypeSafe, Muse Code and Stripe take their logos; these rows are still missing. */
    for (const name of ["Character.AI", "Base44", "Gamma", "Letta"]) expect(markFor({ tool: name }), name).toBeNull();
    const tile = (() => {
      render(<NeedIcon row={{ title: "Letta", detail: "", kind: "tool" }} />);
      return screen.getByTestId("need-icon");
    })();
    expect(tile.querySelector("[data-mark]")).toBeNull();
    expect(tile.textContent).toBe("L");
  });
});
