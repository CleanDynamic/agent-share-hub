// CS-14b: the client reads and writes none of the columns the drop migration removes, so each read works with the columns
// present (before the migration) and absent (after it): there is nothing to fall back from.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { storedSettings, parseProfileSettings } from "@/lib/profile/settings";

const COLUMNS = ["reproduction_count", "last_confirmed_at", "last_confirmed_model", "donation_enabled", "price_gbp", "level_visible", "build_reproductions", "user_progress"];

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "integrations" || name === "dev" || name === "test" || name === "__audit__" ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });

// content_items keeps its own money columns (it is not dropped); the builds and profiles paths are the ones that must be clear.
const KEPT_FOR_CONTENT_ITEMS = ["src/pages/Upload.tsx", "src/components/ProjectUploadForm.tsx", "src/lib/remix/createRemix.ts", "src/lib/content-detail/getCanonicalPayload.ts"];

describe("the client after CS-14b", () => {
  it("names no dropped column outside the content_items paths that keep theirs", () => {
    const hits: string[] = [];
    for (const path of files("src")) {
      if (KEPT_FOR_CONTENT_ITEMS.includes(path)) continue;
      const code = readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");
      for (const column of COLUMNS) if (new RegExp(`\\b${column}\\b`).test(code)) hits.push(`${path}: ${column}`);
    }
    expect(hits).toEqual([]);
  });

  it("reads profile settings with level_visible present or absent, and never writes it", () => {
    const before = parseProfileSettings({ feed_filter: "builds", level_visible: "only_me" });
    const after = parseProfileSettings({ feed_filter: "builds" });
    expect(before).toEqual(after);
    expect(Object.keys(storedSettings(before))).not.toContain("level_visible");
  });
});
