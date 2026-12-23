// =============================================================================
// What a command keeps before it is stored (TR-05)
// =============================================================================
// Every way a command is stored goes through commandForStorage: a composed
// draft (draft.ts) and the app's own writes (src/lib/build/nodes.ts). The
// session readers do the same as they read (_shared/intake/readers/pieces.ts).
//
//   where     a label, "project root" or a folder's name. A full path says
//             whose computer it was, so only its last folder is kept.
//   secrets   found in the command and in what it printed, replaced by the
//             marker redactSecrets leaves, and counted by kind in
//             completeness.secrets_removed. Never a value.
//
// Running it again changes nothing: the count is read from the markers.
//
// PURE. No I/O. Imported by the edge functions and, by relative path, by src/.
// =============================================================================

import { secretsIn, whereOf } from "../intake/readers/said.ts";
import { redactSecrets } from "../redact/index.ts";

type Payload = Record<string, unknown>;

const isObj = (value: unknown): value is Payload => value !== null && typeof value === "object" && !Array.isArray(value);

/** Both counts of what was removed, by kind; the larger where both name one. */
function removedOf(given: unknown, found: readonly { kind: string; count: number }[]): { kind: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const one of [...(Array.isArray(given) ? given : []), ...found]) {
    if (!isObj(one) || typeof one.kind !== "string" || typeof one.count !== "number") continue;
    counts.set(one.kind, Math.max(counts.get(one.kind) ?? 0, one.count));
  }
  return [...counts].map(([kind, count]) => ({ kind, count }));
}

/** A command's keys as they may be stored. Every other key is returned as it came; a payload with no command is returned itself. */
export function commandForStorage<P extends Payload>(payload: P): P {
  if (typeof payload.command !== "string") return payload;
  const command = redactSecrets(payload.command).text;
  const output = isObj(payload.output) && typeof payload.output.text === "string" ? { ...payload.output, text: redactSecrets(payload.output.text).text } : payload.output;
  const completeness = isObj(payload.completeness) ? payload.completeness : {};
  const removed = removedOf(completeness.secrets_removed, secretsIn(command, isObj(output) ? (output.text as string | undefined) : null));
  const where = typeof payload.where === "string" ? whereOf(payload.where.trim(), null) : payload.where;
  return {
    ...payload,
    command,
    ...(output !== undefined ? { output } : null),
    ...("where" in payload ? { where } : null),
    ...(removed.length > 0 ? { completeness: { ...completeness, secrets_removed: removed } } : null),
  };
}

/**
 * The keys a format command holds, as the payload stores them: its text under `command`, the rest under their own names. A command run
 * by hand (a manual step) and one a step asked for are stored the same way.
 */
export function commandPayloadOf(command: Payload): Payload {
  const { text, ...rest } = command;
  return { ...rest, command: typeof text === "string" ? text : "" };
}
