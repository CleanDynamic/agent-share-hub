// CM-11, Miles' answer 4: a profile's spaces count runners where they looked only for moderators. The migration is read as text
// (written, not applied); the reader keeps working before it.

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { toProfileSide } from "@/lib/profile/profileSide";
import { STANDING_LABEL } from "@/pages/site/profile/profileFeedModel";

const names = readdirSync("supabase/migrations").sort();
const file = names.find((name) => name.endsWith("_cm11_runner_standing.sql"));
const code = (file ? readFileSync(`supabase/migrations/${file}`, "utf8") : "").replace(/--[^\n]*/g, "");

describe("CM-11: runners on a profile", () => {
  it("comes after CM-10, and refuses to run without the runner role", () => {
    expect(file).toBeTruthy();
    expect(names.indexOf(file!)).toBeGreaterThan(names.findIndex((name) => name.endsWith("_cm10_spaces.sql")));
    expect(code).toMatch(/pg_get_constraintdef\(c\.oid\) ~ '''runner'''[\s\S]*?RAISE EXCEPTION/);
  });

  it("patches get_profile_side from its live text: a runner's standing is runner, listed first, and an unchanged text stops it", () => {
    expect(code).toMatch(/pg_get_functiondef\('public\.get_profile_side\(text\)'::regprocedure\)/);
    expect(code).toContain("CASE WHEN m.role = ''runner'' THEN ''runner'' WHEN");
    expect(code).toContain("ORDER BY (m.role = ''runner'') DESC, (s.creator_id = who.user_id) DESC");
    expect(code).toMatch(/IF _new = _def[\s\S]*?RAISE EXCEPTION/);
    expect(code).toMatch(/EXECUTE _new;/);
  });

  it("reads a runner's standing and writes the role out", () => {
    const side = toProfileSide({ spaces: [{ slug: "apps", name: "Apps and coding", standing: "runner" }, { slug: "evals", name: "Evals", standing: "moderator" }, { slug: "x", name: "X", standing: "boss" }] });
    expect(side?.spaces.map((space) => space.standing)).toEqual(["runner", "moderator", "member"]);
    expect(STANDING_LABEL.runner).toBe("Runs this space");
  });
});
