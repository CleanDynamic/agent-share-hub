// =============================================================================
// What a text keeps before it is stored (TR-06)
// =============================================================================
// Every way a text or a plan is stored goes through textForStorage: a composed
// draft (draft.ts) and the app's own writes (src/lib/build/nodes.ts), as a
// command goes through commandForStorage. Secrets found in its heading, its
// words and its items are replaced by the marker redactSecrets leaves, and
// counted by kind in completeness.secrets_removed. Never a value.
//
// Running it again changes nothing: the count is read from the markers.
//
// PURE. No I/O. Imported by the edge functions and, by relative path, by src/.
// =============================================================================

import { secretsIn } from "../intake/readers/said.ts";
import { redactSecrets } from "../redact/index.ts";
import { withRemoved } from "./completeness.ts";

type Payload = Record<string, unknown>;

const isObj = (value: unknown): value is Payload => value !== null && typeof value === "object" && !Array.isArray(value);
const cleaned = (value: unknown): unknown => (typeof value === "string" ? redactSecrets(value).text : value);

/** A text's keys as they may be stored. Every other key is returned as it came. */
export function textForStorage<P extends Payload>(payload: P): P {
  const plan = isObj(payload.plan) ? payload.plan : null;
  const items = plan && Array.isArray(plan.items) ? plan.items.map((item) => (isObj(item) ? { ...item, text: cleaned(item.text) } : item)) : null;
  const next = {
    ...payload,
    ...("text" in payload ? { text: cleaned(payload.text) } : null),
    ...("heading" in payload ? { heading: cleaned(payload.heading) } : null),
    ...(plan && items ? { plan: { ...plan, items } } : null),
  };
  const said = (value: unknown): string => (typeof value === "string" ? value : "");
  // A list can stand both in the text and as items: an item the text already holds is not counted a second time.
  const apart = (items ?? []).map((item) => (isObj(item) ? said(item.text) : "")).filter((item) => !said(next.text).includes(item));
  return withRemoved(next, secretsIn(said(next.text), said(next.heading), ...apart));
}
