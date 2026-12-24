// MV-00: the example builds of the Map visualiser (e2e/fixtures/map-visualiser/) carry the Map's keys for their own steps
// and sessions, no `map_lines`, and every picture they name is beside them or on the missing list.
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";

import { build as bpBuild, nodes as bpNodes } from "../../../e2e/build-page/build";
import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, MISSING_PICTURES, seedFor } from "../../../e2e/fixtures/map-visualiser";
import { MEMBER } from "../../../e2e/pagestate/network";

const PICTURES = resolve(process.cwd(), "e2e/fixtures/map-visualiser/pictures");
const SHAPE: Record<string, { sessions: number; parts: number }> = { iht: { sessions: 8, parts: 4 }, newsletter: { sessions: 7, parts: 3 }, cli: { sessions: 9, parts: 4 }, launch: { sessions: 6, parts: 3 }, "cli-plain": { sessions: 9, parts: 4 } };

describe("the Map visualiser's builds (MV-00)", () => {
  it("are five, by name (LP-00 added cli-plain)", () => expect(Object.keys(MAP_VISUALISER_BUILDS)).toEqual([...MAP_VISUALISER_NAMES]));

  for (const name of MAP_VISUALISER_NAMES) {
    const one = MAP_VISUALISER_BUILDS[name];
    const making = one.build.making as Record<string, unknown>;
    const ids = new Set(one.nodes.map((node) => node.id as string));
    const order = making.session_order as string[];

    describe(name, () => {
      it("belongs to the e2e member", () => expect(one.build.creator_id).toBe(MEMBER.id));

      it(`has ${SHAPE[name].sessions} sessions in ${SHAPE[name].parts} parts, each a group the page draws`, () => {
        expect(order).toHaveLength(SHAPE[name].sessions);
        expect(one.sessions.map((row) => row.session_key)).toEqual(order);
        expect(making.workstreams).toHaveLength(SHAPE[name].parts);
        const made = making as unknown as Making;
        const groups = sessionGroups(buildSteps(nestNodes(one.nodes as never)), made.sessions, made.session_tools ?? {}, sessionsMetaOf(made), sessionOrderOf(made), storedWorkstreamsOf(made));
        expect(groups.filter((group) => !group.implicit)).toHaveLength(SHAPE[name].sessions);
      });

      it("keeps its moments, boxes and background, and drops map_lines", () => {
        expect(making).not.toHaveProperty("map_lines");
        expect(typeof making.map_canvas).toBe("string");
        const moments = making.map_moments as Record<string, number>;
        expect(Object.keys(moments).length).toBeGreaterThan(0);
        for (const [id, moment] of Object.entries(moments)) {
          expect(ids.has(id), id).toBe(true);
          expect(Number.isInteger(moment) && moment >= 1).toBe(true);
        }
        for (const [id, host] of Object.entries((making.map_with ?? {}) as Record<string, string>)) {
          expect(ids.has(id), id).toBe(true);
          expect(ids.has(host), host).toBe(true);
        }
        expect(Object.keys(making.map_boxes as object).sort()).toEqual([...order].sort());
      });

      it("has every picture it names beside the fixtures, or on the missing list", () => {
        const boxes = Object.values(making.map_boxes as Record<string, { picture?: string }>).flatMap((box) => (box.picture ? [box.picture] : []));
        const media = one.media.map((row) => String(row.path).split("/").pop() as string);
        for (const file of [...boxes, ...media]) expect(existsSync(resolve(PICTURES, file)) || MISSING_PICTURES.includes(file), file).toBe(true);
      });

      it("seeds the fake database with itself", () => {
        const seed = seedFor(name);
        expect(seed.builds).toEqual([one.build]);
        expect(seed.build_nodes).toHaveLength(one.nodes.length);
      });
    });
  }

  it("draws the IHT build from BP's rows, adding only the Map's keys", () => {
    const iht = MAP_VISUALISER_BUILDS.iht;
    expect(iht.nodes).toBe(bpNodes);
    const { map_moments: _m, map_with: _w, map_canvas: _c, map_boxes: _b, ...rest } = iht.build.making;
    expect(rest).toEqual(bpBuild.making);
  });

  it("lists as missing only pictures that are not beside the fixtures", () => {
    for (const file of MISSING_PICTURES) expect(existsSync(resolve(PICTURES, file)), file).toBe(false);
  });
});
