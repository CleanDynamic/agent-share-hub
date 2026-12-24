// LP-05: a loop's turns between the first and the last fold away, so they are not drawn. A step dropped among the tiles that are keeps
// the order the folded ones have.

import { describe, expect, it } from "vitest";

import type { MoveModel } from "@/lib/build/moveRules";

import { placeAt } from "./useBuildSorting";

/** Tiles 100 tall, one under another, in one session; `drawn` are the ones on the page. */
function drop(order: readonly string[], drawn: readonly string[], held: string, y: number): string[] {
  const root = document.createElement("div");
  const session = document.createElement("div");
  session.dataset.skelKind = "session";
  session.dataset.skelId = "s";
  root.append(session);
  for (const id of drawn) {
    const tile = document.createElement("div");
    tile.dataset.skelKind = "tile";
    tile.dataset.skelId = id;
    tile.dataset.skelContainer = "s";
    session.append(tile);
  }
  const boxOf = (element: Element) => {
    const at = drawn.indexOf(element.getAttribute("data-skel-id") as string);
    return at < 0 ? { x: 0, y: 0, w: 400, h: drawn.length * 100 } : { x: 0, y: at * 100, w: 400, h: 100 };
  };
  const model = { hasParts: false, parts: [{ key: "", sessions: ["s"] }], tiles: { s: [...order] }, nested: {}, loose: [] } satisfies MoveModel;
  return placeAt(root, { type: "tile", id: held }, model, { x: 10, y }, { canTake: () => false, boxOf }).model.tiles.s;
}

describe("placeAt with turns folded away", () => {
  const ALL = ["t1", "t2", "t3", "t4", "after"];
  it("drops after the first turn without moving the folded ones", () => {
    expect(drop(ALL, ["t1", "t4", "after"], "after", 90)).toEqual(["t1", "after", "t2", "t3", "t4"]);
  });
  it("drops after the last turn, below the folded ones", () => {
    expect(drop(["before", ...ALL.slice(0, 4)], ["before", "t1", "t4"], "before", 290)).toEqual(["t1", "t2", "t3", "t4", "before"]);
  });
  it("is as it was with every tile drawn", () => {
    expect(drop(ALL, ALL, "after", 190)).toEqual(["t1", "t2", "after", "t3", "t4"]);
    expect(drop(ALL, ALL, "after", 10)).toEqual(["after", "t1", "t2", "t3", "t4"]);
  });
});
