// LP-00 Part 2: the CLI build carries the sample data of design/reference/loops/README.md, and `cli-plain` carries none of it.
import { describe, expect, it } from "vitest";

import { codeVersionsOf } from "@/lib/build/codeVersions";
import { buildSteps } from "@/lib/build/graph";
import { nestNodes } from "@/lib/build/nodes";
import { extrasOf } from "@/lib/build/sessionFacts";
import { stepGroups } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../e2e/fixtures/map-visualiser/loops";

type Row = { id: string; type: string; title: string | null; parent_id: string | null; payload: Record<string, unknown> };
type Link = { id: string; kind: string; parts: { type: string; node?: string; key?: string; version?: number; count?: number }[]; counts?: Record<string, unknown>; joined_in?: string; definition?: { node: string } };
const { cli, "cli-plain": plain } = MAP_VISUALISER_BUILDS;
const rows = cli.nodes as unknown as Row[];
const plainRows = plain.nodes as unknown as Row[];
const tree = nestNodes(cli.nodes as never) as NodeTree[];
const groups = stepGroups(tree);
const keys = cli.build.making.session_order as string[];
const metaOf = (n: number) => extrasOf((cli.build.making.sessions_meta as Record<string, unknown>)[keys[n - 1]]);
const links = cli.build.making.links as Link[];
const link = (id: string) => links.find((one) => one.id === id) as Link;
const group = (number: string) => groups.find((one) => one.number === number)!;

describe("the CLI fixture with the LP sample data", () => {
  it("has 23 steps in nine sessions", () => {
    expect(buildSteps(tree)).toHaveLength(23);
    expect(keys).toHaveLength(9);
  });

  it("Step 1 holds the plan, three subagents and the audit, in the order recorded", () => {
    expect(group("1").pieces.slice(1).map((piece) => `${piece.number} ${piece.name}`)).toEqual([
      "1.1 Split the reading three ways, then merge",
      "1.2 Read src/commands and list each config key",
      "1.3 Read src/config and list defaults",
      "1.4 Read test/ and list keys the tests set",
      "1.5 config-audit.md",
    ]);
    const tokens = rows.filter((row) => row.parent_id === group("1").id).map((row) => row.payload.tokens as number);
    expect(tokens.reduce((sum, one) => sum + one, 0)).toBe(84_000);
  });

  it("Step 3 started 20 agents from two setups, six of them in the build", () => {
    const fan = link(CLI_LINKS.fanOut);
    expect(fan).toMatchObject({ kind: "each", counts: { reported: 20, included: 6, at_once: "not_recorded" }, tasks: "chosen_during" });
    expect(fan.parts[0].node).toBe(group("3").id);
    const setups = fan.parts.slice(1).map((part) => ({ name: rows.find((row) => row.id === part.node)?.title, version: part.version, count: part.count }));
    expect(setups).toEqual([{ name: "Issue reader", version: 1, count: 14 }, { name: "Repro writer", version: 1, count: 6 }]);
    expect(rows.filter((row) => row.parent_id === group("3").id)).toHaveLength(6);
  });

  it("Sessions 4, 5 and 6 ran at the same time, each on its branch, each saying the other two", () => {
    expect([4, 5, 6].map((n) => metaOf(n).ownCopy)).toEqual(["feat/wire-commands", "test/v1-fixtures", "fix/error-messages"]);
    for (const n of [4, 5, 6]) expect(metaOf(n).parallelWith).toEqual([4, 5, 6].filter((other) => other !== n).map((other) => keys[other - 1]));
    for (const n of [1, 2, 3, 7, 8, 9]) expect(metaOf(n).parallelWith).toBeUndefined();
  });

  it("Step 14, a manual step in Session 5, takes in the three branches and holds what was done by hand", () => {
    const join = rows.find((row) => row.id === group("14").id)!;
    expect(join).toMatchObject({ type: "manual_step", payload: { session: keys[4], uses: [4, 5, 6].map((n) => ({ kind: "branch", node_id: keys[n - 1] })) } });
    expect(group("14").pieces.slice(1).map((piece) => `${piece.number} ${piece.name}`)).toEqual(["14.1 git merge feat/wire-commands test/v1-fixtures", "14.2 git merge fix/error-messages", "14.3 src/config/load.ts"]);
    expect(link(CLI_LINKS.beside).joined_in).toBe(join.id);
  });

  it("the loop's turns are Steps 15 to 18, defined by two files, one of them at version 2", () => {
    const loop = link(CLI_LINKS.reviews);
    expect(loop.parts.map((part) => groups.find((one) => one.id === part.node)?.number)).toEqual(["15", "16", "17", "18"]);
    const defining = rows.filter((row) => (row.payload.defines as string[] | undefined)?.includes(loop.id));
    expect([...new Set(defining.map((row) => row.title))]).toEqual([".claude/settings.json", ".claude/agents/review.md"]);
    const versions = codeVersionsOf(tree, loop.definition!.node);
    expect(versions).toMatchObject({ resolved: true, versions: [{ version: 1 }, { version: 2 }] });
  });

  it("names only pieces and sessions of its own build in its links", () => {
    const ids = new Set(rows.map((row) => row.id));
    expect(links.map((one) => one.id)).toEqual(Object.values(CLI_LINKS));
    for (const one of links) {
      for (const part of one.parts) expect(part.type === "session" ? keys.includes(part.key as string) : ids.has(part.node as string)).toBe(true);
      if (one.joined_in) expect(ids.has(one.joined_in)).toBe(true);
    }
  });
});

describe("cli-plain", () => {
  it("is the CLI build as it was: 17 steps, no links, subagents, branches or parallel sessions", () => {
    expect(buildSteps(nestNodes(plain.nodes as never))).toHaveLength(17);
    expect(plain.build.making).not.toHaveProperty("links");
    expect(plainRows.some((row) => row.parent_id !== null || "defines" in row.payload || "subagent" in row.payload)).toBe(false);
    expect(JSON.stringify(plain.build.making.sessions_meta)).not.toMatch(/parallelWith|ownCopy/);
  });

  it("holds the same pieces, in the same order, under ids of its own", () => {
    const tail = (row: Row) => row.id.slice(-12);
    expect(plainRows.map(tail)).toEqual(rows.map(tail).filter((id) => Number(id) <= 600));
    expect(plain.build.id).not.toBe(cli.build.id);
  });
});
