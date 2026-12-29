// CM-03: the four kinds, how a title and answers become words, and how an old post's first line is still its title.

import { describe, expect, it } from "vitest";

import { EXPLAIN_TERMS_LINE, KIND_COPY, POST_KINDS, answersFromWords, bodyOf, headingOf, kindFromStillOpen, kindLine, kindOf, missingForPost, offersAnswered, splitPost, storedWords } from "./kinds";

describe("the four kinds", () => {
  it("are Ask for help, Request a build, Ask for feedback and Discuss, and only Discuss is never answered", () => {
    expect(POST_KINDS.map((kind) => KIND_COPY[kind].name)).toEqual(["Ask for help", "Request a build", "Ask for feedback", "Discuss"]);
    expect(POST_KINDS.filter((kind) => !KIND_COPY[kind].answerable)).toEqual(["discuss"]);
    expect(offersAnswered({ kind: "discuss" })).toBe(false);
    expect(offersAnswered({ kind: "ask_for_help" })).toBe(true);
    // Before the migration a post has no kind and reads as Discuss: nothing offers Answered on it.
    expect(offersAnswered({ kind: null })).toBe(false);
  });

  it("makes What have you tried optional in Ask for help, with the hint that not knowing is fine", () => {
    const tried = KIND_COPY.ask_for_help.questions.find((question) => question.key === "tried");
    expect(tried?.optional).toBe(true);
    expect(tried?.hint).toBe("It's fine if you don't know where to start.");
    expect(KIND_COPY.ask_for_help.questions.filter((question) => !question.optional)).toHaveLength(1);
  });

  it("RE-11: writes each detail of a help post under its own label, and none is required", () => {
    const answers = { stuck: "It stops.", error: "ERR_MODULE_NOT_FOUND", madeWith: "Claude Code, Opus 5.5", example: "npm start", removed: "The client's name" };
    expect(bodyOf({ kind: "ask_for_help", answers, explainTerms: false })).toBe(
      "What are you trying to do, and where are you stuck?\nIt stops.\n\nThe exact error\nERR_MODULE_NOT_FOUND\n\nMade with\nClaude Code, Opus 5.5\n\nAn example\nnpm start\n\nTaken out for privacy\nThe client's name",
    );
  });

  it("needs work only for Ask for feedback", () => {
    expect(POST_KINDS.filter((kind) => KIND_COPY[kind].needsWork)).toEqual(["ask_for_feedback"]);
  });

  it("maps still_open as the migration does", () => {
    expect(kindFromStillOpen(true)).toBe("ask_for_help");
    expect(kindFromStillOpen(false)).toBe("discuss");
    expect(kindOf({})).toBe("discuss");
  });

  it("puts the kind above a root post's title and above nothing else", () => {
    expect(kindLine({ kind: "request_a_build", parentId: null })).toBe("Request a build");
    expect(kindLine({ kind: "request_a_build", parentId: "p" })).toBeNull();
    expect(kindLine({ kind: null, parentId: null })).toBeNull();
  });
});

describe("a post's title and words", () => {
  it("reads the title column when there is one, and the first line of an older post when there is not", () => {
    expect(splitPost({ title: "Sign-in fails", body: "On Vercel only." })).toEqual({ heading: "Sign-in fails", text: "On Vercel only." });
    expect(splitPost({ title: null, body: "Sign-in fails\nOn Vercel only." })).toEqual({ heading: "Sign-in fails", text: "On Vercel only." });
    expect(headingOf({ title: "  ", body: "First line\nrest" })).toBe("First line");
  });

  it("stores the title first in the body until the columns are there, and as its own field after", () => {
    expect(storedWords("Title", "Words", false)).toEqual({ title: null, body: "Title\nWords" });
    expect(storedWords("Title", "", false)).toEqual({ title: null, body: "Title" });
    expect(storedWords("Title", "Words", true)).toEqual({ title: "Title", body: "Words" });
    // What is stored reads back as the same heading either way.
    const before = storedWords("Title", "Words", false);
    expect(splitPost(before)).toEqual(splitPost(storedWords("Title", "Words", true)));
  });

  it("makes a draft of words only into a title and a first answer", () => {
    expect(answersFromWords("Didn't work at Step 3.\n\nIt stops.", "ask_for_help")).toEqual({ title: "Didn't work at Step 3.", answers: { stuck: "It stops." } });
    expect(answersFromWords("Only a title", "discuss")).toEqual({ title: "Only a title", answers: {} });
  });
});

describe("the words a kind's answers become", () => {
  it("labels each answered question on a line of its own, and leaves out an empty optional one", () => {
    expect(bodyOf({ kind: "ask_for_help", answers: { stuck: "It stops.", tried: "  " }, explainTerms: false })).toBe("What are you trying to do, and where are you stuck?\nIt stops.");
    expect(bodyOf({ kind: "ask_for_help", answers: { stuck: "It stops.", tried: "Nothing yet." }, explainTerms: false })).toBe("What are you trying to do, and where are you stuck?\nIt stops.\n\nWhat have you tried?\nNothing yet.");
  });

  it("has no label for a kind with one question, and adds the explain line last", () => {
    expect(bodyOf({ kind: "ask_for_feedback", answers: { feedback: "Is it clear?" }, explainTerms: true })).toBe(`Is it clear?\n\n${EXPLAIN_TERMS_LINE}`);
  });

  it("says what is missing, in the order the window asks", () => {
    const base = { kind: "ask_for_help" as const, title: "", answers: {}, explainTerms: false, workCount: 0 };
    expect(missingForPost(base)).toBe("Say what your post is about.");
    expect(missingForPost({ ...base, title: "T" })).toBe('Answer "What are you trying to do, and where are you stuck?"');
    expect(missingForPost({ ...base, title: "T", answers: { stuck: "x" } })).toBeNull();
    expect(missingForPost({ ...base, kind: "ask_for_feedback", title: "T", answers: { feedback: "x" } })).toBe("Attach the work you want feedback on.");
    expect(missingForPost({ ...base, kind: "ask_for_feedback", title: "T", answers: { feedback: "x" }, workCount: 1 })).toBeNull();
    expect(missingForPost({ ...base, title: "x".repeat(141), answers: { stuck: "x" } })).toMatch(/140/);
  });
});
