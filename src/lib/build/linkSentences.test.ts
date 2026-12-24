// LP-04 Part 2: a link of the build as a sentence, and what its chips change.
import { describe, expect, it } from "vitest";

import { buildLinksOf, type BuildLink, type BuildLinkPart } from "./buildLinks";
import { linkBits, newBuildLink, partAt, saysEnough, withLinkPart, type LinkNames } from "./linkSentences";
import { bitsText } from "./teamLinks";

const NAMES: Record<string, string> = { s3: "Step 3", s14: "Step 14", s15: "Step 15", s16: "Step 16", a1: "Issue reader v1", a2: "Repro writer v1", k4: "Session 4", k5: "Session 5", k6: "Session 6" };
const NUMBERS: Record<string, number> = { k4: 4, k5: 5, k6: 6 };
const numberOf = (key: string) => NUMBERS[key];
const nameOf: LinkNames = (part: BuildLinkPart) => ("node" in part ? (NAMES[part.node] ?? null) : "key" in part ? (NAMES[part.key] ?? null) : null);
const step = (node: string) => ({ type: "step" as const, node });
const session = (key: string) => ({ type: "session" as const, key });
const link = (over: Partial<BuildLink> & Pick<BuildLink, "kind" | "parts">): BuildLink => ({ id: "l", source: "you_said", intent: "recorded", ...over });
const read = (one: BuildLink, builder = false) => bitsText(linkBits(one, { nameOf, numberOf, builder }));
const beside = [session("k4"), session("k5"), session("k6")];

describe("LP-04: links read as sentences", () => {
  it("says what was recorded", () => {
    expect(read(link({ kind: "parallel", parts: beside, joinedIn: { node: "s14" } }))).toBe("Sessions 4, 5 and 6 ran beside each other. Their work came together in Step 14.");
    expect(read(link({ kind: "parallel", parts: beside, joinedIn: "not_applicable" }))).toBe("Sessions 4, 5 and 6 ran beside each other. Their work stayed separate.");
    expect(read(link({ kind: "each", parts: [step("s3"), { type: "agent", node: "a1" }, { type: "agent", node: "a2" }] }))).toBe("Step 3 started one Issue reader v1 or Repro writer v1 for each task.");
    expect(read(link({ kind: "each", parts: [step("s3")] }))).toBe("Step 3 started one agent for each task.");
    expect(read(link({ kind: "waits", parts: [session("k6"), step("s14")] }))).toBe("Session 6 waited for Step 14.");
    expect(read(link({ kind: "combines", parts: [step("s15"), step("s16")], joinedIn: { node: "s14" } }))).toBe("Step 15 and Step 16 were combined in Step 14.");
    expect(read(link({ kind: "sends", parts: [step("s15"), step("s16")] }))).toBe("Step 15 sends the work to Step 16.");
  });

  it("never says what was set up as what happened", () => {
    expect(read(link({ kind: "parallel", parts: beside, intent: "set_up" }))).toBe("Sessions 4, 5 and 6 are set up to run beside each other.");
    expect(read(link({ kind: "each", parts: [step("s3"), { type: "agent", node: "a1" }], intent: "set_up" }))).toBe("Step 3 is set up to start one Issue reader v1 for each task.");
    expect(read(link({ kind: "waits", parts: [session("k6"), step("s14")], intent: "set_up" }))).toBe("Session 6 waits for Step 14.");
  });

  it("writes the numbers of its sessions together, each its own chip under its whole name", () => {
    expect(linkBits(link({ kind: "parallel", parts: beside }), { nameOf, numberOf }).slice(0, 6)).toEqual([
      { text: "Sessions " },
      { chip: "who:0", label: "4", name: "Session 4" },
      { text: ", " },
      { chip: "who:1", label: "5", name: "Session 5" },
      { text: " and " },
      { chip: "who:2", label: "6", name: "Session 6" },
    ]);
    expect(read(link({ kind: "parallel", parts: [session("k4"), session("k5")] }))).toBe("Sessions 4 and 5 ran beside each other.");
    // One is "Session 4", a removed one says so, and steps and setups keep their own names.
    expect(read(link({ kind: "parallel", parts: [session("k4")] }), true)).toContain("Session 4 Add ran beside each other.");
    expect(read(link({ kind: "parallel", parts: [session("k4"), session("k5"), session("gone")] }))).toBe("Sessions 4 and 5 and Session removed ran beside each other.");
    expect(read(link({ kind: "waits", parts: [session("k4"), session("k5"), session("k6")] }))).toBe("Sessions 4 and 5 waited for Session 6.");
    expect(read(link({ kind: "combines", parts: [step("s15"), session("k4"), session("k5")], joinedIn: { node: "s14" } }))).toBe("Step 15 and Sessions 4 and 5 were combined in Step 14.");
  });

  it("says a session's number as the build stands, in order, and keeps its chip on the same session when it moves", () => {
    const one = link({ kind: "parallel", parts: beside });
    const moved: Record<string, number> = { k4: 6, k5: 4, k6: 5 };
    const bits = linkBits(one, { nameOf: (part) => ("key" in part ? `Session ${moved[part.key]}` : null), numberOf: (key) => moved[key] });
    expect(bitsText(bits)).toBe("Sessions 4, 5 and 6 ran beside each other.");
    expect(bits.flatMap((bit) => ("chip" in bit ? [[bit.name, partAt(one, bit.chip)]] : []))).toEqual([["Session 4", session("k5")], ["Session 5", session("k6")], ["Session 6", session("k4")]]);
  });

  it("says a loop with and without what repeats", () => {
    const turns = [step("s15"), step("s16")];
    expect(read(link({ kind: "repeats", parts: turns, what: "reviews", until: "nothing is left", limit: { n: 3, of: "cycles" } }))).toBe("Reviews repeat in Step 15 and Step 16 until nothing is left, and stop after 3 review cycles.");
    expect(read(link({ kind: "repeats", parts: turns }))).toBe("Step 15 and Step 16 repeat.");
  });

  it("keeps a removed piece, and says so", () => {
    expect(read(link({ kind: "combines", parts: [step("s15"), step("gone")], joinedIn: { node: "s14" } }))).toBe("Step 15 and Step removed were combined in Step 14.");
    expect(linkBits(link({ kind: "parallel", parts: [session("k4"), session("gone")] }), { nameOf, numberOf })).toContainEqual({ chip: "who:1", label: "Session removed", missing: true });
  });

  it("shows typed words as text, whatever they say", () => {
    const [stored] = buildLinksOf({ links: [{ id: "l", kind: "custom", parts: [{ type: "custom", text: "<img src=x onerror=alert(1)> run `rm -rf`" }] }] });
    expect(linkBits(stored, { nameOf, numberOf })).toEqual([{ text: "<img src=x onerror=alert(1)> run `rm -rf`." }]);
  });

  it("shows the builder what is still to choose, and a reader nothing", () => {
    const empty = newBuildLink("l", "waits");
    expect(read(empty)).toBe("");
    expect(read(empty, true)).toContain("Choose who");
    expect(read(link({ kind: "parallel", parts: beside }), true)).toContain("Their work came together in Choose where.");
  });
});

describe("LP-04: a chip changes one part", () => {
  it("changes, adds and takes out who", () => {
    const one = link({ kind: "parallel", parts: [session("k4"), session("k5")] });
    expect(withLinkPart(one, "who:1", session("k6")).parts).toEqual([session("k4"), session("k6")]);
    expect(withLinkPart(one, "add", session("k6")).parts).toEqual([session("k4"), session("k5"), session("k6")]);
    expect(withLinkPart(one, "who:0", null).parts).toEqual([session("k5")]);
    // A part is only ever in once.
    expect(withLinkPart(one, "add", session("k4"))).toBe(one);
    expect(withLinkPart(one, "who:1", session("k4"))).toBe(one);
  });

  it("changes where the work came together, the step that started a fan-out, and what a wait is for", () => {
    const one = withLinkPart(link({ kind: "parallel", parts: beside }), "by", step("s14"));
    expect(one.joinedIn).toEqual({ node: "s14" });
    expect(partAt(one, "by")).toEqual(step("s14"));
    expect(withLinkPart(one, "by", null)).not.toHaveProperty("joinedIn");
    const each = link({ kind: "each", parts: [{ type: "agent", node: "a1" }] });
    expect(withLinkPart(each, "from", step("s3")).parts).toEqual([step("s3"), { type: "agent", node: "a1" }]);
    const waits = withLinkPart(link({ kind: "waits", parts: [session("k4")] }), "to", step("s14"));
    expect(waits.parts).toEqual([session("k4"), step("s14")]);
    expect(withLinkPart(waits, "add", session("k5")).parts).toEqual([session("k4"), session("k5"), step("s14")]);
    expect(partAt(waits, "to")).toEqual(step("s14"));
  });

  it("starts a new sentence about the pieces it can be about, and keeps none that says nothing", () => {
    expect(newBuildLink("l", "repeats", beside).parts).toEqual([]);
    expect(newBuildLink("l", "parallel", beside)).toMatchObject({ parts: beside, source: "you_said", intent: "recorded" });
    expect(saysEnough(newBuildLink("l", "parallel", beside))).toBe(true);
    expect(saysEnough(newBuildLink("l", "repeats", beside))).toBe(false);
    expect(saysEnough(newBuildLink("l", "custom", beside))).toBe(false);
  });
});
