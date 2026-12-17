// CM-06: the migration that lets a reply own its step, read as text. Written, not applied: Miles applies it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const file = readdirSync("supabase/migrations").find((name) => name.endsWith("_cm06_reply_steps.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");

describe("the CM-06 migration", () => {
  it("exists", () => expect(file).toBeTruthy());

  it("lets a step name no build only with a snapshot marked reply_step, and keeps every step that names one", () => {
    expect(code).toContain("DROP CONSTRAINT IF EXISTS post_attachments_step_columns");
    expect(code).toMatch(/build_id IS NOT NULL AND node_id IS NOT NULL AND session_key IS NULL AND media_path IS NULL/);
    expect(code).toMatch(/build_id IS NULL AND node_id IS NULL[\s\S]*snapshot ->> 'reply_step' = 'true'/);
  });

  it("takes a build-less step only on a reply, never a suggestion, before the build checks", () => {
    const branch = code.slice(code.indexOf("IF NEW.build_id IS NULL AND NEW.kind = 'step'"), code.indexOf("SELECT b.status"));
    expect(branch).toContain("IF _parent IS NULL");
    expect(branch).toContain("NEW.snapshot ? 'suggestion'");
    expect(branch).toContain("RETURN NEW");
  });

  it("keeps CS-10's rules: a reply attaches only its author's work, a draft travels as a copy", () => {
    expect(code).toContain("A reply can attach only your own work.");
    expect(code).toContain("Work from a draft needs a copy taken when it is attached.");
    expect(code).toContain("Only a reply can suggest an edit.");
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.check_post_attachment\(\) FROM PUBLIC, anon, authenticated/);
  });
});
