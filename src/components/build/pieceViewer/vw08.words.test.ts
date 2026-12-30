// VW-08 Part 2: the viewers' words. Every string is in a `*_COPY`, sentence case, no em dash, no "run"; and what a viewer draws says none
// of it in its own file.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { CODE_VIEWER_COPY } from "../codeViewer/codeViewerCopy";
import { DATASET_VIEWER_COPY } from "../datasetViewer/datasetViewerCopy";
import { OUTPUT_VIEWER_COPY } from "../outputViewer/outputViewerCopy";
import { REBUILD_VIEWER_COPY } from "../rebuildViewer/rebuildViewerCopy";
import { RESULT_VIEWER_COPY } from "../resultViewer/resultViewerCopy";
import { SESSION_VIEWER_COPY } from "../sessionViewer/sessionViewerCopy";
import { STEP_VIEWER_COPY } from "../stepViewer/stepViewerCopy";
import { SUGGESTION_VIEWER_COPY } from "../suggestionViewer/suggestionViewerCopy";

const COPY = { CODE_VIEWER_COPY, DATASET_VIEWER_COPY, OUTPUT_VIEWER_COPY, REBUILD_VIEWER_COPY, RESULT_VIEWER_COPY, SESSION_VIEWER_COPY, STEP_VIEWER_COPY, SUGGESTION_VIEWER_COPY };
const wordsOf = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(wordsOf) : []);

describe("the words", () => {
  it.each(Object.entries(COPY))("%s", (_name, copy) => {
    for (const words of wordsOf(copy)) {
      expect(words).not.toMatch(/[—–]|\bruns?\b/i);
      // Sentence case: a capital after the first word is a name's, and none of these has one but the site's own Step.
      expect(words.split(/[.?!] /).flatMap((sentence) => sentence.split(" ").slice(1)).filter((word) => /^[A-Z][a-z]/.test(word) && word !== "Step")).toEqual([]);
    }
  });
  it("are in the copy files and nowhere else", () => {
    const root = join(process.cwd(), "src/components/build");
    const said = readdirSync(root)
      .filter((folder) => folder.endsWith("Viewer"))
      .flatMap((folder) => readdirSync(join(root, folder)).filter((file) => file.endsWith(".tsx") && !/test/.test(file)).map((file) => join(root, folder, file)))
      .flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .filter((line) => /(aria-label|title|placeholder|label|alt)="[A-Z]|>[A-Z][a-z]+( [a-z]+)*<\/|label: "[A-Z]|toast(\.\w+)?\("/.test(line))
          .map((line) => `${file.slice(root.length)}: ${line.trim()}`),
      );
    expect(said).toEqual([]);
  });
});
