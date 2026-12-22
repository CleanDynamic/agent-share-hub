import { describe, expect, it } from "vitest";

import { askedAt, editReferences, insertReference, pastedAddress, placedReferences, plainWords, segmentsOf, unfold, writeReference } from "./references";

const STEP = "[Step 4 · Build the homepage](/b2/bakery#node-a1)";
/** The filter `piece_relations` finds a `mentioned_in` address with (20270102120000_cn00_relations_reads_watches.sql). */
const VIEW = /\/b2\/([a-z0-9-]+)(#(?:node|session|part)-[A-Za-z0-9%._~-]+)?/g;

describe("a reference in text", () => {
  it("keeps an address the mentioned_in view reads, whole", () => {
    const kept = `See ${writeReference({ words: "Step 4 · Build [the] homepage", to: "/b2/bakery#node-a1" })}.`;
    const found = [...kept.matchAll(VIEW)].map((match) => [match[1], match[2]]);
    expect(found).toEqual([["bakery", "#node-a1"]]);
    expect(plainWords(kept)).toBe("See Step 4 · Build (the) homepage.");
  });

  it("only links to this site", () => {
    expect(segmentsOf("[x](https://evil.example) [y](javascript:alert(1)) https://evil.example/b2/a")).toEqual([
      { kind: "text", text: "[x](https://evil.example) [y](javascript:alert(1)) https://evil.example/b2/a" },
    ]);
  });
});

describe("editing the words a box shows", () => {
  it("keeps a reference while the text around it changes", () => {
    const kept = `See ${STEP} now`;
    const { shown } = placedReferences(kept);
    expect(editReferences(kept, `Do ${shown}`, 3)).toBe(`Do See ${STEP} now`);
    expect(editReferences(kept, `${shown}!`)).toBe(`${kept}!`);
  });

  it("makes a reference plain words once it is edited", () => {
    const kept = `See ${STEP} now`;
    expect(editReferences(kept, "See Step 4 · Build the page now", 27)).toBe("See Step 4 · Build the page now");
  });

  it("keeps the right one when the same letter is typed beside it", () => {
    // "S" typed before "Step": the cursor says it went before, not inside.
    expect(editReferences(STEP, "SStep 4 · Build the homepage", 1)).toBe(`S${STEP}`);
    // "e" typed after "homepage".
    expect(editReferences(STEP, "Step 4 · Build the homepagee")).toBe(`${STEP}e`);
  });

  it("puts a picked one in place of what was typed, and says where the cursor goes", () => {
    const first = insertReference("See Step 4", 4, 10, { words: "Step 4 · Build the homepage", to: "/b2/bakery#node-a1" });
    expect(first.kept).toBe(`See ${STEP} `);
    expect(placedReferences(first.kept).shown).toHaveLength(first.caret);
    const second = insertReference(`${first.kept}by @ma`, first.caret + 3, first.caret + 6, { words: "@maya", to: "/profile/maya" });
    expect(second.kept).toBe(`See ${STEP} by [@maya](/profile/maya) `);
  });
});

describe("what opens the list", () => {
  it("reads a handle, a step and the start of a title", () => {
    expect(askedAt("ask @ma", 7)).toEqual({ kind: "person", start: 4, query: "ma" });
    expect(askedAt("ask @m", 6)).toBeNull();
    expect(askedAt("In Step 4", 9)).toEqual({ kind: "step", start: 3, query: "4" });
    expect(askedAt("in step 4", 9)).toEqual({ kind: "step", start: 3, query: "4" });
    expect(askedAt("one step", 8)?.kind).not.toBe("step");
    expect(askedAt("like Bakery home", 16)).toEqual({ kind: "title", phrases: [{ start: 0, text: "like Bakery home" }, { start: 5, text: "Bakery home" }] });
  });

  it("is quiet for ordinary words, after a space and beside a reference", () => {
    expect(askedAt("with", 4)).toBeNull();
    expect(askedAt("Bakery ", 7)).toBeNull();
    const { shown } = placedReferences(STEP);
    expect(askedAt(STEP, shown.length)).toBeNull();
    expect(askedAt(STEP, 6)).toBeNull();
  });
});

describe("pasted links", () => {
  it("reads an address on this site, with its hash", () => {
    expect(pastedAddress("https://openbuilds.ai/b2/bakery?tab=map#node-a1")).toEqual({ to: "/b2/bakery#node-a1", card: true });
    expect(pastedAddress("https://openbuilds.ai/b2/bakery")).toEqual({ to: "/b2/bakery", card: true });
    expect(pastedAddress("https://openbuilds.ai/b2/bakery#comment-9")).toEqual({ to: "/b2/bakery#comment-9", card: false });
    expect(pastedAddress("https://openbuilds.ai/b2/bakery/lineage")).toBeNull();
    expect(pastedAddress("https://notopenbuilds.ai/b2/bakery")).toBeNull();
  });

  it("makes at most three cards, each once, and leaves the fourth as a link", () => {
    const link = (id: string) => `https://openbuilds.ai/b2/bakery#node-${id}`;
    const { text, cards } = unfold(`Look:\n${link("a")}\n${link("a")}\n${link("b")}\n${link("c")}\n${link("d")}`);
    expect(cards).toEqual(["/b2/bakery#node-a", "/b2/bakery#node-b", "/b2/bakery#node-c"]);
    expect(text).toBe(`Look:\n\n${link("d")}`);
  });

  it("takes a link off the end of its line and keeps one in a sentence", () => {
    const link = "https://openbuilds.ai/b2/bakery#node-a";
    expect(unfold(`Same fix as here ${link}`)).toEqual({ text: "Same fix as here", cards: ["/b2/bakery#node-a"] });
    expect(unfold(`See ${link}, it works`).text).toBe(`See ${link}, it works`);
    expect(unfold(link).text).toBe("");
  });

  it("does not unfold a reference picked from the list", () => {
    expect(unfold(`See ${STEP}`)).toEqual({ text: `See ${STEP}`, cards: [] });
  });
});
