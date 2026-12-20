// CN-00 Part 5: one read of every link (H1). `relationsOf` returns every edge of the connected fixture from both ends.

import { afterEach, describe, expect, it, vi } from "vitest";

import { CONNECTED_BUILD_ID, CONNECTED_RELATIONS, CONNECTED_SLUG } from "./relations.fixture";
import { countRelations, normalizeAddress, RELATION_KINDS, relationsOf, type RelationRow } from "./relations";

const crumb = `/b2/${CONNECTED_SLUG}`;

describe("relationsOf", () => {
  it("the fixture holds a link of every kind", () => {
    expect(new Set(CONNECTED_RELATIONS.map((row) => row.kind))).toEqual(new Set(RELATION_KINDS));
  });

  it.each(CONNECTED_RELATIONS.map((row) => [row.kind, row] as const))("%s: found from its from end as out and from its to end as in", (_kind, row) => {
    const fromEnd = relationsOf(CONNECTED_RELATIONS, row.from_address);
    const toEnd = relationsOf(CONNECTED_RELATIONS, row.to_address);
    expect(fromEnd).toContainEqual(expect.objectContaining({ kind: row.kind, direction: "out", other: normalizeAddress(row.to_address) }));
    expect(toEnd).toContainEqual(expect.objectContaining({ kind: row.kind, direction: "in", other: normalizeAddress(row.from_address) }));
  });

  it("every edge of the build and its pieces, read from the build with inside, and each once", () => {
    const all = relationsOf(CONNECTED_RELATIONS, crumb, { inside: true });
    const touching = CONNECTED_RELATIONS.filter((row) => row.from_address.startsWith(crumb + "#") || row.from_address === crumb || row.to_address.startsWith(crumb + "#") || row.to_address === crumb);
    expect(all).toHaveLength(touching.length);
    expect(all.length).toBe(CONNECTED_RELATIONS.length);
  });

  it("the build alone: its source, its rebuild and the topic it answers, not its pieces' links", () => {
    const own = relationsOf(CONNECTED_RELATIONS, crumb);
    expect(own.map((one) => `${one.kind}:${one.direction}`).sort()).toEqual(["answers:out", "rebuilt_from:in", "rebuilt_from:out"]);
    expect(countRelations(own)["rebuilt_from:in"]).toBe(1);
  });

  it("a step's links: quoted in a comment and used in a rebuild", () => {
    const step = relationsOf(CONNECTED_RELATIONS, `${crumb}#node-b4`);
    expect(step.map((one) => one.kind).sort()).toEqual(["quoted_in", "suggested_in", "used_in", "used_in"]);
    expect(step.filter((one) => one.direction === "in").map((one) => one.kind)).toEqual(["used_in"]);
  });

  it("reads a post's end too: the topic sees what discusses and answers it", () => {
    expect(relationsOf(CONNECTED_RELATIONS, "/openbuilds/topics/t1").map((one) => one.kind)).toEqual(["discussed_in"]);
    expect(relationsOf(CONNECTED_RELATIONS, "/openbuilds/topics/t3")).toEqual([expect.objectContaining({ kind: "answers", direction: "in", other: crumb })]);
  });

  it("compares addresses as written and as the view writes them (raw keys, an origin, a trailing slash)", () => {
    const rows: RelationRow[] = [{ kind: "discussed_in", from_address: "/b2/crumb#session-a b/1", to_address: "/openbuilds/topics/t9", at: null, by: null }];
    expect(relationsOf(rows, "https://openbuilds.ai/b2/crumb#session-a%20b%2F1")).toHaveLength(1);
    expect(relationsOf(rows, "/openbuilds/topics/t9/")).toHaveLength(1);
  });

  it("filters by kind, leaves out kinds it does not know, and lists newest first", () => {
    const rows: RelationRow[] = [
      ...CONNECTED_RELATIONS,
      { kind: "liked_by", from_address: crumb, to_address: "/u/sam", at: "2027-01-01T00:00:00Z", by: null },
    ];
    const step = relationsOf(rows, `${crumb}#node-b4`, { kinds: ["used_in"] });
    expect(step.map((one) => one.kind)).toEqual(["used_in", "used_in"]);
    expect(relationsOf(rows, crumb).some((one) => (one.kind as string) === "liked_by")).toBe(false);
    const dates = relationsOf(rows, crumb, { inside: true }).map((one) => one.at ?? "");
    expect(dates).toEqual([...dates].sort().reverse());
  });
});

describe("listRelations", () => {
  afterEach(() => vi.resetModules());

  it("reads the view by build id from both ends, with named columns and a limit", async () => {
    const calls: Record<string, unknown[]> = {};
    const chain = {
      select: (...args: unknown[]) => ((calls.select = args), chain),
      or: (...args: unknown[]) => ((calls.or = args), chain),
      order: (...args: unknown[]) => ((calls.order = args), chain),
      limit: (...args: unknown[]) => ((calls.limit = args), Promise.resolve({ data: CONNECTED_RELATIONS, error: null })),
    };
    vi.doMock("@/lib/social/types", () => ({ db: { from: (table: string) => ((calls.from = [table]), chain) } }));
    const { listRelations, RELATIONS_LIMIT } = await import("./listRelations");
    await expect(listRelations(CONNECTED_BUILD_ID)).resolves.toHaveLength(CONNECTED_RELATIONS.length);
    expect(calls.from).toEqual(["piece_relations"]);
    expect(calls.select?.[0]).toBe("kind, from_address, to_address, at, by, from_build_id, to_build_id");
    expect(calls.or?.[0]).toBe(`from_build_id.eq.${CONNECTED_BUILD_ID},to_build_id.eq.${CONNECTED_BUILD_ID}`);
    expect(calls.limit).toEqual([RELATIONS_LIMIT]);
  });

  it("answers no links while the view is not there, and stops asking", async () => {
    let asked = 0;
    const chain = { select: () => chain, or: () => chain, order: () => chain, limit: () => (asked++, Promise.resolve({ data: null, error: { code: "PGRST205", message: "missing" } })) };
    vi.doMock("@/lib/social/types", () => ({ db: { from: () => chain } }));
    const { listRelations, relationsLive } = await import("./listRelations");
    await expect(listRelations(CONNECTED_BUILD_ID)).resolves.toEqual([]);
    await expect(listRelations(CONNECTED_BUILD_ID)).resolves.toEqual([]);
    expect(asked).toBe(1);
    expect(relationsLive()).toBe(false);
  });

  it("any other refusal is an error", async () => {
    const chain = { select: () => chain, or: () => chain, order: () => chain, limit: () => Promise.resolve({ data: null, error: { code: "42501", message: "denied" } }) };
    vi.doMock("@/lib/social/types", () => ({ db: { from: () => chain } }));
    const { listRelations } = await import("./listRelations");
    await expect(listRelations(CONNECTED_BUILD_ID)).rejects.toThrow("listRelations");
  });
});
