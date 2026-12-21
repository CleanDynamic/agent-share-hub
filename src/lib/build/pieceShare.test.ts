import { describe, expect, it } from "vitest";

import { pieceShare } from "./pieceShare";
import { SHARE_DESCRIPTION_MAX } from "./shareMeta";

describe("what a piece's address says when it is shared", () => {
  it("names a step, then its build, and gives its own words", () => {
    expect(pieceShare({ name: "Step 4 · Build the homepage", title: "Build the homepage", text: "Write **the** hero first." }, "Bakery homepage")).toEqual({
      title: "Step 4 · Build the homepage · Bakery homepage",
      description: "Write the hero first.",
    });
  });

  it("adds a session's title to its number, and lists the steps in it", () => {
    expect(pieceShare({ name: "Session 2", title: "Deploy", inside: ["Set up Netlify", "", "Add the domain"] }, "Bakery homepage")).toEqual({
      title: "Session 2 · Deploy · Bakery homepage",
      description: "Set up Netlify, Add the domain",
    });
  });

  it("cuts long words at a word, and leaves the build's description to stand when there are none", () => {
    expect(pieceShare({ name: "Step 1", text: "word ".repeat(80) }, "B").description?.length).toBeLessThanOrEqual(SHARE_DESCRIPTION_MAX);
    expect(pieceShare({ name: "Part 1 · Design" }, null)).toEqual({ title: "Part 1 · Design · Untitled build", description: null });
  });
});
