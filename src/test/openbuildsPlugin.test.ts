// MC-10: the OpenBuilds plugin for coding tools. The script lists and bundles synthetic sessions for each harness, removes
// every secret in them with a copy of the server's scanner that must match the server on every shared case, and never
// bundles a file from outside the chosen session.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { redactSecrets as serverRedact } from "../../supabase/functions/_shared/redact/index.ts";
import { findSecretSpans as serverFind, SECRET_KINDS as SERVER_KINDS } from "../../supabase/functions/_shared/secrets/kinds.ts";
import { entryText, MAX_BUNDLE_ENTRIES, readBundleDocument } from "../../supabase/functions/_shared/intake/bundle.ts";
import { fileOfBundle } from "../../supabase/functions/_shared/intake/reader.ts";
import { intakeRegistry } from "../../supabase/functions/_shared/intake/readers/index.ts";
import { CHUNK_SIZE_CHARS, MAX_CHUNK_CHARS, MAX_TOTAL_CHARS } from "../../supabase/functions/mcp/constants.ts";
import { scriptWithCopy } from "../../integrations/openbuilds-plugin/build.mjs";
import * as plugin from "../../integrations/openbuilds-plugin/skills/openbuilds/scripts/openbuilds-local.mjs";
import { CASES, expectedTally, IDS, makeHome, PROMPTS } from "./fixtures/pluginHomes";

const PLUGIN = join(__dirname, "..", "..", "integrations", "openbuilds-plugin");
const SCRIPT = join(PLUGIN, "skills", "openbuilds", "scripts", "openbuilds-local.mjs");

let home: string;
let outsideFile: string;
const saved = { HOME: process.env.HOME, CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR, CODEX_HOME: process.env.CODEX_HOME };

beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "openbuilds-plugin-"));
  ({ outsideFile } = makeHome(home));
});

beforeEach(() => {
  process.env.HOME = home;
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.CODEX_HOME;
});

afterAll(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  rmSync(home, { recursive: true, force: true });
});

/** Every file under a folder, as paths relative to it. */
function filesIn(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p));
    }
  };
  walk(dir);
  return out.sort();
}

/**
 * Secrets the server's finder still sees in a written file. JSON is decoded first, values read with their keys and
 * JSON inside a string decoded too, the way the server will read it; other text is read as it is.
 */
function secretsLeft(path: string, text: string): number {
  const tree = (v: unknown, key: string | null): number => {
    if (typeof v === "string") {
      const t = v.trimStart();
      if (t.startsWith("{") || t.startsWith("[")) {
        try {
          return tree(JSON.parse(v), key);
        } catch {
          // a string, not JSON
        }
      }
      const lead = key ? `${key}=` : "";
      return serverFind(lead + v).filter((s) => s.end > lead.length).length;
    }
    if (Array.isArray(v)) return v.reduce((n: number, x) => n + tree(x, key), 0);
    if (v && typeof v === "object") return Object.entries(v).reduce((n, [k, x]) => n + serverFind(k).length + tree(x, k), 0);
    return 0;
  };
  const decoded = (t: string): number => {
    try {
      return tree(JSON.parse(t), null);
    } catch {
      return serverFind(t).length;
    }
  };
  if (path.endsWith(".jsonl")) return text.split("\n").filter((l) => l.trim()).reduce((n, l) => n + decoded(l), 0);
  if (path.endsWith(".json")) return decoded(text);
  return serverFind(text).length;
}

const tallyOf = (findings: Array<{ kind: string; count: number }>) => new Map(findings.map((f) => [f.kind, f.count]));

/** The tally the server's own redactor makes of the same cases, `times` over. */
function times(tally: Map<string, number>, n: number) {
  return new Map([...tally].map(([k, v]) => [k, v * n]));
}

describe("the scanner copy", () => {
  it("is what build.mjs writes from the server's files", () => {
    const { current, next } = scriptWithCopy();
    expect(current === next, "Run node integrations/openbuilds-plugin/build.mjs").toBe(true);
  });

  it("carries the connector's chunk size and ceiling", () => {
    expect(plugin.scanner.CHUNK_SIZE_CHARS).toBe(CHUNK_SIZE_CHARS);
    expect(plugin.scanner.MAX_CHUNK_CHARS).toBe(MAX_CHUNK_CHARS);
    expect(plugin.scanner.MAX_TOTAL_CHARS).toBe(MAX_TOTAL_CHARS);
  });

  it("has the server's kinds, in the server's order", () => {
    expect(plugin.scanner.SECRET_KINDS.map((k: { id: string }) => k.id)).toEqual(SERVER_KINDS.map((k) => k.id));
  });

  for (const c of CASES) {
    it(`matches the server on: ${c.name}`, () => {
      expect(plugin.scanner.redactSecrets(c.text)).toEqual(serverRedact(c.text));
      expect(plugin.scanner.findSecretSpans(c.text)).toEqual(serverFind(c.text));
    });
  }
});

describe("list", () => {
  it("finds each harness's sessions, newest first, with project, first prompt, date and length", () => {
    const { total_count, sessions } = plugin.listSessions({ harness: "all", limit: 50 });
    expect(total_count).toBe(5);
    expect(sessions.map((s: { id: string }) => s.id)).toEqual([IDS.claude, IDS.codex, IDS.gemini, IDS.geminiJson, IDS.claudeOther]);
    const byId = new Map(sessions.map((s: { id: string }) => [s.id, s]));
    expect(byId.get(IDS.claude)).toMatchObject({ harness: "claude-code", project: "/work/iht-desk", first_prompt: PROMPTS.claude, messages: 1 + 2 * CASES.length });
    expect(byId.get(IDS.codex)).toMatchObject({ harness: "codex", project: "/work/invoices", first_prompt: PROMPTS.codex });
    expect(byId.get(IDS.gemini)).toMatchObject({ harness: "gemini-cli", project: "/work/iht-desk", first_prompt: PROMPTS.gemini, messages: 1 + CASES.length });
    expect(byId.get(IDS.geminiJson)).toMatchObject({ harness: "gemini-cli", first_prompt: PROMPTS.geminiJson, messages: 2 });
    for (const s of sessions) expect(typeof s.bytes).toBe("number");
  });

  it("skips orphaned and superseded copies", () => {
    const { sessions } = plugin.listSessions({ harness: "claude-code" });
    expect(sessions.map((s: { id: string }) => s.id).sort()).toEqual([IDS.claude, IDS.claudeOther].sort());
  });

  it("filters by project and harness", () => {
    expect(plugin.listSessions({ project: "iht" }).sessions.map((s: { id: string }) => s.id)).toEqual([IDS.claude, IDS.gemini]);
    expect(plugin.listSessions({ harness: "codex" }).sessions.map((s: { id: string }) => s.id)).toEqual([IDS.codex]);
  });

  it("follows CLAUDE_CONFIG_DIR and CODEX_HOME", () => {
    process.env.CLAUDE_CONFIG_DIR = join(home, "nowhere");
    process.env.CODEX_HOME = join(home, "nowhere");
    expect(plugin.listSessions({ harness: "claude-code" }).total_count).toBe(0);
    expect(plugin.listSessions({ harness: "codex" }).total_count).toBe(0);
  });

  it("never shows a secret in a first prompt", () => {
    expect(plugin.preview(CASES[0].text)).toContain("[REDACTED:");
    expect(plugin.preview("x".repeat(200))).toHaveLength(80);
  });
});

describe("bundle", () => {
  const out = () => mkdtempSync(join(tmpdir(), "openbuilds-bundle-"));

  it("Claude Code: the log and its own companions, secrets removed, chunked for the connector", () => {
    const dir = join(out(), "b");
    const { folder, manifest } = plugin.bundleSession({ harness: "claude-code", id: IDS.claude, out: dir, withFileHistory: true });
    expect(folder).toBe(dir);
    expect(filesIn(dir)).toEqual([
      "entries/file-history/calc.ts@v1",
      "entries/session.jsonl",
      "entries/subagents/agent-a1.jsonl",
      "entries/tool-results/toolu_1.txt",
      "manifest.json",
      ...manifest.sends[0].chunks,
    ].sort());
    expect(manifest).toMatchObject({
      format: "openbuilds-bundle",
      version: 1,
      harness: "claude-code",
      session_id: IDS.claude,
      project: "/work/iht-desk",
      first_prompt: PROMPTS.claude,
      begin_import: { client: "claude-code", source_kind: "session_log", fingerprint: `claude-code:${IDS.claude}`, declared_coverage: "whole" },
    });
    expect(manifest.skipped).toEqual([{ name: "tool-results/shot.png", role: "tool_result", reason: "not text, so it cannot be checked for secrets" }]);

    // Every case appears twice in the log (as text and as a tool result), once more as the broken line, and once in each companion.
    const want = times(expectedTally(), 2);
    for (const c of [CASES[3], CASES[0], CASES[1], CASES[2]]) for (const k of c.kinds) want.set(k, (want.get(k) ?? 0) + 1);
    expect(tallyOf(manifest.findings)).toEqual(want);

    // Nothing written holds a secret, and every log line still parses.
    for (const f of filesIn(dir).filter((f) => f.startsWith("entries/"))) expect(secretsLeft(f, readFileSync(join(dir, f), "utf8")), f).toBe(0);
    const lines = readFileSync(join(dir, "entries/session.jsonl"), "utf8").split("\n").filter(Boolean);
    expect(lines.slice(0, -1).every((l) => { try { JSON.parse(l); return true; } catch { return false; } })).toBe(true);

    // MC-11: the chunks are the whole bundle, in order, each under the chunk size: one document the server unpacks,
    // holding every entry exactly as written, with the log selected.
    expect(manifest.carries).toBe("bundle");
    expect(manifest.sends).toHaveLength(1);
    const joined = manifest.sends.flatMap((s: { chunks: string[] }) => s.chunks).map((c: string) => readFileSync(join(dir, c), "utf8")).join("");
    const read = readBundleDocument(joined);
    expect(read.kind).toBe("bundle");
    if (read.kind === "bundle") {
      expect(read.bundle.selected).toEqual(["session.jsonl"]);
      expect(read.bundle.acquisition).toMatchObject({ method: "local-exporter", producer_version: `openbuilds-local.mjs ${plugin.SCRIPT_VERSION}` });
      expect(read.bundle.entries.map((e) => [`entries/${e.name}`, entryText(e)])).toEqual(
        manifest.entries.map((e: { path: string }) => [e.path, readFileSync(join(dir, e.path), "utf8")]),
      );
      // The server reads it as a Claude Code session, its companions beside the log.
      expect(intakeRegistry().route(fileOfBundle(read.bundle))?.reader.id).toBe("claude-code");
    }
    for (const s of manifest.sends) for (const c of s.chunks) expect(readFileSync(join(dir, c), "utf8").length).toBeLessThanOrEqual(CHUNK_SIZE_CHARS);

    // Each entry's size and hash are what openbuilds_upload_files declares.
    for (const e of manifest.entries) expect(readFileSync(join(dir, e.path)).byteLength).toBe(e.bytes);
  });

  it("MC-11: a session with no companions sends its log alone, and the bundle limit matches the server's", () => {
    const { manifest } = plugin.bundleSession({ harness: "codex", id: IDS.codex, out: join(out(), "b") });
    expect(manifest.carries).toBe("session_log");
    const src = readFileSync(SCRIPT, "utf8");
    expect(src).toContain(`const MAX_BUNDLE_ENTRIES = ${MAX_BUNDLE_ENTRIES};`);
    const many = Array.from({ length: MAX_BUNDLE_ENTRIES + 1 }, (_, i) => ({ path: `entries/f${i}.txt`, text: "x" }));
    expect(plugin.bundleDocument(many, "session.jsonl", "2026-12-19T00:00:00.000Z")).toBeNull();
    expect(plugin.bundleDocument([{ path: "entries/session.jsonl", text: "x".repeat(MAX_TOTAL_CHARS) }, { path: "entries/b.txt", text: "y" }], "session.jsonl", "t")).toBeNull();
  });

  it("leaves the file history out unless asked", () => {
    const { manifest } = plugin.bundleSession({ harness: "claude-code", id: IDS.claude, out: join(out(), "b") });
    expect(manifest.entries.map((e: { role: string }) => e.role)).not.toContain("file_history");
  });

  it("Codex: the rollout, with function-call arguments redacted inside their JSON", () => {
    const dir = join(out(), "b");
    const { manifest } = plugin.bundleSession({ harness: "codex", id: IDS.codex, out: dir });
    expect(manifest).toMatchObject({ project: "/work/invoices", first_prompt: PROMPTS.codex, begin_import: { client: "codex", fingerprint: `codex:${IDS.codex}` } });
    expect(manifest.entries.map((e: { path: string }) => e.path)).toEqual(["entries/session.jsonl"]);
    expect(tallyOf(manifest.findings)).toEqual(times(expectedTally(), 2));
    for (const line of readFileSync(join(dir, "entries/session.jsonl"), "utf8").split("\n").filter(Boolean)) {
      const r = JSON.parse(line);
      if (r.payload?.type === "function_call") expect(serverFind(JSON.parse(r.payload.arguments).command[2])).toEqual([]);
    }
  });

  it("Gemini CLI: JSONL with operations, and JSON whole", () => {
    const a = plugin.bundleSession({ harness: "gemini-cli", id: IDS.gemini, out: join(out(), "b") });
    expect(tallyOf(a.manifest.findings)).toEqual(expectedTally());
    const dir = join(out(), "b");
    const b = plugin.bundleSession({ harness: "gemini-cli", id: IDS.geminiJson, out: dir });
    expect(b.manifest.entries.map((e: { path: string }) => e.path)).toEqual(["entries/session.json"]);
    expect(tallyOf(b.manifest.findings)).toEqual(expectedTally([CASES[4]]));
    expect(JSON.parse(readFileSync(join(dir, "entries/session.json"), "utf8")).messages[1].content).toMatch(/\[REDACTED:/);
  });

  it("never holds a file from outside the chosen session", () => {
    const dir = join(out(), "b");
    const { manifest } = plugin.bundleSession({ harness: "claude-code", id: IDS.claude, out: dir, withFileHistory: true });
    const text = filesIn(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    expect(text).not.toContain("not part of any session"); // the linked and the named outside file
    expect(text).not.toContain(PROMPTS.claudeOther);
    expect(text).not.toContain("theme.css");
    expect(text).not.toContain("agent-b2");
    expect(manifest.entries.map((e: { path: string }) => e.path).some((p: string) => p.includes("linked"))).toBe(false);
  });

  it("reads a named file only inside a folder named with --repo", () => {
    expect(() => plugin.bundleSession({ harness: "codex", id: IDS.codex, out: join(out(), "b"), repos: [join(home, ".codex")], includes: [outsideFile] })).toThrow(/not inside a folder named with --repo/);
    const { manifest } = plugin.bundleSession({ harness: "codex", id: IDS.codex, out: join(out(), "b"), repos: [join(home, "outside")], includes: [outsideFile] });
    expect(manifest.entries.map((e: { path: string; role: string }) => [e.path, e.role])).toContainEqual(["entries/repo/outside/notes.txt", "repo_file"]);
  });

  it("refuses a session that was not named exactly, and writes nothing", () => {
    const dir = join(out(), "b");
    expect(() => plugin.bundleSession({ harness: "claude-code", id: "1b0f", out: dir })).toThrow(/No Claude Code session/);
    expect(existsSync(dir)).toBe(false);
  });

  it("refuses to write inside a harness's session folder", () => {
    expect(() => plugin.bundleSession({ harness: "codex", id: IDS.codex, out: join(home, ".claude", "projects", "x") })).toThrow(/inside a harness's session folder/);
  });

  it("writes nothing when redaction does not hold", () => {
    // A secret used as a JSON key: the pass over values keeps keys as they are, so the last scan finds it and stops.
    const c = CASES.find((x) => x.kinds[0] === "openai_key")!;
    const span = serverFind(c.text)[0];
    const key = c.text.slice(span.start, span.end);
    const other = mkdtempSync(join(tmpdir(), "openbuilds-leak-"));
    const rollout = [
      { timestamp: "2026-12-17T08:00:00.000Z", type: "session_meta", payload: { id: "leaky", cwd: "/work/x" } },
      { timestamp: "2026-12-17T08:00:01.000Z", type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "ok" }], extra: { [key]: 1 } } },
    ];
    mkdirSync(join(other, ".codex", "sessions", "2026", "12", "17"), { recursive: true });
    writeFileSync(join(other, ".codex", "sessions", "2026", "12", "17", "rollout-leaky.jsonl"), rollout.map((r) => JSON.stringify(r)).join("\n"));
    process.env.HOME = other;
    const dir = join(out(), "b");
    expect(() => plugin.bundleSession({ harness: "codex", id: "leaky", out: dir })).toThrow(plugin.RedactionError);
    expect(existsSync(dir)).toBe(false);
    expect(readdirSync(join(dir, ".."))).toEqual([]);
    rmSync(other, { recursive: true, force: true });
  });
});

describe("what the script never does", () => {
  const source = readFileSync(SCRIPT, "utf8");
  const own = source.slice(source.indexOf("// <<< END OF COPY"));

  it("imports only node:crypto, fs, os, path and url", () => {
    const imports = [...source.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]).sort();
    expect(imports).toEqual(["node:crypto", "node:fs", "node:os", "node:path", "node:url"]);
  });

  it("starts no subprocess, opens no connection, evaluates nothing", () => {
    expect(own).not.toMatch(/child_process|\bfetch\(|node:https?|node:net|node:dgram|node:worker_threads|\beval\(|new Function|\bimport\(|\bspawn\(|\bexec(Sync|File)?\(/);
  });

  it("writes only through the bundle's staging folder", () => {
    const writes = [...own.matchAll(/writeFileSync\(([^,]+),/g)].map((m) => m[1]);
    expect(writes.every((w) => w.includes("staging"))).toBe(true);
  });

  it("never touches a harness's sign-in or settings", () => {
    for (const word of ["auth.json", "credentials", "settings.json", "oauth", ".credentials"]) expect(own.toLowerCase().includes(word), word).toBe(false);
  });
});

describe("the package", () => {
  const json = (p: string) => JSON.parse(readFileSync(join(PLUGIN, p), "utf8"));

  it("names the plugin openbuilds in every manifest, at one version", () => {
    const manifests = [json(".claude-plugin/plugin.json"), json(".codex-plugin/plugin.json"), json("gemini-extension.json")];
    expect(manifests.map((m) => m.name)).toEqual(["openbuilds", "openbuilds", "openbuilds"]);
    expect(new Set(manifests.map((m) => m.version))).toEqual(new Set([plugin.SCRIPT_VERSION]));
    expect(json(".codex-plugin/plugin.json").skills).toBe("./skills/");
  });

  it("has one skill, openbuilds, that reads the format first and asks before sending", () => {
    const skill = readFileSync(join(PLUGIN, "skills/openbuilds/SKILL.md"), "utf8");
    expect(skill).toMatch(/^---\nname: openbuilds\ndescription: /);
    expect(skill).toContain("openbuilds_get_build_format");
    expect(skill).toContain("Ask before sending");
    expect(skill).toContain("Send what the builder selected, exactly as it is. Never rebuild a conversation from memory.");
    expect(skill).not.toMatch(/\bapp\b/);
  });

  it("RE-05: takes a finished project apart first, with the method left on the server", () => {
    const skill = readFileSync(join(PLUGIN, "skills/openbuilds/SKILL.md"), "utf8");
    const at = (heading: string) => skill.indexOf(`\n## ${heading}\n`);
    expect(at("Make a build from something finished")).toBeGreaterThan(at("Before anything"));
    expect(at("Make a build from something finished")).toBeLessThan(at("Find the sessions"));
    expect(skill).toContain('part "method"');
    expect(skill).toContain("312 files in 6 areas. This reads all of them with your own Claude, and may take more than one session. You can stop and carry on later.");
    expect(skill).toContain("Can I run it here to see every screen?");
    expect(skill).toContain("The project's files are never sent as a source.");
    // One copy: none of the method's own sentences are here.
    const method = readFileSync(join(PLUGIN, "../../supabase/functions/_shared/format/from-output.md"), "utf8");
    const long = method.split("\n").filter((line) => line.length > 80);
    expect(long.filter((line) => skill.includes(line.replace(/^[-*\d. ]+/, "").trim()))).toEqual([]);
  });

  it("RE-05: ships a reading agent for the two tools whose plugins take one, with only the fields they document", () => {
    const parse = (path: string) => {
      const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(PLUGIN, path), "utf8"))!;
      const fields = [...head.matchAll(/^([A-Za-z_]+):/gm)].map((m) => m[1]);
      return { head, body, fields };
    };
    const claude = parse("claude-agents/openbuilds-reader.md");
    const gemini = parse("agents/openbuilds-reader.md");
    // design/audits/re/re-05-before.md: a plugin's `hooks`, `mcpServers` and `permissionMode` are ignored, and Gemini CLI refuses an unknown field.
    const CLAUDE = ["name", "description", "tools", "disallowedTools", "model", "maxTurns", "skills", "memory", "background", "omitClaudeMd", "effort", "isolation", "color"];
    const GEMINI = ["name", "description", "kind", "tools", "model", "temperature", "max_turns", "timeout_mins"];
    expect(claude.fields.filter((f) => !CLAUDE.includes(f))).toEqual([]);
    expect(gemini.fields.filter((f) => !GEMINI.includes(f))).toEqual([]);
    for (const agent of [claude, gemini]) {
      expect(agent.fields).toEqual(expect.arrayContaining(["name", "description", "tools"]));
      expect(agent.body).toContain("openbuilds_next_pass");
      // Reading, and three of the connector's tools. Nothing that writes, runs, or stores a draft.
      expect(agent.head).not.toMatch(/\b(Bash|Write|Edit|NotebookEdit|Agent|run_shell_command|write_file|replace)\b|create_draft|update_draft|\*/);
    }
    expect(gemini.body).toBe(claude.body);
    expect(json(".claude-plugin/plugin.json").agents).toEqual(["./claude-agents/openbuilds-reader.md", "./claude-agents/openbuilds-newcomer.md"]);
  });

  it("RE-07: ships a newcomer that can read a file and nothing else, and isn't told what the project is", () => {
    const parts = (path: string) => /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(join(PLUGIN, path), "utf8"))!.slice(1);
    const [claude, body] = parts("claude-agents/openbuilds-newcomer.md");
    const [gemini, same] = parts("agents/openbuilds-newcomer.md");
    expect(same).toBe(body);
    expect(claude).toMatch(/^tools: Read$/m);
    expect(claude).toMatch(/^omitClaudeMd: true$/m);
    expect(gemini).toMatch(/^tools:\n {2}- read_file$/m);
    expect(claude + gemini).not.toMatch(/openbuilds_|Bash|grep|glob|write/i);
    expect(body).toContain("Where would I have to guess, or choose?");
    expect(body.match(/^\d\. /gm)).toHaveLength(4);
  });

  it("RE-07: the copy is offered, and the skill names only commands Part 0 recorded, with none that skips a prompt", () => {
    const skill = readFileSync(join(PLUGIN, "skills/openbuilds/SKILL.md"), "utf8");
    const from = skill.indexOf("**8. Have it read");
    const copy = skill.slice(from, skill.indexOf("**10. Show the builder"));
    expect(from).toBeGreaterThan(0);
    expect(copy).toContain("Only on a yes, for this build.");
    const named = [...copy.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((text) => !/openbuilds|^---$/.test(text));
    expect(named).toEqual(["claude", "gemini", "codex -C <folder>"]);
    const recorded = readFileSync(join(PLUGIN, "../../design/audits/re/re-07-before.md"), "utf8");
    for (const command of named) expect(recorded, command).toContain(`\`${command}\``);
    expect(skill).not.toMatch(/dangerously|--yolo|full-access|codex exec|--bare|--ask-for-approval/);
  });

  it("has /openbuilds with share, find and compose for Claude Code, Gemini CLI and Cursor", () => {
    for (const p of ["commands/openbuilds.md", "commands/openbuilds.toml", "cursor/openbuilds.md"]) {
      const text = readFileSync(join(PLUGIN, p), "utf8");
      for (const word of ["share", "find", "compose"]) expect(text, `${p}: ${word}`).toContain(`${word} <work>`);
      // RE-05: make is the first of them, and the first offered.
      expect(text.indexOf("make <what>")).toBeGreaterThan(0);
      expect(text.indexOf("make <what>")).toBeLessThan(text.indexOf("find <work>"));
      expect(text).toContain("use <address>");
      expect(text).toContain("which of the five they want, with make first");
    }
    expect(readFileSync(join(PLUGIN, "commands/openbuilds.md"), "utf8")).toContain("$ARGUMENTS");
    expect(readFileSync(join(PLUGIN, "commands/openbuilds.toml"), "utf8")).toContain("{{args}}");
  });
});

describe("RE-10 the marketplace, and the plugin's folder on its own", () => {
  const ROOT = join(__dirname, "..", "..");
  const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

  it("both marketplaces list the one folder under the name its manifests have", () => {
    const claude = json(join(ROOT, ".claude-plugin", "marketplace.json"));
    const codex = json(join(ROOT, ".agents", "plugins", "marketplace.json"));
    expect([claude.name, codex.name]).toEqual(["openbuilds", "openbuilds"]);
    expect(claude.plugins).toHaveLength(1);
    expect(codex.plugins).toHaveLength(1);
    for (const path of [claude.plugins[0].source, codex.plugins[0].source.path]) expect(join(ROOT, path)).toBe(PLUGIN);
    for (const manifest of [".claude-plugin/plugin.json", ".codex-plugin/plugin.json", "gemini-extension.json"]) expect(json(join(PLUGIN, manifest)).name).toBe(claude.plugins[0].name);
  });

  it("needs nothing outside the folder", () => {
    const alone = join(home, "alone");
    cpSync(PLUGIN, alone, { recursive: true });
    const manifest = json(join(alone, ".claude-plugin", "plugin.json"));
    for (const agent of manifest.agents) expect(existsSync(join(alone, agent)), agent).toBe(true);
    expect(existsSync(join(alone, json(join(alone, ".codex-plugin", "plugin.json")).skills, "openbuilds", "SKILL.md"))).toBe(true);
    // Every file the skill, the commands and the agents point to is in the folder. build.mjs is for this repository only.
    const script = join(alone, "skills", "openbuilds", "scripts", "openbuilds-local.mjs");
    for (const file of filesIn(alone).filter((name) => name !== "build.mjs" && name !== "README.md")) {
      const text = readFileSync(join(alone, file), "utf8");
      expect(text, file).not.toMatch(/(from|import\()\s*["'](?!node:)[./@a-z]/);
      expect(text, file).not.toMatch(/\.\.\/\.\.\/(supabase|src|design)/);
    }
    // And its script runs there, in a project it was not made in.
    const project = join(home, "somebody-elses-project");
    mkdirSync(project, { recursive: true });
    writeFileSync(join(project, "index.html"), "<h1>Hello</h1>");
    const out = execFileSync(process.execPath, [script, "units", "--repo", project], { cwd: project, env: { PATH: process.env.PATH, HOME: home }, encoding: "utf8" });
    expect(out).toContain("1");
    expect(out).not.toMatch(/error/i);
  });
});
