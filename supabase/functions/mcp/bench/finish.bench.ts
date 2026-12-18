// =============================================================================
// MC-02 Part 5 — finish_import at the 400,000-character ceiling
// =============================================================================
// The CPU-bound part of a finish: join, redact, hash, route (every reader bids, one parses). The worst fixtures the
// research names: deep JSON, long lines, many secret matches; plus an ordinary transcript and a Claude.ai export at the
// ceiling. Storage and database round trips are I/O and do not count against the 2-second CPU budget.
//
//   deno bench --config supabase/functions/mcp/deno.json --allow-read --allow-env supabase/functions/mcp/bench/
//
// Each case is one whole finish's CPU work, so the bench's time per iteration is the number to read against 2 s.
// The numbers from the run that went into the MC-02 report are in design/audits/mc/mc-02-before.md's follow-up.
// =============================================================================

import { redactSecrets } from "../../_shared/redact/index.ts";
import { intakeFile } from "../../_shared/intake/index.ts";
import { intakeRegistry } from "../../_shared/intake/readers/index.ts";
import { routeImport } from "../index.ts";
import { MAX_TOTAL_CHARS } from "../constants.ts";

const CEILING = MAX_TOTAL_CHARS;

function fill(unit: string): string {
  return unit.repeat(Math.ceil(CEILING / unit.length)).slice(0, CEILING);
}

/** A conversation of ordinary turns. */
const transcript = fill(
  "User: How do I add a retry to the upload step so a flaky network does not lose the file?\n\n" +
    "Assistant: Wrap the call in a loop with a backoff. Here is the shape:\n\n```ts\nfor (let i = 0; i < 3; i++) {\n" +
    "  try { return await upload(file); } catch (e) { await sleep(2 ** i * 250); }\n}\n```\n\n",
);

/** One line, no breaks, the whole ceiling long. */
const longLine = fill("lorem ipsum dolor sit amet consectetur adipiscing elit ");

/** Nested JSON as deep as the ceiling allows. */
const depth = Math.floor((CEILING - 1) / 6);
const deepJson = ('{"a":'.repeat(depth) + "1" + "}".repeat(depth)).slice(0, CEILING);

/** Secrets everywhere: a key, a bearer token and an assignment in every line. */
const KEY = "sk-" + "proj-" + "abc123FAKE".repeat(4);
const manyMatches = fill(
  `OPENAI_API_KEY=${KEY}\nAuthorization: Bearer ${"t".repeat(32)}\npassword=${"p".repeat(20)} ghp_${"g".repeat(36)}\n`,
);

/** A Claude.ai export of one conversation, grown to the ceiling. */
const message = (i: number, sender: string) => ({
  uuid: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
  sender,
  created_at: "2026-12-18T10:00:00Z",
  content: [{ type: "text", text: "Here is the next step of the build, with the reasoning written out in full. ".repeat(6) }],
});
const messages = [];
for (let i = 0; JSON.stringify(messages).length < CEILING - 2000; i++) messages.push(message(i, i % 2 ? "assistant" : "human"));
const claudeExport = JSON.stringify([{ uuid: "c0", name: "A build", created_at: "2026-12-18T10:00:00Z", chat_messages: messages }]);

const registry = intakeRegistry();

async function finishWork(text: string): Promise<void> {
  const { text: redacted } = redactSecrets(text);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(redacted));
  if (digest.byteLength !== 32) throw new Error("bad digest");
  routeImport(registry, intakeFile(redacted), { session_id: "bench", source_hint: null });
}

for (const [name, text] of Object.entries({ transcript, longLine, deepJson, manyMatches, claudeExport })) {
  Deno.bench({ name: `finish at ${text.length.toLocaleString("en-GB")} characters: ${name}`, n: 5, warmup: 1 }, async () => {
    await finishWork(text);
  });
}
