// RP-10 Part 1: the words of design/reference/reposts/README.md, in everything the series says and in the files it added.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { SESSION_VIEWER_COPY } from "@/components/build/sessionViewer/sessionViewerCopy";
import { REPOST_COPY } from "./copy";

const OUT = /\b(re-?blog\w*|re-?tweet\w*|quote[- ]?post\w*|QRT|viral|reach|impressions?|shar(?:e|es|ed|ing))\b/i;

/** Every string an object holds, with its functions asked for theirs. */
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : typeof value === "function" ? strings((value as (...args: unknown[]) => unknown)(["Tom"], 2, 3)) : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
/** The strings a file shows, without its comments, its imports and what it is built of. */
const said = (source: string): string[] =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "")
    .replace(/^import[\s\S]*?;$/gm, "")
    .match(/"[^"\n]*"|`[^`]*`|>[^<>{}\n]+</g) ?? [];
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [join(dir, name)] : []));

describe("the words", () => {
  it.each([["REPOST_COPY", REPOST_COPY], ["SESSION_VIEWER_COPY", SESSION_VIEWER_COPY]])("%s: none of the ones left out, sentence case, no em dash", (_name, copy) => {
    const all = strings(copy);
    expect(all.length).toBeGreaterThan(20);
    expect(all.filter((words) => OUT.test(words))).toEqual([]);
    expect(all.filter((words) => words.includes("\u2014"))).toEqual([]);
    // "Add Your Words" is not how this site writes.
    expect(all.filter((words) => /^[A-Z][a-z]+ [A-Z][a-z]+ [A-Z]/.test(words))).toEqual([]);
  });

  it("none of them in the files the series added", () => {
    const wrong = ["src/components/reposts", "src/lib/reposts", "src/components/build/sessionViewer"].flatMap(files).flatMap((file) => said(readFileSync(file, "utf8")).filter((words) => OUT.test(words)).map((words) => `${file}: ${words}`));
    expect(wrong).toEqual([]);
  });

  it("says what the reference says on the screen", () => {
    const { thread } = REPOST_COPY;
    expect([REPOST_COPY.repost, REPOST_COPY.undo, REPOST_COPY.words, thread.add, thread.more, REPOST_COPY.attach, ...Object.values(REPOST_COPY.what), REPOST_COPY.followers, thread.place(3, 3), REPOST_COPY.earlier(1), REPOST_COPY.hideEarlier, SESSION_VIEWER_COPY.end, SESSION_VIEWER_COPY.previous, SESSION_VIEWER_COPY.next, SESSION_VIEWER_COPY.back]).toEqual([
      "Repost", "Undo repost", "Add your words", "Add another post", "Add to the thread", "Attach work", "This step", "This session", "Whole build", "Their post", "This post", "Followers", "Post 3 of 3", "1 earlier post", "Hide earlier posts", "End of session", "Previous session", "Next session", "Back to the session",
    ]);
  });
});
