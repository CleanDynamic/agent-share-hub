// =============================================================================
// What a workflow file keeps before it is stored (TR-07)
// =============================================================================
// Every way a File with a workflow is stored goes through workflowForStorage: a
// composed draft (draft.ts) and the app's own writes (src/lib/build/nodes.ts), as
// a command goes through commandForStorage. A credential's name is kept. Its
// value, a token or an authentication header is replaced by the marker every
// redaction leaves and counted by kind, even where the platform says its export
// leaves them out. Running it again changes nothing.
//
// PURE. No I/O. Imported by the edge functions and, by relative path, by src/.
// =============================================================================

import { scrubCredentials } from "../intake/readers/scrub.ts";
import { redactSecrets } from "../redact/index.ts";
import { withRemoved } from "./completeness.ts";

type Payload = Record<string, unknown>;
const isObj = (value: unknown): value is Payload => value !== null && typeof value === "object" && !Array.isArray(value);

/** The strings of a workflow's own rows. Their keys are names (`credential` holds a name), so only the secret patterns apply. */
function withoutSecrets(value: unknown): unknown {
  if (typeof value === "string") return redactSecrets(value).text;
  if (Array.isArray(value)) return value.map(withoutSecrets);
  return isObj(value) ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutSecrets(item)])) : value;
}

/** The file's own text: JSON is cleaned by its keys, anything else by the secret patterns. */
function cleanText(text: string): { text: string; removed: { kind: string; count: number }[] } {
  try {
    const { value, findings } = scrubCredentials(JSON.parse(text) as unknown);
    const removed = [...findings].map(([kind, count]) => ({ kind, count }));
    return { text: removed.length > 0 ? JSON.stringify(value, null, 2) : text, removed };
  } catch {
    const { text: clean, findings } = redactSecrets(text);
    return { text: clean, removed: findings.map(({ kind, count }) => ({ kind, count })) };
  }
}

/** A File's keys as they may be stored. One that is no workflow is returned as it came. */
export function workflowForStorage<P extends Payload>(payload: P): P {
  if (!isObj(payload.workflow)) return payload;
  const next = { ...payload, workflow: withoutSecrets(payload.workflow) };
  if (typeof payload.text !== "string") return next;
  const file = cleanText(payload.text);
  return withRemoved({ ...next, text: file.text }, file.removed);
}
