// MC-15 Part 2: the connector's old words are gone from the site and the server. The words that replace them are the
// reference's (design/reference/connector/README.md, "Words"): a source is anything sent in, raw is unchanged, an AI
// composes a draft, and a harness is a connected tool, never an "app".

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { EXTRACT_PROMPT_TEXT } from "../../supabase/functions/mcp/extract.ts";
import { connectionsMeta } from "@/pages/site/drafts/draftsModel";

const ROOT = join(__dirname, "..", "..");
const SCANNED = ["src", "supabase/functions"];

/** The old wording, as the prompt lists it, in the forms it took. */
const OLD = [
  "verbatim and complete",
  "Sessions arrive through",
  "No connections",
  "a pipe, not an editor",
  "The connector is a pipe",
  "Sends the whole conversation",
  "The whole conversation, word for word",
  "put this conversation on",
] as const;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === "node_modules" || name === "fixtures") continue;
      out.push(...filesUnder(path));
    } else if (/\.(ts|tsx|md)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name)) {
      out.push(path);
    }
  }
  return out;
}

describe("MC-15 the words", () => {
  const files = SCANNED.flatMap((dir) => filesUnder(join(ROOT, dir)));

  it("scans the site and the server", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  for (const phrase of OLD) {
    it(`no longer says "${phrase}"`, () => {
      const found = files.filter((file) => readFileSync(file, "utf8").includes(phrase)).map((file) => relative(ROOT, file));
      expect(found).toEqual([]);
    });
  }

  it("counts connected tools, as the hub does", () => {
    expect(connectionsMeta(0)).toBe("No connected tools");
    expect(connectionsMeta(1)).toBe("1 connected tool");
    expect(connectionsMeta(4)).toBe("4 connected tools");
  });

  it("the extract prompt asks for a raw send, never calls the connector a pipe", () => {
    expect(EXTRACT_PROMPT_TEXT).toContain("A raw send is kept unchanged, apart from secrets removed");
    expect(EXTRACT_PROMPT_TEXT).not.toMatch(/\bpipe\b/);
  });
});
