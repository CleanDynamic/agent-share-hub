// =============================================================================
// buildgallery — the shared secret cases, through the redactor (FX-03)
// =============================================================================
// Run with:
//   deno test supabase/functions/_shared/redact/
//
// The same cases as src/test/secretCases.test.ts runs through the browser's
// scanner (_shared/secrets/cases.ts). Here each must come out of redactSecrets
// as exactly its kinds: one marker per secret, in order, a tally per kind in
// the shared list's order, and an untouched text when it has none.
// =============================================================================

import { assertEquals } from "jsr:@std/assert@^1.0.0";

import { secretCases } from "../secrets/cases.ts";
import { SECRET_KINDS } from "../secrets/kinds.ts";
import { redactSecrets } from "./index.ts";

const ORDER = SECRET_KINDS.map((kind) => kind.id);

for (const { name, text, kinds } of secretCases()) {
  Deno.test(`shared case: ${name}`, () => {
    const result = redactSecrets(text);
    const markers = [...result.text.matchAll(/\[REDACTED:([a-z_]+)\]/g)].map((m) => m[1]);
    assertEquals(markers, kinds);
    const counts = new Map<string, number>();
    for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    assertEquals(result.findings, ORDER.filter((id) => counts.has(id)).map((kind) => ({ kind, count: counts.get(kind)! })));
    if (kinds.length === 0) assertEquals(result.text, text);
  });
}
