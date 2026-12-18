// MC-04: the build format, from the site's side.
//
// - files.ts and the public copies under public/format/openbuilds-build/v1/ are what scripts/format-files.mjs writes from
//   _shared/format/: one copy of each file, typed once.
// - The schema's field keys per kind are the section keys of src/lib/build/tileSections.ts, minus the sections that are
//   relations (a link in the format, not a field).
// - src/ imports the checker through the shared path, as it imports _shared/secrets/.
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { sectionsOf, TILE_KINDS, type TileKind } from "@/lib/build/tileSections";
import { checkBuild, FORMAT_FILES, FORMAT_SCHEMA, MAX_COMPOSED_CHARS, PIECE_KINDS } from "../../supabase/functions/_shared/format/index.ts";
import { FORMAT_FILE_NAMES, filesModule } from "../../scripts/format-files.mjs";

const root = join(__dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** Sections worked out from other tiles: links in the format. */
const RELATIONS = new Set(["uses", "outputs", "madeBy", "place", "inside", "versions", "together", "prompts", "extras"]);
/** The section a step carries in `text` or `model` rather than in `fields`. */
const STEP_OWN: Partial<Record<TileKind, string[]>> = { prompt: ["prompt", "model"], manual: ["done"], check: ["tested"] };

describe("MC-04: the build format", () => {
  it("files.ts is what the script writes from the files", () => {
    expect(read("supabase/functions/_shared/format/files.ts")).toBe(filesModule());
  });

  it("the site serves the same files under /format/openbuilds-build/v1/", () => {
    for (const name of FORMAT_FILE_NAMES) {
      expect(read(`public/format/openbuilds-build/v1/${name}`), name).toBe(read(`supabase/functions/_shared/format/${name}`));
    }
    expect(Object.keys(FORMAT_FILES)).toEqual(FORMAT_FILE_NAMES);
  });

  it("each kind's fields are its tile's section keys, without the relations", () => {
    const defs = (FORMAT_SCHEMA as { $defs: Record<string, { properties: Record<string, unknown> }> }).$defs;
    const kinds = [...(PIECE_KINDS as readonly string[]).filter((k) => k !== "command" && k !== "text"), "prompt", "manual", "check"];
    for (const kind of kinds) {
      expect(TILE_KINDS).toContain(kind);
      const own = new Set(STEP_OWN[kind as TileKind] ?? []);
      const sections = sectionsOf(kind as TileKind).map((s) => s.key).filter((k) => !RELATIONS.has(k) && !own.has(k));
      expect(Object.keys(defs[`fields_${kind}`].properties), kind).toEqual(sections);
    }
  });

  it("src/ can check a document with the shared checker", () => {
    const iht = JSON.parse(FORMAT_FILES["examples/iht.json"]);
    const result = checkBuild(iht);
    expect(result.errors).toEqual([]);
    expect(result.size.max_chars).toBe(MAX_COMPOSED_CHARS);
  });
});
