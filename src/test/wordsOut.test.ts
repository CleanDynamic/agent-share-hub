/* CS-15 Part 3: the words CONNECTIVITY.md section 3 puts out never appear in copy.
   Scans every `*_COPY` object and the files that set page titles (`*Seo*`, the breadcrumb trail) for a string literal that uses one.
   Code is skipped: token names (`t.evidence`), identifiers, routes and queries are not strings with a space or a capital.
   Not scanned, on purpose: "run", "runs" and "ran" (an agent's schedule and a harness running a session, not proof), and
   "level" and "levels" (a decision's levels, a map's indent). */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const OUT = [
  "proof", "evidence", "reproduction", "reproductions", "reproduced", "re-confirm", "reconfirm", "re-confirmed", "verified",
  "score", "completeness", "xp", "streak", "badge", "badges", "trophy", "trophies", "challenge", "challenges", "bounty",
  "bounties", "reward", "rewards", "prize", "tip", "tips", "donate", "donation", "price", "earn", "earned", "maker", "makers",
  "publish", "published", "publishing", "anatomy", "topic", "topics",
];
const WORD = new RegExp(`(?<![\\w-])(${OUT.join("|")})(?![\\w-])`, "i");
/** Legacy pages that still carry the old words, kept with the reason. Each is CS-16's to remove or rename. */
const KNOWN: Record<string, string> = {};

const STRING = /"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|'((?:[^'\\\n]|\\.)*)'/g;
const COPY_START = /^\s*(?:export\s+)?const\s+[A-Z][A-Z0-9_]*COPY[A-Z0-9_]*\b/;

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (/\/(dev|__tests__|__audit__|integrations|legal)$/.test(path)) continue;
      files(path, out);
    } else if (/\.tsx?$/.test(name) && !/\.(test|spec|fixtures)\./.test(name)) out.push(path);
  }
  return out;
}

function copyStrings(path: string, whole: boolean): { line: number; text: string }[] {
  const found: { line: number; text: string }[] = [];
  let depth = 0;
  let inside = false;
  readFileSync(path, "utf8").split("\n").forEach((raw, index) => {
    const s = raw.trim();
    if (s.startsWith("//") || s.startsWith("*") || s.startsWith("/*") || s.startsWith("import ")) return;
    if (COPY_START.test(raw)) { inside = true; depth = 0; }
    if (inside) depth += (raw.match(/{/g) ?? []).length - (raw.match(/}/g) ?? []).length;
    if (inside || whole) {
      for (const m of raw.replace(/\/\/.*$/, "").matchAll(STRING)) {
        const text = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
        if (!/ /.test(text) && !/^[A-Z][a-z]/.test(text)) continue;
        if (text.startsWith("/")) continue;
        found.push({ line: index + 1, text });
      }
    }
    if (inside && depth <= 0 && !COPY_START.test(raw)) inside = false;
  });
  return found;
}

describe("CS-15: words that are out stay out of copy", () => {
  const all = files("src");
  const titleFiles = all.filter((p) => /Seo|breadcrumbTrail/.test(p));
  it("finds copy to scan", () => {
    expect(all.filter((p) => copyStrings(p, false).length > 0).length).toBeGreaterThan(20);
    expect(titleFiles.length).toBeGreaterThan(0);
  });
  it("no *_COPY object or route title uses a word from the out list", () => {
    const bad: string[] = [];
    for (const path of all) {
      for (const hit of copyStrings(path, titleFiles.includes(path))) {
        const m = WORD.exec(hit.text);
        if (m && !KNOWN[`${path}:${m[1].toLowerCase()}`]) bad.push(`${path}:${hit.line} "${m[1]}" in "${hit.text.slice(0, 80)}"`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("the scan catches a word that is out", () => {
    expect(WORD.test("Maker's figure")).toBe(true);
    expect(WORD.test("Publish blueprint")).toBe(true);
    expect(WORD.test("Post a build")).toBe(false);
  });
});
