// RT-10 Part 3: nothing secret is in what an import proposes.
//
// Every key here is made at run time from parts, so no file holds one.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { bundleDocument, entryOf } from "../../supabase/functions/_shared/intake/bundle.ts";
import { readIntakeFile } from "../../supabase/functions/_shared/intake/read-file.ts";

const made = (...parts: string[]) => parts.join("");
const KEY = made("sk-", "ant-", "api03-", "Zq7".repeat(12), "-AA");
const BEARER = made("eyJhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiJiYWtlcnkifQ", ".", "c2lnbmF0dXJlLWZha2U");
const TOKEN = made("ghp", "_", "a1B2".repeat(9));
const ALL = [KEY, BEARER, TOKEN];

const LIVE = new Set(["command", "text"]);
const read = (raw: string) => {
  const got = readIntakeFile(raw, { session_id: "import-secrets" }, LIVE);
  if (got.kind !== "read") throw new Error("refused");
  return got;
};
const clean = (value: unknown) => {
  const said = JSON.stringify(value);
  for (const secret of ALL) expect(said).not.toContain(secret);
};

const line = (rec: Record<string, unknown>) => JSON.stringify({ sessionId: "s1", timestamp: "2026-12-02T09:00:00.000Z", cwd: "/work/bakery", version: "2.1.353", ...rec });
const CONFIG = JSON.stringify({ mcpServers: { stock: { command: "npx", args: ["stock-mcp"], env: { ANTHROPIC_API_KEY: KEY } } } }, null, 2);
const session = [
  line({ type: "user", uuid: "u1", message: { role: "user", content: `Use this config:\n${CONFIG}` } }),
  line({
    type: "assistant", uuid: "a1",
    message: { id: "m1", role: "assistant", model: "claude-opus-4-7", content: [
      { type: "text", text: "Checking the server." },
      { type: "tool_use", id: "t1", name: "Bash", input: { command: `curl -H "Authorization: Bearer ${BEARER}" https://stock.example/items` } },
      { type: "tool_use", id: "t2", name: "mcp__github__create_issue", input: { title: "Low stock", token: TOKEN } },
      { type: "tool_use", id: "t3", name: "Write", input: { file_path: "/work/bakery/.env", content: `GITHUB_TOKEN=${TOKEN}\n` } },
    ] },
  }),
].join("\n");

describe("RT-10 Part 3: secrets never reach a proposal", () => {
  it("a key in an env block, a bearer header and a token in a tool's argument", () => {
    const got = read(session);
    expect(got.reader).toBe("claude-code");
    clean(got.result);
    // What was asked and called is still there, and the note says something was taken out.
    expect(got.result.events[0].payload.text).toContain("ANTHROPIC_API_KEY");
    expect(got.result.events[0].payload.tools?.map((tool) => tool.name)).toEqual(["Bash", "create_issue", "Write"]);
    expect(got.result.warnings[0]).toMatchObject({ code: "secrets_removed" });
  });

  it("the same in a pasted transcript, which nothing checked before", () => {
    const got = read(`User: Use this config:\n${CONFIG}\n\nAssistant: Try curl -H "Authorization: Bearer ${BEARER}".\n\nUser: Here is the token ${TOKEN}`);
    expect(got.reader).toBe("transcript");
    expect(got.result.events).toHaveLength(2);
    clean(got.result);
  });

  it("the same in each file of an archive", () => {
    const doc = bundleDocument({
      entries: [entryOf("session.jsonl", session), entryOf("subagents/agent-a.jsonl", line({ type: "user", uuid: "s1", message: { role: "user", content: `Try ${TOKEN}` } }))],
      selected: ["session.jsonl"],
      acquisition: { method: "upload", exported_at: null, producer_version: null },
    });
    clean(read(doc).result);
  });

  it("an export's own fields: a key in a Goose tool call and an n8n node", () => {
    const at = (name: string) => readFileSync(join(__dirname, "../../supabase/functions/_shared/intake/readers/fixtures/rt-10", name), "utf8");
    clean(read(at("goose-session.json").replace("Email when stock is low", `Email with ${TOKEN}`)).result);
    clean(read(at("n8n-execution.json").replace("What is running low?", `What is low? ${KEY}`)).result);
  });

  it("parse-lovable takes them out too, before it reads", () => {
    const source = readFileSync(join(__dirname, "../../supabase/functions/parse-lovable/index.ts"), "utf8");
    expect(source).toContain("parseLovable(redactStructured(raw_text).text");
    expect(source.match(/raw_text/g)?.length).toBeGreaterThan(0);
  });
});
