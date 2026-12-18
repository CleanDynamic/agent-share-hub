// FX-03: the shared secret cases, through the browser's scanner. `supabase/functions/_shared/redact/cases.test.ts` runs the same
// cases through the server's redactor in Deno; this runs both paths here too, so a case the two read differently fails in one place.

import { describe, expect, it } from "vitest";

import { secretCases } from "../../supabase/functions/_shared/secrets/cases.ts";
import { findSecretSpans, SECRET_KINDS, secretKindLabel } from "../../supabase/functions/_shared/secrets/kinds.ts";
import { redactSecrets } from "../../supabase/functions/_shared/redact/index.ts";
import { locateSecrets, scanForSecrets } from "@/lib/secrets/scan";

const ORDER: string[] = SECRET_KINDS.map((kind) => kind.id);

describe("the shared secret cases", () => {
  for (const { name, text, kinds } of secretCases()) {
    it(name, () => {
      expect(findSecretSpans(text).map((span) => span.kind)).toEqual(kinds);
      // The browser: a label per secret, in order, and each label once in the list's order.
      const located = locateSecrets(text);
      expect(located.map((hit) => hit.kind)).toEqual(kinds.map(secretKindLabel));
      expect(scanForSecrets(text).map((hit) => hit.kind)).toEqual(ORDER.filter((id) => kinds.includes(id)).map(secretKindLabel));
      // A preview never holds the middle of what it masks. (A private key's preview is its header alone, whatever the block holds.)
      for (const hit of located) {
        const secret = text.slice(hit.start, hit.end);
        if (hit.kind === secretKindLabel("private_key_block")) expect(hit.preview).toMatch(/^-----BEGIN [A-Z ]+-----$/);
        else if (secret.length >= 16) expect(hit.preview).not.toContain(secret.slice(4, -4));
      }
      // The server: one marker per secret, in order.
      expect([...redactSecrets(text).text.matchAll(/\[REDACTED:([a-z_]+)\]/g)].map((m) => m[1])).toEqual(kinds);
    });
  }

  it("names every kind, and an unknown one by its id", () => {
    expect(new Set(ORDER).size).toBe(ORDER.length);
    for (const kind of SECRET_KINDS) expect(kind.label).toMatch(/^(a|an) /);
    expect(secretKindLabel("anthropic_key")).toBe("an Anthropic key");
    expect(secretKindLabel("retired_kind")).toBe("retired_kind");
  });
});
