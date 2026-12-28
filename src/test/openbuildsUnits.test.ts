// RE-05: the plugin's `units` lists everything there is to read in a finished project, so nothing is skipped in silence, and opens
// nothing that holds keys. The three sample projects, and a folder made here with everything it has to leave out.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import * as limits from "../../supabase/functions/_shared/breakdown/limits.ts";
import { SET_ASIDE_REASONS, UNIT_KINDS } from "../../supabase/functions/_shared/breakdown/types.ts";
import * as plugin from "../../integrations/openbuilds-plugin/skills/openbuilds/scripts/openbuilds-local.mjs";

const REPO = join(__dirname, "..", "..");
const SAMPLES = join(REPO, "e2e", "connector", "fixtures", "from-output");
const SCRIPT = join(REPO, "integrations/openbuilds-plugin/skills/openbuilds/scripts/openbuilds-local.mjs");
/** Built here so no scanner reads this file as holding one. */
const KEY = `ghp_${"a1B2c3D4e5".repeat(4)}`;

interface Unit { key: string; area: string; kind: string; name: string; sha256: string | null; size?: number; state?: string; reason?: string; what?: string; change?: string }
interface List {
  files: number; inside: number; areas: { area: string; units: number }[]; units: Unit[]; gone: { key: string; name: string }[]; since: string | null;
  left_out: Record<string, { files: number; folders: number; names: string[] }>; secrets: { name: string; findings: { kind: string; count: number }[] }[];
  sessions: { id: string }[]; bounds: string[];
}
const units = (repo: string): List => plugin.listUnits({ repo }) as List;

const saved = { HOME: process.env.HOME, TMPDIR: process.env.TMPDIR };
let work: string;
let home: string;
let made: string;
const put = (root: string, name: string, text: string | Uint8Array) => {
  mkdirSync(dirname(join(root, name)), { recursive: true });
  writeFileSync(join(root, name), text);
};
const filesIn = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name))).sort();

beforeAll(() => {
  work = realpathSync(mkdtempSync(join(tmpdir(), "openbuilds-units-")));
  home = join(work, "home");
  made = join(home, "shop");
  mkdirSync(join(work, "tmp"));
  put(work, "outside/private.txt", "not part of the project");

  put(made, ".gitignore", "# made\n*.log\n!keep.log\n/notes/\ncache/\ndocs/**/draft-?.md\n");
  put(made, "package.json", "{}");
  put(made, "package-lock.json", "{}");
  put(made, "src/a.ts", "export const a = 1;\n");
  put(made, "src/build/plan.ts", "export {};\n");
  put(made, "src/.gitignore", "local.ts\n");
  put(made, "src/local.ts", "x");
  put(made, "src/held.ts", `const token = "${KEY}";\n`);
  put(made, "run.log", "x");
  put(made, "keep.log", "kept");
  put(made, "notes/a.md", "x");
  put(made, "src/notes/a.md", "not the one at the top");
  put(made, "src/cache/x.txt", "x");
  put(made, "docs/x/y/draft-1.md", "x");
  put(made, "docs/x/y/draft-10.md", "x");
  put(made, "node_modules/lib/index.js", "x");
  put(made, "dist/index.js", "x");
  put(made, ".git/HEAD", "x");
  put(made, ".env", `SHOP_KEY=${KEY}`);
  put(made, "src/.env.local", "x");
  put(made, "certs/server.pem", "x");
  put(made, ".env.example", "SHOP_KEY=\n");
  put(made, "logo.png", new Uint8Array([137, 80, 78, 71, 0, 1]));
  put(made, "font.woff2", new Uint8Array([119, 79, 70, 50, 0, 1]));
  put(made, ".claude/agents/buyer.md", "---\nname: buyer\n---\nBuy.");
  put(made, ".claude/commands/restock.md", "Restock.");
  put(made, ".claude/hooks.json", JSON.stringify({ hooks: { PreToolUse: [], Stop: [] } }));
  put(made, ".mcp.json", JSON.stringify({ mcpServers: { stock: { command: "x", env: { SHOP_KEY: KEY } } } }));
  put(made, ".codex/config.toml", 'model = "x"\n[mcp_servers.till]\ncommand = "x"\n[mcp_servers.till.env]\nA = "b"\n');
  put(made, "skills/count/SKILL.md", "---\nname: count\n---\n");
  put(made, "prompts/order.md", "Write the order.");
  put(made, "graph.json", JSON.stringify({ 3: { class_type: "KSampler", inputs: {} }, 4: { class_type: "SaveImage", inputs: {}, _meta: { title: "Save" } } }));
  put(made, "look.ipynb", JSON.stringify({ cells: [{ cell_type: "markdown", source: "a" }, { cell_type: "code", id: "c2", source: "b" }] }));
  put(made, "a file (1).txt", "x");
  symlinkSync(join(work, "outside"), join(made, "linked"));
  symlinkSync(join(made, "src/a.ts"), join(made, "same.ts"));

  const log = (cwd: string, text: string) => `${JSON.stringify({ type: "user", cwd, timestamp: "2026-12-20T10:00:00Z", message: { content: text } })}\n`;
  put(home, ".claude/projects/p/in-shop.jsonl", log(join(made, "src"), "Make the shop"));
  put(home, ".claude/projects/q/elsewhere.jsonl", log(`${made}-other`, "Another"));
});
beforeEach(() => {
  process.env.HOME = home;
  // Where the last list is remembered.
  process.env.TMPDIR = join(work, "tmp");
  rmSync(join(work, "tmp", "openbuilds"), { recursive: true, force: true });
});
afterAll(() => {
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  rmSync(work, { recursive: true, force: true });
});

describe("units on the three samples", () => {
  for (const sample of ["invoice-tool", "inbox-workflow", "brief-writer"]) {
    it(`${sample}: every file is a unit, once, with its hash`, () => {
      const root = join(SAMPLES, sample, "project");
      const list = units(root);
      expect(list.units.filter((u) => u.size !== undefined).map((u) => u.name).sort()).toEqual(filesIn(root));
      expect(list.left_out).toEqual({});
      expect(new Set(list.units.map((u) => u.key)).size).toBe(list.units.length);
      expect(list.units.every((u) => /^[0-9a-f]{64}$/.test(u.sha256 ?? ""))).toBe(true);
    });

    it(`${sample}: the planted secret is named by kind, never by value`, () => {
      const root = join(SAMPLES, sample, "project");
      const planted = JSON.parse(readFileSync(join(SAMPLES, sample, "planted.json"), "utf8")) as { must_not_appear: { kind: string; value?: string }[] };
      const values = planted.must_not_appear.filter((one) => one.kind === "secret").map((one) => one.value!);
      expect(values.length).toBeGreaterThan(0);
      const list = units(root);
      expect(list.secrets.length).toBeGreaterThan(0);
      const out = JSON.stringify(list) + plugin.main(["units", "--repo", root]).text;
      for (const value of values) expect(out.includes(value)).toBe(false);
    });
  }

  it("a workflow's nodes are units beside its file", () => {
    const root = join(SAMPLES, "inbox-workflow", "project");
    const { nodes } = JSON.parse(readFileSync(join(root, "workflow.json"), "utf8")) as { nodes: { name: string }[] };
    expect(units(root).units.filter((u) => u.kind === "node").map((u) => u.name)).toEqual(nodes.map((n) => `workflow.json · ${n.name}`));
  });
});

describe("units on a folder with everything in it", () => {
  const names = (list: List) => list.units.map((u) => u.name);

  it("accounts for every file: listed, or left out and counted by why", () => {
    const list = units(made);
    const files = list.units.filter((u) => u.size !== undefined).map((u) => u.name).sort();
    expect(files).toEqual([
      ".claude/agents/buyer.md", ".claude/commands/restock.md", ".claude/hooks.json", ".codex/config.toml", ".env.example", ".gitignore", ".mcp.json",
      "a file (1).txt", "docs/x/y/draft-10.md", "font.woff2", "graph.json", "keep.log", "logo.png", "look.ipynb", "package-lock.json", "package.json",
      "prompts/order.md", "skills/count/SKILL.md", "src/.gitignore", "src/a.ts", "src/build/plan.ts", "src/held.ts", "src/notes/a.md",
    ].sort());
    expect(list.left_out).toEqual({
      ignored: { files: 3, folders: 2, names: ["docs/x/y/draft-1.md", "notes/", "run.log", "src/cache/", "src/local.ts"] },
      dependency: { files: 0, folders: 1, names: ["node_modules/"] },
      build: { files: 0, folders: 1, names: ["dist/"] },
      history: { files: 0, folders: 1, names: [".git/"] },
      keys: { files: 3, folders: 0, names: [".env", "certs/server.pem", "src/.env.local"] },
      link_out: { files: 1, folders: 0, names: ["linked"] },
      link: { files: 1, folders: 0, names: ["same.ts"] },
    });
  });

  it("never opens a file that holds keys, and says where a key is written without saying it", () => {
    const list = units(made);
    expect(list.secrets.map((s) => s.name).sort()).toEqual([".mcp.json", "src/held.ts"]);
    expect(list.secrets.find((s) => s.name === "src/held.ts")!.findings).toEqual([{ kind: "github_token", count: 1 }]);
    expect(JSON.stringify(list)).not.toContain(KEY);
    expect(names(list).some((n) => /(^|\/)\.env(\.local)?$/.test(n))).toBe(false);
  });

  it("refuses a link that leads out, and a folder that is everything they have", () => {
    expect(JSON.stringify(units(made).units)).not.toContain("private.txt");
    expect(() => units(home)).toThrow(/not one project/);
    expect(() => units(join(made, "nowhere"))).toThrow(/is not a folder/);
  });

  it("lists nodes, cells, servers and hooks by name, and knows an agent, skill, command and prompt", () => {
    const list = units(made);
    expect(list.units.filter((u) => u.size === undefined).map((u) => [u.kind, u.name])).toEqual([
      ["other", ".claude/hooks.json · Hook on PreToolUse"], ["other", ".claude/hooks.json · Hook on Stop"],
      ["other", ".codex/config.toml · MCP server till"], ["other", ".mcp.json · MCP server stock"],
      ["node", "graph.json · KSampler (3)"], ["node", "graph.json · Save (4)"],
      ["section", "look.ipynb · Cell 1, markdown"], ["section", "look.ipynb · Cell 2, code"],
    ]);
    const what = Object.fromEntries(list.units.filter((u) => u.what && u.size !== undefined).map((u) => [u.name, u.what]));
    expect(what).toEqual({ ".claude/agents/buyer.md": "agent", ".claude/commands/restock.md": "command", "skills/count/SKILL.md": "skill", "prompts/order.md": "prompt" });
  });

  it("suggests setting aside a lock file and a font, never a picture", () => {
    const aside = units(made).units.filter((u) => u.state).map((u) => [u.name, u.state, u.reason]);
    expect(aside).toEqual([["font.woff2", "set_aside", "binary"], ["package-lock.json", "set_aside", "generated"]]);
  });

  it("names the past sessions of this folder and no other, and never as units", () => {
    const list = units(made);
    expect(list.sessions.map((s) => s.id)).toEqual(["in-shop"]);
    expect(list.units.some((u) => u.kind === "session")).toBe(false);
  });

  it("run again, says what is new, changed and gone, and says the same on every page", () => {
    expect(units(made).since).toBeNull();
    expect(units(made).units.some((u) => u.change)).toBe(false);
    put(made, "src/a.ts", "export const a = 2;\n");
    put(made, "src/new.ts", "x");
    rmSync(join(made, "keep.log"));
    try {
      for (let run = 0; run < 2; run++) {
        const list = units(made);
        expect(list.units.filter((u) => u.change).map((u) => [u.name, u.change])).toEqual([["src/a.ts", "changed"], ["src/new.ts", "new"]]);
        expect(list.gone).toEqual([{ key: "keep.log", name: "keep.log" }]);
        expect(list.since).not.toBeNull();
      }
      expect(JSON.parse(plugin.main(["units", "--repo", made, "--page", "1", "--changed"]).text).units).toHaveLength(2);
    } finally {
      put(made, "src/a.ts", "export const a = 1;\n");
      rmSync(join(made, "src/new.ts"));
      put(made, "keep.log", "kept");
    }
  });

  it("writes nothing in the project, and remembers names and hashes only, for this person alone", () => {
    const before = filesIn(made);
    units(made);
    expect(filesIn(made)).toEqual(before);
    const [file, ...more] = filesIn(join(work, "tmp"));
    expect(more).toEqual([]);
    expect(statSync(join(work, "tmp", file)).mode & 0o077).toBe(0);
    expect(readFileSync(join(work, "tmp", file), "utf8")).not.toContain(KEY);
  });
});

describe("units against the connector", () => {
  const big = () => {
    const root = join(work, "big");
    if (!readdirSync(work).includes("big")) for (let i = 0; i < 320; i++) put(root, `${["app/shop", "app/till", "app/till/print", "server", "docs", "one"][i % 6]}/file-${i}.ts`, `${i}`);
    return root;
  };

  it("prints pages openbuilds_record_findings takes as they are", () => {
    for (const root of [made, big()]) {
      const first = JSON.parse(plugin.main(["units", "--repo", root, "--page", "1"]).text) as { pages: number; units: Unit[] };
      const all = [...first.units];
      for (let page = 2; page <= first.pages; page++) all.push(...JSON.parse(plugin.main(["units", "--repo", root, "--page", String(page)]).text).units);
      expect(all).toHaveLength(units(root).units.length);
      for (const unit of all) {
        expect(unit.key).toMatch(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/);
        expect(UNIT_KINDS).toContain(unit.kind);
        expect(unit.name.length).toBeLessThanOrEqual(limits.MAX_UNIT_NAME_CHARS);
        expect(unit.area.length).toBeLessThanOrEqual(limits.MAX_AREA_CHARS);
        if (unit.reason) expect(SET_ASIDE_REASONS).toContain(unit.reason);
        expect(Object.keys(unit).every((k) => ["key", "area", "kind", "name", "sha256", "state", "reason"].includes(k))).toBe(true);
      }
      expect(first.units.length).toBeLessThanOrEqual(limits.MAX_FINDINGS_PER_CALL);
    }
    expect(() => plugin.main(["units", "--repo", made, "--page", "99"])).toThrow(/--page is a number/);
  });

  it("a small project is one area, and a big one at most ten", () => {
    expect(units(made).areas.map((a) => a.area)).toEqual(["project"]);
    const { areas } = units(big());
    expect(areas.length).toBeGreaterThan(3);
    expect(areas.length).toBeLessThanOrEqual(10);
    expect(areas.map((a) => a.area)).toContain("app/till");
    expect(areas.reduce((n, a) => n + a.units, 0)).toBe(320);
  });

  it("carries the breakdown's own limits", () => {
    const source = readFileSync(SCRIPT, "utf8");
    for (const name of ["MAX_BREAKDOWN_UNITS", "MAX_UNIT_NAME_CHARS", "MAX_AREA_CHARS"] as const) {
      const value = new RegExp(`^const ${name} = ([\\d_]+);`, "m").exec(source)![1].replace(/_/g, "");
      expect(Number(value), name).toBe(limits[name]);
    }
  });
});

describe(".gitignore, as git reads it", () => {
  const says = (text: string, path: string) => {
    const root = mkdtempSync(join(work, "ignore-"));
    put(root, ".gitignore", text);
    put(root, path, "x");
    return !units(root).units.some((u) => u.name === path);
  };
  for (const [text, path, wanted] of [
    ["*.txt", "a/b.txt", true], ["/b.txt", "a/b.txt", false], ["a/*.txt", "a/b.txt", true], ["a/*.txt", "a/c/b.txt", false],
    ["a/**/b.txt", "a/b.txt", true], ["a/**/b.txt", "a/c/d/b.txt", true], ["**/x", "a/x/b.txt", true], ["a/**", "a/c/b.txt", true],
    ["b", "a/b/c.txt", true], ["b/", "a/b", false], ["[ab].txt", "a.txt", true], ["[!ab].txt", "a.txt", false], ["\\#a", "#a", true],
    ["*.txt\n!b.txt", "b.txt", false], ["a/\n!a/b.txt", "a/b.txt", true], ["a.txt  ", "a.txt", true], ["f?o", "f/o", false],
  ] as const) {
    it(`${JSON.stringify(text)} ${wanted ? "leaves out" : "keeps"} ${path}`, () => expect(says(text, path)).toBe(wanted));
  }
});
