// LC-01: the shorter, exact words. Each test asserts the rule, not only the string.
import { describe, expect, it } from "vitest";

import { MENU_COPY } from "./componentMenus";
import { checkStatus, resultOpenWord, RESULT_TYPE_LABEL, type ResultFacts } from "./graph";
import { sessionDetailLines, sessionLengthOf } from "./sessionFacts";
import { appliedHeading, READER_SECTION_COPY } from "@/components/build/readerSections";
import { FULL_PROMPT_COPY } from "@/components/build/FullPromptWindow";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { WINDOW_PLACE_COPY } from "./windowPlace";

const facts = (over: Partial<ResultFacts>): ResultFacts => ({ link: null, mediaIds: [], file: null, model: null, ...over }) as ResultFacts;

describe("LC-01 words", () => {
  it("a session's length says the count without a label", () => {
    // TR-01: the length is the session window's "Length" section, no longer a line under the head.
    expect(sessionDetailLines({ extras: { messages: 3 } }, "reader")).toEqual([]);
    expect(sessionLengthOf({ extras: { messages: 3 } })).toBe("3 messages");
  });
  it("a check's status never says rounds", () => {
    expect(checkStatus({ passed: 38, total: 40, runAt: "2026-11-02" })?.line).toBe("Passed 38 of 40 · since 2 Nov");
    expect(checkStatus({ passed: 1, total: 1, runAt: null })?.line).toBe("Passed 1 of 1");
  });
  it("the place line says '1 of 6' and the step is said once, in the eyebrow", () => {
    expect(WINDOW_PLACE_COPY.stepOf(1, 6)).toBe("1 of 6");
  });
  it("what was added names the harness, and says 'What was added' with none", () => {
    expect(appliedHeading("claude_code")).toBe("What Claude Code added");
    expect(appliedHeading(null)).toBe(READER_SECTION_COPY.applied);
    expect(READER_SECTION_COPY.applied).toBe("What was added");
  });
  it("the short verbs keep the full meaning in their accessible names", () => {
    expect(MENU_COPY.removeTile).toBe("Remove");
    expect(MENU_COPY.removeStep("3")).toBe("Remove Step 3");
    expect(FULL_PROMPT_COPY.copy).toBe("Copy");
    expect(FULL_PROMPT_COPY.copyAria("Step 4")).toBe("Copy the prompt of Step 4");
    expect(STEP_WINDOW_COPY.comment).toBe("Comment");
    expect(STEP_WINDOW_COPY.commentOn("Step 4")).toBe("Comment on Step 4");
  });
  it("a result says what opens", () => {
    expect(resultOpenWord(facts({ detail: { kind: "deployed" } as ResultFacts["detail"] }))).toBe("Open site");
    expect(resultOpenWord(facts({ detail: { kind: "table" } as ResultFacts["detail"] }))).toBe("Open table");
    expect(resultOpenWord(facts({ link: {} } as unknown as Partial<ResultFacts>))).toBe("Open link");
    expect(resultOpenWord(facts({ file: {} } as unknown as Partial<ResultFacts>))).toBe("Open file");
    expect(resultOpenWord(facts({ detail: { kind: "text" } as ResultFacts["detail"] }))).toBe("Open");
    expect(RESULT_TYPE_LABEL.deployed).toBe("Deployed app");
  });
});
