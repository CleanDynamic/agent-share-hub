// MC-15 Part 4: a raw send of a Claude Code session, made from MC-11's fixture by the server's own code, as finish_import
// parks it.
//
// THE READING IS THE REAL ONE. The fixture folder (`readers/fixtures/claude-code-2.1.353/`: the session log, two subagent
// logs, a spilled tool result) becomes the bundle document the plugin sends (MC-10, MC-11), `prepareSend` removes its
// secrets on decoded values, the registry routes it (to the Claude Code reader), `holdUnregistered` keeps the kinds the
// registry does not hold yet out of the proposal, and `provenanceOf` writes the send's facts: the same calls, in the same
// order, as `finish_import` (supabase/functions/mcp/index.ts, "MC-11: pieces of a kind the registry does not hold yet").
// Only the database around them is the walk's fake.
//
// THE REGISTRY TODAY. The TR series has not run, so `node_types` has no `command` or `text` row: commands and plans wait in
// the kept source, counted as `piece_kind_not_live`, and the edited files (`code`) are carried inside their step. The walk
// asserts that, as it is. Once TR's rows exist, `LIVE_TYPES` gains them and the same send carries all three.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { BUNDLE_FORMAT } from "../../../supabase/functions/_shared/intake/bundle.ts";
import { prepareSend } from "../../../supabase/functions/_shared/intake/bundle-redact.ts";
import { intakeRegistry } from "../../../supabase/functions/_shared/intake/readers/index.ts";
import { heldPiecesWarning, holdUnregistered } from "../../../supabase/functions/_shared/intake/readers/pieces.ts";
import { provenanceOf } from "../../../supabase/functions/mcp/provenance.ts";

import { MEMBER } from "../../pagestate/network";

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "supabase", "functions", "_shared", "intake", "readers", "fixtures", "claude-code-2.1.353");

/** The piece kinds `node_types` holds today: none of the tile rule's new ones. */
export const LIVE_TYPES: ReadonlySet<string> = new Set(["code"]);

export const CLAUDE_CODE_SEND = {
  id: "6c000000-0000-4000-8000-0000000c0de1",
  title: "Write the schema from the audit",
  sentAt: "2026-12-18T14:40:00Z",
} as const;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  const walk = (d: string) => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p).split("\\").join("/"));
    }
  };
  walk(dir);
  return out;
}

/** The fixture folder as the plugin's `openbuilds-bundle` document. The fixture's one secret marker stays a marker here. */
function bundleText(): string {
  const entries = filesUnder(FIXTURE).map((name) => ({
    name,
    media_type: name.endsWith(".jsonl") ? "application/jsonl" : "text/plain",
    text: readFileSync(join(FIXTURE, name), "utf8"),
  }));
  return JSON.stringify({
    format: BUNDLE_FORMAT,
    version: 1,
    acquisition: { method: "local-exporter", exported_at: "2026-12-18T14:39:00.000Z", producer_version: "openbuilds-local.mjs 1.0.0" },
    selected: ["session.jsonl"],
    entries,
  });
}

/** What finish_import parks for this send, and what the walk checks it against. */
export function claudeCodeSend() {
  const assembled = bundleText();
  const prepared = prepareSend(assembled);
  if (prepared.kind !== "ready") throw new Error("the fixture bundle was refused");
  const routed = intakeRegistry().route(prepared.file);
  if (!routed) throw new Error("no reader took the fixture");
  const result = routed.reader.parse(prepared.file, { session_id: CLAUDE_CODE_SEND.id });
  const reading = result.reading ?? { known_losses: [], recognition: [], missing_references: [], grouping_doubts: [] };
  const all = result.envelope.nodes;
  const held = holdUnregistered(result.envelope, LIVE_TYPES, reading);
  // As finish_import does: the line for what was held back. The walk's Sources show the send kept (MC-05 live).
  const heldLine = heldPiecesWarning(result.envelope, held, true);
  const envelope = heldLine ? { ...held, warnings: [...held.warnings, heldLine] } : held;
  const provenance = provenanceOf({
    source_hint: "session_log",
    chunks_declared: 1,
    chunks_arrived: 1,
    secrets_removed: prepared.findings.reduce((n, f) => n + f.count, 0),
    total_chars: assembled.length,
    declared_chars: null,
    turn_count: envelope.summary.turn_count,
    declared_turns: null,
  });
  const proposal = { ...envelope, provenance, reading };
  const steps = envelope.events.map((event) => ({
    text: String(event.payload.text ?? ""),
    files: envelope.nodes.filter((node) => node.type === "code" && node.source_ref.index === event.source_ref.index).map((node) => String((node.payload as { filename?: unknown }).filename ?? "")),
  }));
  return {
    reader: routed.reader.id,
    proposal,
    steps,
    held: { commands: all.filter((n) => n.type === "command").length, plans: all.filter((n) => n.type === "text").length },
    row: {
      id: CLAUDE_CODE_SEND.id,
      source_id: CLAUDE_CODE_SEND.id,
      user_id: MEMBER.id,
      client: "claude-code",
      reader_id: routed.reader.id,
      model: null,
      status: "parsed",
      target_build_id: null,
      build_id: null,
      content_hash: null,
      created_at: CLAUDE_CODE_SEND.sentAt,
      updated_at: CLAUDE_CODE_SEND.sentAt,
      first_prompt: steps[0]?.text ?? null,
      second_prompt: steps[1]?.text ?? null,
      user_turns: envelope.summary.user_turn_count ?? steps.length,
      assistant_turns: envelope.summary.assistant_turn_count ?? steps.length,
      // The fake answers whole rows, so the columns the browser selects by JSON path are on the row itself.
      turn_count: envelope.summary.turn_count,
      event_count: envelope.events.length,
      node_count: envelope.summary.node_count,
      detection_reason: null,
      total_chars: prepared.stored.length,
      secret_findings: prepared.findings,
      proposal,
    },
    source: {
      id: CLAUDE_CODE_SEND.id,
      user_id: MEMBER.id,
      client_id: "0c000000-0000-4000-8000-00000000c1a0",
      tool: "Claude Code",
      title: CLAUDE_CODE_SEND.title,
      source_kind: "session_log",
      project_hints: { repo: "iht-desk" },
      known_losses: (reading.known_losses ?? []).map((loss) => loss.code),
      revision: 1,
      created_at: CLAUDE_CODE_SEND.sentAt,
      updated_at: CLAUDE_CODE_SEND.sentAt,
      deleted_at: null,
    },
  };
}
