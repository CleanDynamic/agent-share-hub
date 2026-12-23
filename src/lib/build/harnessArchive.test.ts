// RT-10: which files of a dropped archive are a harness's session, and how they are sent.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { readIntakeFile } from "../../../supabase/functions/_shared/intake/read-file.ts";
import { detectExportSource, harnessEntries, isHarnessExport, readArchive } from "./lovable";
import { writeZip } from "./zip";

const FIXTURES = join(__dirname, "../../../supabase/functions/_shared/intake/readers/fixtures");
const text = (name: string) => readFileSync(join(FIXTURES, name), "utf8");
const encoder = new TextEncoder();
/** jsdom's File has no arrayBuffer in every version, so the archive is a File by the one method read. */
const archive = (files: Record<string, string>): File => {
  const zip = writeZip(Object.entries(files).map(([path, data]) => ({ path, data: encoder.encode(data) })));
  return { arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) } as unknown as File;
};
const read = async (files: Record<string, string>) => {
  const sent = await readArchive(archive(files));
  expect(detectExportSource(sent)).toBe("transcript");
  const got = readIntakeFile(sent, { session_id: "s" }, new Set());
  if (got.kind !== "read") throw new Error("refused");
  return got;
};
const CLAUDE = "claude-code-2.1.353";

describe("RT-10: a harness's session in an archive", () => {
  it.each([
    ["in the folder Claude Code keeps them in", "bakery/subagents/"],
    ["beside the session", "bakery/"],
  ])("Claude Code's subagent files, %s", async (_name, folder) => {
    const got = await read({
      [`${folder}agent-a1f0.jsonl`]: text(`${CLAUDE}/subagents/agent-a1f0.jsonl`),
      [`${folder}agent-b2e9.jsonl`]: text(`${CLAUDE}/subagents/agent-b2e9.jsonl`),
      "bakery/session.jsonl": text(`${CLAUDE}/session.jsonl`),
      "bakery/tool-results/toolu_t9.txt": text(`${CLAUDE}/tool-results/toolu_t9.txt`),
    });
    expect(got.reader).toBe("claude-code");
    expect(got.result.nodes.filter((node) => node.type === "agent_config")).toHaveLength(2);
    expect(got.result.warnings.map((warning) => warning.code)).not.toContain("subagent_log_not_supplied");
  });

  it("Kiro's export", async () => {
    const got = await read({ "kiro/session.json": text("rt-10/kiro-1.0/session.json"), "kiro/messages.jsonl": text("rt-10/kiro-1.0/messages.jsonl"), "kiro/sub-executions/run-1.jsonl": text("rt-10/kiro-1.0/sub-executions/run-1.jsonl") });
    expect(got.reader).toBe("kiro");
    expect(got.result.events).toHaveLength(2);
  });

  it("ChatGPT's data export, its numbered files in order", async () => {
    const got = await read({ "export/conversations-001.json": text("chatgpt-export-2026/conversations-001.json"), "export/conversations-000.json": text("chatgpt-export-2026/conversations-000.json"), "export/user.json": "{}" });
    expect(got.reader).toBe("chatgpt");
  });

  it("two sessions in one archive are not guessed between", () => {
    const entry = (name: string) => ({ name, method: 0, offset: 0, compressedSize: 1 });
    expect(harnessEntries([entry("a.jsonl"), entry("b.jsonl")])).toBeNull();
    expect(harnessEntries([entry("package.json")])).toBeNull();
  });

  it("JSON a reader knows is never asked about; JSON nobody knows still is", async () => {
    expect(detectExportSource(text("rt-10/goose-session.json"))).toBe("ambiguous");
    await expect(isHarnessExport(text("rt-10/goose-session.json"))).resolves.toBe(true);
    await expect(isHarnessExport('{"recipes": [1, 2]}')).resolves.toBe(false);
  });
});
