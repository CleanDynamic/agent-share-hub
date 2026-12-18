// SV-01 Part 4. The functions that used to answer anybody.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mayExport } from "../../../supabase/functions/generate-ai-pdf/access.ts";
import { githubApiUrl, parseGithubUrl } from "../../../supabase/functions/import-github-readme/github.ts";

const OWNER = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-8888-4777-8666-555555555555";

describe("SV-01 P4: generate-ai-pdf", () => {
  it("exports public approved posts for anyone", () => {
    expect(mayExport({ status: "approved", visibility: "public", creator_id: OWNER }, null)).toBe(true);
  });
  it.each([
    ["a draft", { status: "draft", visibility: "public" }],
    ["a pending post", { status: "pending", visibility: "public" }],
    ["a private post", { status: "approved", visibility: "private" }],
    ["an unlisted post", { status: "approved", visibility: "unlisted" }],
  ])("refuses %s to a stranger and an anonymous caller", (_n, p) => {
    expect(mayExport({ ...p, creator_id: OWNER }, OTHER)).toBe(false);
    expect(mayExport({ ...p, creator_id: OWNER }, null)).toBe(false);
  });
  it("lets the creator export their own", () => {
    expect(mayExport({ status: "draft", visibility: "private", creator_id: OWNER }, OWNER)).toBe(true);
  });
  it("is checked before anything is read or uploaded", () => {
    const src = readFileSync("supabase/functions/generate-ai-pdf/index.ts", "utf8");
    expect(src.indexOf("mayExport(post")).toBeGreaterThan(0);
    expect(src.indexOf("mayExport(post")).toBeLessThan(src.indexOf("buildPdf(payload)"));
  });
});

describe("SV-01 P4: import-github-readme", () => {
  it.each([
    ["https://github.com/o/r", { owner: "o", repo: "r" }],
    ["github.com/o/r", { owner: "o", repo: "r" }],
    ["https://github.com/o/r/blob/main/docs/a b.md", { owner: "o", repo: "r", filePath: "docs/a b.md" }],
  ])("accepts %s", (url, target) => {
    expect(parseGithubUrl(url)).toEqual(target);
  });

  it.each([
    "https://evil.example/github.com/o/r",
    "https://github.com.evil.example/o/r",
    "https://github.com@evil.example/o/r",
    "https://169.254.169.254/latest",
    "https://github.com/o",
    "https://github.com/o/r/blob/main/../../etc/passwd",
    "https://github.com/o/r/blob/main/%2e%2e/x",
    "ftp://github.com/o/r",
  ])("refuses %s", (url) => {
    expect(parseGithubUrl(url)).toBeNull();
  });

  it("only ever builds api.github.com addresses", () => {
    expect(githubApiUrl({ owner: "o", repo: "r" })).toBe("https://api.github.com/repos/o/r/readme");
    expect(githubApiUrl({ owner: "o", repo: "r", filePath: "docs/a b.md" })).toBe("https://api.github.com/repos/o/r/contents/docs/a%20b.md");
  });
});

describe("SV-01 P4: no module-level caller state", () => {
  it("keeps no caller data at module level in the functions this prompt changed", () => {
    for (const f of ["generate-ai-pdf"]) {
      const src = readFileSync(`supabase/functions/${f}/index.ts`, "utf8");
      expect(src, f).not.toMatch(/^(let|var) /m);
    }
  });
});
