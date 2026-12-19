/* CL-03 Part 4: every bridge resolves to register values, and each row's warning holds. */

import { describe, expect, it } from "vitest";

import { BRIDGES, KIND_OF_RELATIONSHIP, bridgeFor, type Bridge, type BridgeValue } from "./bridges";
import { BRIDGE_ROWS, REGISTER_ROWS } from "./data/register.generated";

const key = (value: BridgeValue) => `${value.list}:${value.id}`;
const REGISTER = new Set(REGISTER_ROWS.map((row) => `${row.list}:${row.id}`));
/** Everything a bridge can put in front of a reader: what it sets, offers or asks. */
const touched = (bridge: Bridge) => [...bridge.sets, ...bridge.related, ...bridge.choices.map((one) => one.sets)].map(key);
const named = (query: string) => {
  const bridge = bridgeFor(query);
  if (!bridge) throw new Error(query);
  return bridge;
};

describe("bridges", () => {
  it("reads every row of bridges.csv, once, as one of the four kinds", () => {
    expect(BRIDGES.map((bridge) => bridge.query)).toEqual(BRIDGE_ROWS.map((row) => row.query));
    for (const row of BRIDGE_ROWS) expect(KIND_OF_RELATIONSHIP[row.relationship], row.relationship).toBeDefined();
    expect(new Set(BRIDGES.map((bridge) => bridge.kind))).toEqual(new Set(["exact", "related", "composite", "disambiguation"]));
  });

  it("names only values the register holds", () => {
    for (const bridge of BRIDGES) for (const one of [...touched(bridge), ...bridge.forbids.map(key)]) expect(REGISTER.has(one), `${bridge.query}: ${one}`).toBe(true);
  });

  it("gives each kind its shape: exact sets one value, composite two, related and disambiguation none until chosen", () => {
    for (const bridge of BRIDGES) {
      if (bridge.kind === "exact") expect(bridge.sets, bridge.query).toHaveLength(1);
      if (bridge.kind === "composite") expect(bridge.sets, bridge.query).toHaveLength(2);
      if (bridge.kind === "related") expect([bridge.sets.length, bridge.related.length > 0], bridge.query).toEqual([0, true]);
      if (bridge.kind === "disambiguation") expect([bridge.sets.length, bridge.choices.length >= 2], bridge.query).toEqual([0, true]);
      if (bridge.kind !== "disambiguation") expect(bridge.choices, bridge.query).toEqual([]);
    }
  });

  it("never sets, or offers as a choice, what its warning forbids", () => {
    for (const bridge of BRIDGES) {
      const seen = [...bridge.sets, ...bridge.choices.map((one) => one.sets)].map(key);
      for (const forbidden of bridge.forbids.map(key)) expect(seen, `${bridge.query}: ${bridge.warning}`).not.toContain(forbidden);
    }
  });

  it("never sets a Subject: a candidate is only offered (Decision 12)", () => {
    for (const bridge of BRIDGES) expect([...bridge.sets, ...bridge.choices.map((one) => one.sets)].map((one) => one.list), bridge.query).not.toContain("field");
  });

  // One test per row: its warning, read as the values it rules out.
  const rows: [string, (bridge: Bridge) => void][] = [
    ["vibe coding", (b) => expect(touched(b).filter((one) => one.startsWith("stack:") || one.startsWith("code-changes:"))).toEqual([])],
    ["Supabase auth", (b) => expect(b.sets.map(key)).toEqual(["stack:data-storage.supabase", "tool-role:authentication"])],
    ["chat with PDF", (b) => expect(b.sets.map(key)).not.toContain("technique:retrieval-rag")],
    ["AI wrapper", (b) => expect(touched(b).every((one) => one.startsWith("ai-when-used:"))).toBe(true)],
    ["train my own AI", (b) => expect(b.choices.find((one) => one.sets.list === "built")?.sets.id).toBe("configured-assistant")],
    ["PEFT", (b) => expect(touched(b)).toEqual(["technique:parameter-efficient-fine-tuning"])],
    ["SFT", (b) => expect(touched(b)).toEqual(["technique:supervised-fine-tuning"])],
    ["DPO", (b) => expect(touched(b)).toEqual(["technique:direct-preference-optimisation"])],
    ["QLoRA", (b) => expect(touched(b)).toEqual(["technique:qlora-training"])],
    ["LoRA", (b) => expect(b.choices.map((one) => one.label)).toEqual(["Training an adapter", "Applying an adapter", "The adapter file"])],
    ["KV cache", (b) => expect(touched(b)).toEqual(["technique:kv-caching"])],
    ["local AI", (b) => expect(b.sets).toEqual([])],
    ["open source model", (b) => expect(b.choices.map((one) => one.label)).toEqual(["Downloadable weights", "Licence"])],
    ["agent team", (b) => expect(b.choices.map((one) => one.sets.list).sort()).toEqual(["built", "technique"])],
    ["Chrome automation", (b) => expect(touched(b).filter((one) => one.startsWith("built:"))).toEqual([])],
    ["MCP", (b) => expect(touched(b)).toEqual(["technique:mcp"])],
    ["RAG", (b) => expect(touched(b)).toEqual(["technique:retrieval-rag"])],
    ["fixing a loop", (b) => expect(touched(b)).not.toContain("technique:agent-loop")],
    ["MVP", (b) => expect(touched(b)).toEqual(["stage:prototype"])],
    ["paper reproduction", (b) => expect(touched(b).every((one) => one.startsWith("based-on:"))).toBe(true)],
  ];
  it("has a test for every row", () => {
    expect(rows.map(([query]) => query)).toEqual(BRIDGE_ROWS.map((row) => row.query));
  });
  for (const [query, check] of rows) it(`${query}: ${BRIDGE_ROWS.find((row) => row.query === query)?.warning}`, () => check(named(query)));

  it("finds a bridge by its whole query, whatever the case, spaces or hyphens", () => {
    expect(bridgeFor("open-source model")?.query).toBe("open source model");
    expect(bridgeFor("  supabase AUTH ")?.query).toBe("Supabase auth");
    expect(bridgeFor("supabase")).toBeNull();
    expect(bridgeFor("")).toBeNull();
  });
});
