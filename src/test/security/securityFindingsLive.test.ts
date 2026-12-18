// The 27 November security findings, as they can be applied to the live database: the original's statements, less exactly
// the transaction control, the six tables the live database does not have, and the retired XP function.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "supabase/migrations";
const statements = (file: string) =>
  readFileSync(`${DIR}/${file}`, "utf8")
    .replace(/--[^\n]*/g, "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

const original = statements("20261127120000_security_findings.sql");
const live = statements("20261225120000_security_findings_live.sql");
const MISSING = ["canvas_arrows", "canvas_stages", "bounty_me_too", "bounty_responses", "bounty_response_verifications", "request_claims"];

describe("security_findings_live", () => {
  it("holds no transaction control, and does not name the missing tables or the retired XP function", () => {
    const text = live.join("\n");
    expect(text).not.toMatch(/^\s*(BEGIN|COMMIT)\s*;/m);
    for (const table of MISSING) expect(text).not.toContain(`public.${table}`);
    expect(text).not.toContain("rc_xp_solution_accepted");
  });

  it("is the original, less only those parts", () => {
    const flat = (text: string) => text.replace(/\s+/g, " ").trim();
    let expected = flat(original.join("\n"))
      .replace(/^BEGIN; /, "")
      .replace(/ COMMIT;$/, "")
      .replace(/CREATE OR REPLACE FUNCTION public\.rc_xp_solution_accepted\(\).*?\$function\$; /, "");
    for (const table of MISSING) {
      expected = expected.replace(new RegExp(`(DROP POLICY IF EXISTS "[^"]+" ON public\\.${table}; )+CREATE POLICY "[^"]+" ON public\\.${table}\\b[^;]*; `), "");
    }
    expect(flat(live.join("\n"))).toBe(expected);
  });

  it("keeps the helpers, the content item rule, the storage rules and the tool submission rule", () => {
    const text = live.join("\n");
    for (const name of ["public.can_read_item(", "public.can_read_item_body(", "public.try_uuid(", "public.content_file_item("]) expect(text).toContain(name);
    expect(text).toContain('CREATE POLICY "Anyone can view approved content" ON public.content_items');
    expect(text).toContain('CREATE POLICY "Creators upload their items\' files" ON storage.objects');
    expect(text).toContain('CREATE POLICY "Authenticated users can submit tools" ON public.ai_tools_registry');
  });
});
