// AG-08: a team's links: each layout writes them, an earlier pattern reads as them, a sentence says each and its chips change it,
// a lead is optional, and nothing is said or drawn that a link does not say.
import { describe, expect, it } from "vitest";

import { cleanExtras, type AgentPattern } from "./tileExtras";
import {
  LINK_KINDS,
  LINK_START,
  TEAM_LAYOUTS,
  bitsText,
  layoutLinks,
  layoutStill,
  leadOf,
  linesOfDescription,
  linksFromLines,
  linksIn,
  newLink,
  outputLine,
  sentenceOf,
  swapAgents,
  teamConnections,
  teamLinksOf,
  teamOutputOf,
  teamSentences,
  withPart,
  withoutGone,
  workNames,
  type TeamLink,
} from "./teamLinks";

const NAMES: Record<string, string> = { a: "Letter drafter", b: "Compliance reviewer", c: "Figure checker" };
const nameOf = (id: string) => NAMES[id] ?? null;
const said = (link: TeamLink, reader = false) => {
  const bits = sentenceOf(link, { nameOf, reader });
  return bits && bitsText(bits);
};
const all = (pattern: AgentPattern, ids: string[]) => layoutLinks(pattern, ids).map((link) => said(link, true));

describe("each layout writes its links", () => {
  it("one after another: each agent sends to the next", () => {
    expect(all("sequential", ["a", "b", "c"])).toEqual(["Letter drafter sends the work to Compliance reviewer.", "Compliance reviewer sends the work to Figure checker."]);
  });
  it("in parallel, then combined", () => {
    expect(all("parallel", ["a", "b", "c"])).toEqual(["Letter drafter, Compliance reviewer and Figure checker work at the same time.", "Their work is combined."]);
  });
  it("a coordinator sends to each and each returns", () => {
    expect(layoutLinks("lead", ["a", "b", "c"]).map((link) => link.kind)).toEqual(["sends", "returns", "sends", "returns"]);
    expect(all("lead", ["a", "b"])).toEqual(["Letter drafter sends a task to Compliance reviewer.", "Compliance reviewer sends the result back to Letter drafter."]);
  });
  it("a delegated task comes back", () => {
    expect(layoutLinks("delegate", ["a", "b"]).map((link) => link.kind)).toEqual(["sends", "returns"]);
  });
  it("a review sends back what it rejects, and repeats until it is accepted, with a limit still to give", () => {
    expect(all("review", ["a", "b"])).toEqual(["Letter drafter sends the work to Compliance reviewer.", "Compliance reviewer sends rejected work back to Letter drafter.", "This repeats until the work is accepted."]);
    const repeats = layoutLinks("review", ["a", "b"])[2];
    expect(repeats.limit).toBeUndefined();
    expect(said(repeats)).toBe("This repeats until the work is accepted, and stops after not recorded.");
    expect(said({ ...repeats, limit: { n: 3, of: "cycles" } }, true)).toBe("This repeats until the work is accepted, and stops after 3 review cycles.");
    expect(said({ kind: "repeats", limit: { n: 3, of: "cycles" } }, true)).toBe("Stops after 3 review cycles.");
  });
  it("a discussion is one shared conversation", () => {
    expect(all("group", ["a", "b"])).toEqual(["Letter drafter and Compliance reviewer write to one shared conversation.", "Letter drafter and Compliance reviewer read one shared conversation."]);
  });
  it("offers six, and none of them writes a number", () => {
    expect(TEAM_LAYOUTS).toHaveLength(6);
    for (const layout of TEAM_LAYOUTS) expect(JSON.stringify(layoutLinks(layout, ["a", "b"]))).not.toMatch(/\d/);
  });
});

describe("a team saved before", () => {
  it("reads its pattern as that layout's links", () => {
    for (const pattern of ["sequential", "lead", "parallel", "review", "group"] as const) expect(teamLinksOf({ pattern }, ["a", "b"])).toEqual(layoutLinks(pattern, ["a", "b"]));
    expect(teamLinksOf({}, ["a", "b"])).toEqual([]);
    // Its own links win, even when there are none left.
    expect(teamLinksOf({ pattern: "lead", links: [] }, ["a", "b"])).toEqual([]);
  });
  it("draws no connection for agents that hand off to each other: it never said who to whom", () => {
    const links = teamLinksOf({ pattern: "handoff" }, ["a", "b"]);
    expect(links.map((link) => said(link, true))).toEqual(["The agents hand off to each other."]);
    expect(teamConnections(links)).toEqual([]);
  });
  it("keeps the words of what happened when it finished until that is answered again", () => {
    expect(outputLine({ on_finish: { how: "lead_merges" } }, nameOf)).toBe("The lead merges the work");
    expect(teamOutputOf({ on_finish: { how: "lead_merges" } }, ["a", "b"])).toEqual({ how: "agent" });
    expect(teamOutputOf({ pattern: "lead", on_finish: { how: "lead_merges" } }, ["a", "b"])).toEqual({ how: "agent", agent: "a" });
    expect(teamOutputOf({ on_finish: { how: "kept" } }, ["a"])).toEqual({ how: "separate" });
    expect(teamOutputOf({ on_finish: { how: "builder", detail: "On Fridays" } }, ["a"])).toEqual({ how: "person", detail: "On Fridays" });
    expect(outputLine({ output: { how: "agent", agent: "b" }, on_finish: { how: "kept" } }, nameOf)).toBe("Compliance reviewer's output");
  });
});

describe("a lead is optional", () => {
  it("is nobody unless it is said", () => {
    expect(leadOf({}, ["a", "b"])).toBeNull();
    expect(leadOf({ pattern: "sequential" }, ["a", "b"])).toBeNull();
    expect(leadOf({ lead: "b" }, ["a", "b"])).toBe("b");
    expect(leadOf({ lead: "gone" }, ["a", "b"])).toBeNull();
  });
  it("is an earlier team's first agent only where that was saved", () => {
    expect(leadOf({ pattern: "lead" }, ["a", "b"])).toBe("a");
    for (const pattern of ["sequential", "parallel", "delegate", "review", "handoff", "group"]) expect(leadOf({ pattern, on_finish: { how: "lead_merges" } }, ["a", "b"])).toBeNull();
    expect(leadOf({ on_finish: { how: "lead_merges" } }, ["a", "b"])).toBeNull();
    expect(leadOf({ pattern: "lead", links: [] }, ["a", "b"])).toBeNull();
  });
});

describe("a sentence edits its link", () => {
  it("each chip puts a part in its place, and takes one out", () => {
    const link: TeamLink = { kind: "sends", from: { agent: "a" }, what: "each letter", to: { agent: "b" } };
    expect(said(link)).toBe("Letter drafter sends each letter to Compliance reviewer.");
    expect(said(withPart(link, "to", { by: "person" }))).toBe("Letter drafter sends each letter to a person.");
    expect(withPart(link, "from", null)).toEqual({ kind: "sends", what: "each letter", to: { agent: "b" } });
    const several: TeamLink = { kind: "waits", who: [{ agent: "a" }, { agent: "b" }], to: { agent: "c" } };
    expect(withPart(several, "who:0", null).who).toEqual([{ agent: "b" }]);
    expect(withPart(several, "who:1", { custom: "The bank" }).who).toEqual([{ agent: "a" }, { custom: "The bank" }]);
    expect(withPart(several, "add", { by: "code" }).who).toHaveLength(3);
  });
  it("says Choose who to the builder, and nothing to a reader, for a part nobody named", () => {
    expect(said({ kind: "takes_over", from: { agent: "a" } })).toBe("Choose who takes over from Letter drafter.");
    expect(said({ kind: "takes_over", from: { agent: "a" } }, true)).toBeNull();
    expect(said({ kind: "parallel", who: [{ agent: "a" }, { agent: "b" }] }, true)).toBe("Letter drafter and Compliance reviewer work at the same time.");
  });
  it("counts any whole number, over 20 too, or says it was chosen during the run", () => {
    const [link] = linksIn([{ kind: "parallel", who: [{ agent: "a" }], most: 120, ran: "run" }]);
    expect(said(link, true)).toBe("Letter drafter runs several times at once. Limit at once: 120. Ran at once: chosen during the run.");
    expect(linksIn([{ kind: "parallel", who: [], most: 0, ran: 2.5 }])).toEqual([{ kind: "parallel", who: [] }]);
  });
  it("forgets its layout once a sentence that layout needs is gone", () => {
    const links = layoutLinks("review", ["a", "b"]);
    expect(layoutStill("review", links)).toBe("review");
    expect(layoutStill("review", links.slice(0, 2))).toBeNull();
  });
  it("starts every kind of sentence", () => {
    for (const kind of LINK_KINDS) {
      expect(LINK_START[kind]).toBeTruthy();
      if (kind !== "custom") expect(said(newLink(kind))).toBeTruthy();
    }
  });
});

describe("what is stored", () => {
  it("keeps only what each kind takes, and links that can be opened", () => {
    const { links } = cleanExtras("team", { links: [{ kind: "sends", from: { agent: "a" }, to: { agent: "b" }, store: "x", extra: 1 }, { kind: "custom", text: "They vote", source: "javascript:alert(1)" }, { kind: "custom", text: " " }, { kind: "nope" }] });
    expect(links).toEqual([{ kind: "sends", from: { agent: "a" }, to: { agent: "b" } }, { kind: "custom", text: "They vote" }]);
    expect(cleanExtras("team", { links: [] }).links).toBeNull();
  });
  it("never keeps a key typed into a sentence", () => {
    const key = `sk-ant-api03-${"Ab3dE9".repeat(12)}`;
    const cleaned = cleanExtras("team", { links: [{ kind: "sends", from: { agent: "a" }, what: `the key ${key}`, to: { custom: key } }], output: { how: "code", detail: key } });
    expect(JSON.stringify(cleaned)).not.toContain("Ab3dE9Ab3dE9");
    expect(JSON.stringify(cleaned)).toContain('"agent":"a"');
  });
  it("drops the sentences of an agent that left, and goes on without them where others are named", () => {
    const payload = { links: [{ kind: "sends", from: { agent: "a" }, to: { agent: "b" } }, { kind: "parallel", who: [{ agent: "a" }, { agent: "b" }] }], lead: "b", decides: { agent: "b" }, output: { how: "agent", agent: "b" } };
    expect(withoutGone(payload, ["a"])).toEqual({ links: [{ kind: "parallel", who: [{ agent: "a" }] }], output: { how: "agent" } });
    expect(withoutGone(payload, ["a", "b"])).toBe(payload);
  });
  it("names a new agent by its node once it has one", () => {
    const work = { links: [{ kind: "sends" as const, from: { agent: "a" }, to: { agent: "new-1" } }], lead: "new-1" };
    expect(workNames(work, ["new-1"])).toBe(true);
    expect(workNames(work, ["new-2"])).toBe(false);
    expect(swapAgents(work, (id) => (id === "new-1" ? "z" : id))).toEqual({ links: [{ kind: "sends", from: { agent: "a" }, to: { agent: "z" } }], lead: "z" });
  });
});

describe("Describe it instead", () => {
  const agents = Object.entries(NAMES).map(([id, name]) => ({ id, name }));
  it("reads each line into its sentence, and keeps what it cannot read as it was written", () => {
    const text = "The letter drafter sends each letter to the compliance reviewer. Compliance reviewer sends rejected letters back to Letter drafter.\nIt repeats until the letter passes, at most 3 review cycles\nCode combines their work\nThe drafter thinks about it";
    expect(linksFromLines(linesOfDescription(text), agents)).toEqual([
      { kind: "sends", from: { agent: "a" }, what: "each letter", to: { agent: "b" } },
      { kind: "returns", from: { agent: "b" }, what: "rejected letters", to: { agent: "a" } },
      { kind: "repeats", until: "the letter passes", limit: { n: 3, of: "cycles" } },
      { kind: "combines", by: { by: "code" }, what: "their work" },
      { kind: "custom", text: "The drafter thinks about it" },
    ]);
  });
});

describe("on the Map", () => {
  it("connects only the agents a link names, each with its word", () => {
    expect(teamConnections(layoutLinks("review", ["a", "b"]))).toEqual([
      { from: "a", to: "b", label: "sends" },
      { from: "b", to: "a", label: "returns" },
    ]);
    expect(teamConnections([{ kind: "takes_over", from: { agent: "a" }, to: { agent: "b" } }, { kind: "waits", who: [{ agent: "c" }], to: { agent: "a" } }, { kind: "parallel", who: [{ agent: "a" }, { agent: "b" }] }, { kind: "combines", by: { agent: "c" } }])).toEqual([
      { from: "b", to: "a", label: "takes over" },
      { from: "c", to: "a", label: "waits for" },
      { from: "c", to: "a", label: "combines" },
      { from: "c", to: "b", label: "combines" },
    ]);
    // A person, code and an unnamed part have no box to join.
    expect(teamConnections([{ kind: "sends", from: { agent: "a" }, to: { by: "person" } }, { kind: "returns", from: { agent: "a" } }])).toEqual([]);
  });
});

describe("a reader", () => {
  it("reads every sentence, who decides, who leads and whose output it is, once each", () => {
    expect(teamSentences({ links: layoutLinks("sequential", ["a", "b"]), decides: { by: "model" }, lead: "b", output: { how: "agent", agent: "b" } }, ["a", "b"], nameOf)).toEqual([
      "Letter drafter sends the work to Compliance reviewer.",
      "A model chooses what happens next.",
      "Compliance reviewer leads the team.",
      "The output is Compliance reviewer's work.",
    ]);
    expect(teamSentences(undefined, ["a", "b"], nameOf)).toEqual([]);
  });
});
