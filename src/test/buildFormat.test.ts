// MC-04: the build format, from the site's side.
//
// - files.ts and the public copies under public/format/openbuilds-build/v1/ are what scripts/format-files.mjs writes from
//   _shared/format/: one copy of each file, typed once.
// - The schema's field keys per kind are the section keys of src/lib/build/tileSections.ts, minus the sections that are
//   relations (a link in the format, not a field).
// - src/ imports the checker through the shared path, as it imports _shared/secrets/.
// - classification.json is the taxonomy's selectable ids and labels for the four facets a build carries. After a change
//   to src/lib/classify/taxonomy.ts or the tools registry, write it again with
//     UPDATE_FORMAT=1 npx vitest run src/test/buildFormat.test.ts && node scripts/format-files.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { sectionsOf, TILE_KINDS, type TileKind } from "@/lib/build/tileSections";
import { AUTONOMY_VALUES, BUILT_VALUES, METHOD_VALUES, STACK_VALUES, type TaxonomyValue } from "@/lib/classify/taxonomy";
import { checkBuild, FORMAT_FILES, FORMAT_SCHEMA, MAX_COMPOSED_CHARS, PIECE_KINDS } from "../../supabase/functions/_shared/format/index.ts";
import { FORMAT_FILE_NAMES, filesModule, withClassificationTable } from "../../scripts/format-files.mjs";

const root = join(__dirname, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** Sections worked out from other tiles: links in the format. */
const RELATIONS = new Set(["uses", "outputs", "madeBy", "place", "inside", "versions", "together", "prompts", "extras"]);
/** The section a step carries in `text` or `model` rather than in `fields`. */
const STEP_OWN: Partial<Record<TileKind, string[]>> = { prompt: ["prompt", "model"], manual: ["done"], check: ["tested"] };

/** The ids a document's classification may name, with their labels, by facet. */
function classificationIds(): string {
  const pairs = (values: readonly TaxonomyValue[]) => values.filter((v) => v.selectable).map((v) => ({ id: v.id, label: v.label }));
  const doc = { built: pairs(BUILT_VALUES), method: pairs(METHOD_VALUES), autonomy: pairs(AUTONOMY_VALUES), stack: pairs(STACK_VALUES) };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

describe("MC-04: the build format", () => {
  it("classification.json is the taxonomy's selectable ids and labels", () => {
    const path = "supabase/functions/_shared/format/classification.json";
    if (process.env.UPDATE_FORMAT) writeFileSync(join(root, path), classificationIds());
    expect(read(path)).toBe(classificationIds());
  });

  it("the guide's table of ids is written from classification.json", () => {
    const guide = read("supabase/functions/_shared/format/guide.md");
    expect(guide).toBe(withClassificationTable(guide, JSON.parse(read("supabase/functions/_shared/format/classification.json"))));
  });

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

  it("the site lets any origin read /format/* and nothing else, never with credentials", () => {
    // Settings only: the comments name these headers to say why.
    const toml = read("netlify.toml").split("\n").filter((line) => !line.trim().startsWith("#")).join("\n");
    const blocks = toml.split("[[headers]]").slice(1);
    const format = blocks.find((b) => /for = "\/format\/\*"/.test(b)) ?? "";
    expect(format).toMatch(/Access-Control-Allow-Origin = "\*"/);
    expect(format).toMatch(/Access-Control-Allow-Methods = "GET, HEAD, OPTIONS"/);
    expect(toml).not.toMatch(/Access-Control-Allow-Credentials/);
    // No other path on the site is opened to other origins.
    expect(blocks.filter((b) => /Access-Control-Allow-Origin/.test(b))).toEqual([format]);
  });

  it("src/ can check a document with the shared checker", () => {
    const iht = JSON.parse(FORMAT_FILES["examples/iht.json"]);
    const result = checkBuild(iht);
    expect(result.errors).toEqual([]);
    expect(result.size.max_chars).toBe(MAX_COMPOSED_CHARS);
  });

  it("RE-07: the method has the read-through, the offer and the comparing, and the document has no field for a copy", () => {
    const method = FORMAT_FILES["after-writing.md"];
    const section = (name: string) => method.split(`\n## ${name}\n`)[1]?.split("\n## ")[0] ?? "";
    expect(section("The read-through")).toContain("three times at most");
    expect(section("The copy")).toContain("I can have a fresh agent make this from the build alone, then compare the two. It uses your own allowance and may take a while. All of it, or one part?");
    expect(section("The copy")).toContain("Only on a yes.");
    expect(section("Comparing the two")).toContain("**the same**, **different**, or **couldn't tell**");
    expect(section("Comparing the two")).toContain("Never write in a title, a description, a step or a gap that a copy was made");
    const names: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (typeof value !== "object" || value === null) return;
      for (const [key, inside] of Object.entries(value)) {
        if (key === "properties" && typeof inside === "object" && inside !== null) names.push(...Object.keys(inside));
        walk(inside);
      }
    };
    walk(FORMAT_SCHEMA);
    expect(names.length).toBeGreaterThan(50);
    expect(names.filter((name) => /copy|copied|read_through|fidelity|compared|attempt/i.test(name))).toEqual([]);
  });
});
