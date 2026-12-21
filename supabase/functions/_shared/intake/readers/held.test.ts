// =============================================================================
// buildgallery — the line for pieces held back (MC-15)
// =============================================================================
// What `holdUnregistered` keeps out of a proposal until the TR series adds
// `command` and `text` is said on the review, headed by its count, and says
// "kept" only when the send's source was kept (MC-05).
import { assertEquals } from "jsr:@std/assert@^1.0.0";
import { heldPiecesWarning, holdUnregistered } from "./pieces.ts";
import type { ReaderReading } from "../reader.ts";

const reading = (): ReaderReading => ({ known_losses: [], recognition: [], missing_references: [], grouping_doubts: [] });
const envelope = (types: string[]) => ({ nodes: types.map((type) => ({ type })), summary: { node_count: types.length } });
const LIVE = new Set(["code"]);

function line(types: string[], kept: boolean) {
  const before = envelope(types);
  const after = holdUnregistered(before, LIVE, reading());
  return heldPiecesWarning(before, after, kept);
}

Deno.test("MC-15: commands and plans held back are said, with their count, and kept when the source is", () => {
  const types = ["code", "command", "command", "command", "command", "command", "command", "text", "text"];
  assertEquals(line(types, true), {
    code: "piece_kind_not_live",
    message: "8 commands and plans aren't shown yet. They're kept with the session's source.",
  });
  assertEquals(line(types, false), { code: "piece_kind_not_live", message: "8 commands and plans aren't included." });
});

Deno.test("MC-15: one kind, and one piece, are worded as such", () => {
  assertEquals(line(["command", "command"], true)?.message, "2 commands aren't shown yet. They're kept with the session's source.");
  assertEquals(line(["text"], true)?.message, "1 plan isn't shown yet. It's kept with the session's source.");
  assertEquals(line(["command"], false)?.message, "1 command isn't included.");
});

Deno.test("MC-15: nothing held, no line; a kind already live is not held", () => {
  assertEquals(line(["code", "code"], true), null);
  const before = envelope(["command", "text"]);
  const after = holdUnregistered(before, new Set(["command", "text"]), reading());
  assertEquals(heldPiecesWarning(before, after, true), null);
});
