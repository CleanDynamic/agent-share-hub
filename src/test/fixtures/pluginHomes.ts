// MC-10: synthetic home folders for the OpenBuilds plugin's tests, one session layout per harness.
//
// Every secret here is one of the shared fake cases (supabase/functions/_shared/secrets/cases.ts), built at run time
// from pieces, so no line in the repository carries a string a scanner would flag. Most of those cases are keys split
// across a line break; here each sits inside a JSON string value, the way a session log holds it.

import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { secretCases } from "../../../supabase/functions/_shared/secrets/cases.ts";

export const IDS = {
  claude: "1b0f3c2e-5a7d-4e61-9b2a-0c1d2e3f4a5b",
  claudeOther: "7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f",
  codex: "019a2b3c-4d5e-7f60-8a9b-0c1d2e3f4a5b",
  gemini: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  geminiJson: "f0e1d2c3-b4a5-4968-8776-655443322110",
} as const;

export const PROMPTS = {
  claude: "Build the IHT calculator engine",
  claudeOther: "Add dark mode",
  codex: "Extract the invoice fields",
  gemini: "Gift timeline chart",
  geminiJson: "Rules research, 2026/27 bands",
};

/** The shared cases, positives and negatives together. */
export const CASES = secretCases();

/** How many of each kind the given cases hold. */
export function expectedTally(cases = CASES): Map<string, number> {
  const tally = new Map<string, number>();
  for (const c of cases) for (const k of c.kinds) tally.set(k, (tally.get(k) ?? 0) + 1);
  return tally;
}

const jsonl = (records: unknown[]) => `${records.map((r) => JSON.stringify(r)).join("\n")}\n`;

function write(path: string, text: string) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

/**
 * Writes the three harnesses' folders under `home`, plus `outside/`, a folder no session owns, which a log names and a
 * link points into. Returns where the outside file is.
 */
export function makeHome(home: string): { outsideFile: string } {
  const outsideFile = join(home, "outside", "notes.txt");
  write(outsideFile, `not part of any session\n${CASES[0].text}\n`);

  // Claude Code: projects/<project>/<session>.jsonl, with subagents/, tool-results/ and file-history/.
  const project = join(home, ".claude", "projects", "-work-iht-desk");
  const at = (n: number) => `2026-12-18T10:${String(n).padStart(2, "0")}:00.000Z`;
  const base = { sessionId: IDS.claude, cwd: "/work/iht-desk", gitBranch: "main", version: "2.1.353" };
  const records: unknown[] = [
    { type: "queue-operation", operation: "enqueue", timestamp: at(0), sessionId: IDS.claude },
    { ...base, type: "user", isMeta: true, uuid: "u0", parentUuid: null, timestamp: at(1), message: { role: "user", content: "<local-command-caveat>Caveat: ignore</local-command-caveat>" } },
    { ...base, type: "user", uuid: "u1", parentUuid: "u0", timestamp: at(2), turnOrigin: "human", message: { role: "user", content: PROMPTS.claude } },
  ];
  CASES.forEach((c, i) => {
    records.push({
      ...base, type: "assistant", uuid: `a${i}`, parentUuid: "u1", timestamp: at(3),
      message: { role: "assistant", content: [{ type: "text", text: c.text }, { type: "tool_use", id: `toolu_${i}`, name: "Bash", input: { command: `cat ${outsideFile}` } }] },
    });
    records.push({ ...base, type: "user", uuid: `r${i}`, parentUuid: `a${i}`, timestamp: at(4), message: { role: "user", content: [{ type: "tool_result", tool_use_id: `toolu_${i}`, content: c.text }] } });
  });
  // A line that is not JSON: redacted as text.
  const log = `${jsonl(records)}${CASES[3].text.replace(/\n/g, " ")} (a broken line)\n`;
  write(join(project, `${IDS.claude}.jsonl`), log);
  write(join(project, IDS.claude, "subagents", "agent-a1.jsonl"), jsonl([{ ...base, isSidechain: true, type: "assistant", message: { role: "assistant", content: CASES[0].text } }]));
  write(join(project, IDS.claude, "tool-results", "toolu_1.txt"), `${CASES[1].text}\n`);
  // A link out of the session's folder is never followed.
  symlinkSync(outsideFile, join(project, IDS.claude, "tool-results", "linked.txt"));
  // A binary spill is listed, never bundled unchecked.
  write(join(project, IDS.claude, "tool-results", "shot.png"), "");
  writeFileSync(join(project, IDS.claude, "tool-results", "shot.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]));
  write(join(home, ".claude", "file-history", IDS.claude, "calc.ts@v1"), `export const rate = 0.4;\n${CASES[2].text}\n`);
  // Orphaned and superseded copies are not sessions.
  write(join(project, `${IDS.claude}.orphaned-20261218-x.jsonl`), jsonl([{ ...base, type: "user", message: { role: "user", content: "orphan" } }]));

  // Another session, in another project: never in the first one's bundle.
  const other = join(home, ".claude", "projects", "-work-dance");
  const otherBase = { sessionId: IDS.claudeOther, cwd: "/work/dance" };
  write(join(other, `${IDS.claudeOther}.jsonl`), jsonl([
    { ...otherBase, type: "user", timestamp: "2026-12-10T09:00:00.000Z", message: { role: "user", content: PROMPTS.claudeOther } },
    { ...otherBase, type: "assistant", timestamp: "2026-12-10T09:01:00.000Z", message: { role: "assistant", content: [{ type: "text", text: "Done." }] } },
  ]));
  write(join(other, IDS.claudeOther, "subagents", "agent-b2.jsonl"), jsonl([{ ...otherBase, type: "assistant", message: { role: "assistant", content: "other" } }]));
  write(join(home, ".claude", "file-history", IDS.claudeOther, "theme.css@v1"), "body { color: black; }\n");

  // Codex: sessions/YYYY/MM/DD/rollout-*.jsonl.
  const codexRecords: unknown[] = [
    { timestamp: "2026-12-17T08:00:00.000Z", type: "session_meta", payload: { id: IDS.codex, timestamp: "2026-12-17T08:00:00.000Z", cwd: "/work/invoices", originator: "codex_cli_rs", cli_version: "0.163.0" } },
    { timestamp: "2026-12-17T08:00:01.000Z", type: "turn_context", payload: { cwd: "/work/invoices", model: "gpt-5.5-codex", approval_policy: "on-request" } },
    { timestamp: "2026-12-17T08:00:02.000Z", type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "<environment_context>cwd</environment_context>" }] } },
    { timestamp: "2026-12-17T08:00:03.000Z", type: "event_msg", payload: { type: "user_message", message: PROMPTS.codex } },
    { timestamp: "2026-12-17T08:00:03.000Z", type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: PROMPTS.codex }] } },
  ];
  CASES.forEach((c, i) => {
    codexRecords.push({ timestamp: "2026-12-17T08:01:00.000Z", type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: c.text }] } });
    codexRecords.push({ timestamp: "2026-12-17T08:01:01.000Z", type: "response_item", payload: { type: "function_call", name: "shell", call_id: `call_${i}`, arguments: JSON.stringify({ command: ["bash", "-lc", c.text] }) } });
  });
  write(join(home, ".codex", "sessions", "2026", "12", "17", `rollout-2026-12-17T08-00-00-${IDS.codex}.jsonl`), jsonl(codexRecords));

  // Gemini CLI: tmp/<project_hash>/chats/, JSONL with operations, and JSON whole.
  const chats = join(home, ".gemini", "tmp", "9f86d081884c7d65", "chats");
  const geminiRecords: unknown[] = [
    { sessionId: IDS.gemini, projectHash: "9f86d081884c7d65", startTime: "2026-12-16T12:00:00.000Z", lastUpdated: "2026-12-16T12:30:00.000Z", kind: "main", directories: ["/work/iht-desk"] },
    { id: "m1", timestamp: "2026-12-16T12:00:01.000Z", type: "user", content: [{ text: PROMPTS.gemini }] },
  ];
  CASES.forEach((c, i) => {
    geminiRecords.push({ id: `g${i}`, timestamp: "2026-12-16T12:01:00.000Z", type: "gemini", content: c.text, toolCalls: [{ id: `t${i}`, name: "run_shell_command", args: { command: "ls" }, result: [{ text: "ok" }], status: "success" }] });
  });
  geminiRecords.push({ $set: { lastUpdated: "2026-12-16T12:30:00.000Z" } });
  write(join(chats, `session-2026-12-16T12-00-${IDS.gemini.slice(0, 8)}.jsonl`), jsonl(geminiRecords));
  write(join(chats, `session-2026-12-15T09-00-${IDS.geminiJson.slice(0, 8)}.json`), JSON.stringify({
    sessionId: IDS.geminiJson, projectHash: "9f86d081884c7d65", startTime: "2026-12-15T09:00:00.000Z", lastUpdated: "2026-12-15T09:10:00.000Z",
    messages: [
      { id: "m1", timestamp: "2026-12-15T09:00:00.000Z", type: "user", content: PROMPTS.geminiJson },
      { id: "m2", timestamp: "2026-12-15T09:05:00.000Z", type: "gemini", content: CASES[4].text },
    ],
  }, null, 2));

  return { outsideFile };
}
