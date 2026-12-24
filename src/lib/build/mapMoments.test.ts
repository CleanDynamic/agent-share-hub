// MV-01: the Map's keys in `making`, read defensively and written without touching another key; and the placement rules.
import { describe, expect, it } from "vitest";

import { DEFAULT_FILL } from "@/pages/site/compose/canvasRecipes";

import { MAP_VISUALISER_BUILDS, MAP_VISUALISER_NAMES, type MapVisualiserName } from "../../../e2e/fixtures/map-visualiser";

import { buildSteps, madeFileNamesOf, sessionGroups } from "./graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "./making";
import {
  DEFAULT_MAP_CANVAS,
  madeByOfNodes,
  mapBoxOf,
  mapBoxesOf,
  mapCanvasOf,
  mapMomentsOf,
  mapWithOf,
  MOMENT_MAP_COPY,
  moveStep,
  placeSteps,
  setMapBox,
  setMapCanvas,
  setMapMoments,
  setMapWith,
  type MapMove,
  type MapStepIn,
} from "./mapMoments";
import { nestNodes } from "./nodes";

const OTHER = { sessions: [], session_order: ["a", "b"], sessions_meta: { a: { tool: "claude", title: "One" } }, workstreams: [{ key: "w", name: "Part" }], map: { on: true } };

describe("reading the Map's keys (MV-01 Part 1)", () => {
  it("reads every key as empty or default when `making` is missing or not an object", () => {
    for (const making of [undefined, null, 3, "x", [], {}]) {
      expect(mapMomentsOf(making)).toEqual({});
      expect(mapWithOf(making)).toEqual({});
      expect(mapCanvasOf(making)).toBe(DEFAULT_MAP_CANVAS);
      expect(mapBoxesOf(making)).toEqual({});
      expect(mapBoxOf(making, "a")).toEqual({});
    }
  });

  it("keeps only rows of 1 and up, and drops strings where numbers belong", () => {
    expect(mapMomentsOf({ map_moments: { a: 1, b: "2", c: 0, d: -1, e: Number.NaN, f: 2.5, g: null, h: Infinity } })).toEqual({ a: 1, f: 2.5 });
    expect(mapMomentsOf({ map_moments: [1, 2] })).toEqual({});
    expect(mapMomentsOf({ map_moments: "1" })).toEqual({});
  });

  it("keeps a step sent with another, never with itself or with nothing", () => {
    expect(mapWithOf({ map_with: { a: "b", c: "c", d: 4, e: "" } })).toEqual({ a: "b" });
  });

  it("reads a preset as it is, a hex normalised, and anything else as the default", () => {
    expect(mapCanvasOf({ map_canvas: "paper" })).toBe("paper");
    expect(mapCanvasOf({ map_canvas: "#151a17" })).toBe("#151A17");
    expect(mapCanvasOf({ map_canvas: "abc" })).toBe("#AABBCC");
    expect(mapCanvasOf({ map_canvas: "#12345" })).toBe(DEFAULT_MAP_CANVAS);
    expect(mapCanvasOf({ map_canvas: "toString" })).toBe(DEFAULT_MAP_CANVAS);
    expect(mapCanvasOf({ map_canvas: 7 })).toBe(DEFAULT_MAP_CANVAS);
  });

  it("reads each box into the shape, an unknown fill as the default fill", () => {
    const making = {
      map_boxes: {
        a: { description: "Words", picture: "p.jpg", layout: "picture", align: "right", fill: "green", pictureSize: "l" },
        b: { fill: "pink", align: "middle", layout: "grid", pictureSize: "xl", description: 4 },
        c: "not a box",
      },
    };
    expect(mapBoxesOf(making)).toEqual({
      a: { description: "Words", picture: "p.jpg", layout: "picture", align: "right", fill: "green", pictureSize: "l" },
      b: { fill: DEFAULT_FILL },
      c: {},
    });
  });

  it("reads the source's layouts, which the MV-00 fixtures carry, as the nearest of the shape", () => {
    const boxes = mapBoxesOf({ map_boxes: { b: { layout: "stack" }, c: { layout: "centre" }, d: { layout: "centre", align: "left" } } });
    expect(boxes).toEqual({ b: { layout: "plain" }, c: { layout: "plain", align: "centre" }, d: { layout: "plain", align: "left" } });
  });

  it("keeps a picture's side: `picture` is the right, as stored boxes read before, and `picture-left` the left (answer 2)", () => {
    expect(mapBoxesOf({ map_boxes: { a: { layout: "picture-left" }, b: { layout: "picture" } } })).toEqual({ a: { layout: "picture-left" }, b: { layout: "picture" } });
    expect(setMapBox({}, "a", { layout: "picture-left" }).map_boxes).toEqual({ a: { layout: "picture-left" } });
    const launch = MAP_VISUALISER_BUILDS["launch"];
    const meta = launch.build.making.sessions_meta as Record<string, { title?: string }>;
    const labels = Object.keys(meta).find((key) => meta[key].title === "Labels") ?? "";
    expect(mapBoxOf(launch.build.making, labels)).toMatchObject({ layout: "picture-left", picture: "labels.jpg" });
  });
});

describe("writing the Map's keys (MV-01 Part 1)", () => {
  const making = { ...OTHER, map_moments: { s: 1 }, map_with: { x: "s" }, map_canvas: "slate", map_boxes: { a: { fill: "green" }, b: { align: "left" } } };
  const others = (next: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(next).filter(([k]) => k !== key));
  const before = JSON.parse(JSON.stringify(making));

  it("writes moments and leaves every other key as it was", () => {
    const next = setMapMoments(making, { s: 2, t: 3, u: 0 });
    expect(next.map_moments).toEqual({ s: 2, t: 3 });
    expect(others(next, "map_moments")).toEqual(others(making, "map_moments"));
  });

  it("writes Sent with and leaves every other key as it was", () => {
    const next = setMapWith(making, { y: "s" });
    expect(next.map_with).toEqual({ y: "s" });
    expect(others(next, "map_with")).toEqual(others(making, "map_with"));
  });

  it("writes the background, normalised, and leaves every other key as it was", () => {
    expect(setMapCanvas(making, "#abcdef").map_canvas).toBe("#ABCDEF");
    expect(setMapCanvas(making, "nonsense").map_canvas).toBe(DEFAULT_MAP_CANVAS);
    expect(others(setMapCanvas(making, "paper"), "map_canvas")).toEqual(others(making, "map_canvas"));
  });

  it("changes one box, takes a field set to undefined away, and keeps the other boxes", () => {
    const next = setMapBox(making, "a", { align: "centre", picture: "p.jpg" });
    expect(next.map_boxes).toEqual({ a: { fill: "green", align: "centre", picture: "p.jpg" }, b: { align: "left" } });
    expect(others(next, "map_boxes")).toEqual(others(making, "map_boxes"));
    expect((setMapBox(next, "a", { picture: undefined }).map_boxes as Record<string, unknown>).a).toEqual({ fill: "green", align: "centre" });
    expect(setMapBox(making, "b", { align: undefined }).map_boxes).toEqual({ a: { fill: "green" } });
    expect(setMapBox(null, "c", { fill: "blue" })).toEqual({ map_boxes: { c: { fill: "blue" } } });
  });

  it("never changes the `making` it was given", () => {
    setMapMoments(making, { s: 4 });
    setMapWith(making, {});
    setMapCanvas(making, "grey");
    setMapBox(making, "a", { fill: "none" });
    expect(making).toEqual(before);
  });
});

/* ---------------------------------------------------------------- placement (MV-01 Parts 2 and 3) */

/** The moments a move gives, or a failure with the refusal's sentence. */
const movedTo = (move: MapMove): Record<string, number> => {
  if (move.refused) throw new Error(move.reason ?? "refused");
  return (move as Extract<MapMove, { refused: false }>).moments;
};
const fixture = (name: MapVisualiserName) => {
  const one = MAP_VISUALISER_BUILDS[name];
  const steps = buildSteps(nestNodes(one.nodes as never));
  return { steps, making: one.build.making, madeBy: madeByOfNodes(one.nodes as never),
    // TR-02: a file or code a step made is no step, so the Map is told its name (the page reads it from the build's files).
    named: madeFileNamesOf(one.nodes as never) };
};
const placedOf = (name: MapVisualiserName) => {
  const { steps, making, madeBy, named } = fixture(name);
  return placeSteps(steps, making, madeBy, named);
};
const rowsByTitle = (name: MapVisualiserName) => Object.fromEntries(placedOf(name).list.map((p) => [p.step.title ?? p.step.defaultTitle, p.moment]));
const byTitle = (name: MapVisualiserName, title: string) => {
  const found = placedOf(name).list.find((p) => (p.step.title ?? p.step.defaultTitle) === title);
  if (!found) throw new Error(`no tile ${title}`);
  return found;
};

/* The rows of pictures 01 and 02, and of the two builds not pictured, written out from the fixtures' `map_moments`. The IHT
   build's two datasets are sent with Step 6 on main (SW-02), so they are on that tile, not a tile of their own at row 1: main's
   fixture is kept (answer 3), and no `map_moments` can bring back that row's same-time line, since Test data's one tile takes
   in Step 2's file; rows 7 and 8 still show same-time pairs. The newsletter's system prompt is a tile (answer 1), so House
   style, the session holding only it, has a box. */
const ROWS: Record<MapVisualiserName, Record<string, number>> = {
  iht: {
    "Desk voice": 1,
    "Every inheritance tax rule a 2026/27 estate can meet": 2,
    "Check both datasets against the rules": 3,
    "Write the engine from the rules table": 4,
    "Engine matches 40 worked cases": 5,
    "Property tests for the taper": 6,
    "Find the edge cases a banker will meet": 7,
    "The seven-year gift timeline": 7,
    "Build the desk calculator as an artifact": 8,
    "A waterfall chart style the client can read": 8,
    "Microsoft 365": 9,
    "Estate letter drafter": 10,
    "Who reviews this estate": 11,
    "Letters pass the compliance wording": 12,
    "Second-line review with the tax team": 13,
  },
  newsletter: {
    "Podcast RSS feed": 1,
    "The newsletter's voice": 1,
    "Pull the new episode and its show notes": 2,
    "Transcribe with both speakers named": 3,
    "Pick three ideas and draft the issue": 4,
    "A square cover from the episode title": 4,
    "Under 600 words, every quote checked": 5,
    "Read, fix and approve in Notion": 6,
    "Send the approved issue with its cover": 7,
  },
  // LP-00: the CLI build with the LP series' sample data. Session 6 sits in Part 3, so its box stays below Sessions 4 and 5.
  cli: {
    "List every config read in the codebase": 1,
    "Find every open issue about config and say what each needs": 1,
    "Group the reads by command": 2,
    "Write the schema from the audit": 3,
    "Add the migration from v1 files": 4,
    "Every v1 fixture loads": 5,
    "Have an agent review every change before you stop": 6,
    "Replace reads in build and serve": 7,
    "Tests for build and serve": 7,
    "Replace reads in deploy and init": 8,
    "Tests for deploy and init": 8,
    "Load the config once and pass it to each command": 9,
    "312 tests pass": 9,
    "Merge the three branches": 10,
    "Make every schema error name the file and the line": 11,
    "Count the lines in YAML from one": 12,
    "Name the file when a key is missing, and give the review two minutes": 13,
    "Stop here: the messages read well": 14,
    "Every error names the file and line": 15,
    "Generate the config reference": 16,
    "Write the upgrade notes": 17,
    "Bump to 3.0 and write the changelog": 18,
    "Tag and publish to npm": 19,
  },
  "cli-plain": {
    "List every config read and its default": 1,
    "Summarise the 40 config issues": 1,
    "Group the reads by command": 2,
    "Write the schema from the audit": 3,
    "Add the migration from v1 files": 4,
    "Every v1 fixture loads": 5,
    "Replace reads in build and serve": 6,
    "Tests for build and serve": 6,
    "Replace reads in deploy and init": 7,
    "Tests for deploy and init": 7,
    "312 tests pass": 8,
    "Turn schema errors into plain messages": 9,
    "Every error names the file and line": 10,
    "Generate the config reference": 11,
    "Write the upgrade notes": 12,
    "Bump to 3.0 and write the changelog": 13,
    "Tag and publish to npm": 14,
  },
  launch: {
    "Turn the roaster's notes into a brief": 1,
    "Twelve images for the mood": 1,
    "Four more in the chosen direction": 2,
    "Ten names, then the short list": 3,
    "Three labels from the direction": 3,
    "Print and pick one with the roaster": 4,
    "The A2 poster": 5,
    "Six square posts": 6,
    "Six captions with alt text": 6,
  },
};

describe("placing the example builds (MV-01 Part 3, test 1)", () => {
  for (const name of MAP_VISUALISER_NAMES)
    it(`places ${name} on the rows its pictures show`, () => {
      expect(rowsByTitle(name)).toEqual(ROWS[name]);
    });

  it("draws outputs on the tile that made them, and the IHT datasets and repository with their steps", () => {
    const placed = placedOf("iht");
    const check = byTitle("iht", "Check both datasets against the rules");
    expect(check.outputs.map((o) => o.name)).toEqual(["estates-clean.csv"]);
    expect(check.inputs).toHaveLength(1);
    expect(placed.list.some((p) => p.step.kind === "file" || p.step.kind === "code" || p.step.kind === "repo")).toBe(false);
    expect(byTitle("iht", "Write the engine from the rules table").outputs.map((o) => o.name)).toEqual(["src/engine/iht.ts"]);
  });

  it("numbers rows 1, 2, 3 with no gaps", () => {
    for (const name of MAP_VISUALISER_NAMES) {
      const rows = [...new Set(placedOf(name).list.map((p) => p.moment))].sort((a, b) => a - b);
      expect(rows).toEqual(rows.map((_, i) => i + 1));
    }
  });
});

describe("the floors refuse Earlier (MV-01 Part 3, test 2)", () => {
  const earlier = (name: MapVisualiserName, title: string) => moveStep(placedOf(name), byTitle(name, title).step.id, -1);

  it("after the step before it in its session", () => {
    const move = earlier("iht", "Property tests for the taper");
    expect(move).toMatchObject({ refused: true, reason: "Can't be earlier: it comes after Step 5 in its session.", floor: { why: "session", stepNumber: 5, at: 6 } });
  });

  it("after a step whose output it takes in", () => {
    expect(earlier("iht", "Check both datasets against the rules")).toMatchObject({ refused: true, reason: "Can't be earlier: it takes in iht-rules-2026-27.md from Step 2." });
    expect(earlier("launch", "Three labels from the direction")).toMatchObject({ refused: true, reason: "Can't be earlier: it takes in direction.png from Step 2." });
  });

  it("below the box above its own", () => {
    expect(earlier("iht", "Find the edge cases a banker will meet")).toMatchObject({ refused: true, reason: "Can't be earlier: its box sits below Step 6.", floor: { why: "box" } });
    expect(earlier("launch", "Ten names, then the short list")).toMatchObject({ refused: true, reason: "Can't be earlier: its box sits below Step 2." });
  });

  it("past the first row, when the step is alone on it", () => {
    expect(earlier("iht", "Desk voice")).toMatchObject({ refused: true, reason: "Already the first step", floor: { why: null } });
  });

  it("never for a step that shares the first row: it moves onto a row of its own above it", () => {
    const placed = placedOf("cli-plain");
    const list = byTitle("cli-plain", "List every config read and its default").step.id;
    const summary = byTitle("cli-plain", "Summarise the 40 config issues").step.id;
    const moved = movedTo(moveStep(placed, list, -1));
    expect([moved[list], moved[summary]]).toEqual([1, 2]);
  });

  it("lets a step that shares a row move onto its own row, then join the row above", () => {
    const placed = placedOf("launch");
    const captions = byTitle("launch", "Six captions with alt text").step.id;
    const posts = byTitle("launch", "Six square posts").step.id;
    const poster = byTitle("launch", "The A2 poster").step.id;
    const once = movedTo(moveStep(placed, captions, -1));
    expect([once[poster], once[captions], once[posts]]).toEqual([5, 6, 7]);
    const twice = movedTo(moveStep(placeSteps(placed.from.steps, setMapMoments(placed.from.making as never, once), placed.from.madeBy), captions, -1));
    expect(twice[captions]).toBe(twice[poster]);
  });
});

describe("Later then Earlier (MV-01 Part 3, test 3)", () => {
  const CASES: [MapVisualiserName, string][] = [
    ["iht", "A waterfall chart style the client can read"],
    ["iht", "Build the desk calculator as an artifact"],
    ["launch", "Six captions with alt text"],
    ["cli-plain", "Tests for deploy and init"],
    ["newsletter", "A square cover from the episode title"],
  ];
  for (const [name, title] of CASES)
    it(`returns ${name}'s moments as they were, moving "${title}"`, () => {
      const placed = placedOf(name);
      const id = byTitle(name, title).step.id;
      const start = Object.fromEntries(placed.list.map((p) => [p.step.id, p.moment]));
      const later = movedTo(moveStep(placed, id, 1));
      expect(later).not.toEqual(start);
      const again = placeSteps(placed.from.steps, setMapMoments(placed.from.making as never, later), placed.from.madeBy);
      expect(movedTo(moveStep(again, id, -1))).toEqual(start);
    });
});

describe("a move that would change nothing is disabled (answer 4)", () => {
  const later = (name: MapVisualiserName, title: string) => moveStep(placedOf(name), byTitle(name, title).step.id, 1);

  it("turns Later off for a step alone on the bottom row, with a note naming its session", () => {
    expect(later("iht", "Second-line review with the tax team")).toMatchObject({ refused: true, nowhere: true, reason: "Already the last step in Session 8" });
    expect(later("cli-plain", "Tag and publish to npm")).toMatchObject({ refused: true, nowhere: true, reason: "Already the last step in Session 9" });
  });

  it("lets a step that shares the bottom row move onto a row of its own below it", () => {
    const placed = placedOf("launch");
    const captions = byTitle("launch", "Six captions with alt text").step.id;
    const posts = byTitle("launch", "Six square posts").step.id;
    const moved = movedTo(moveStep(placed, captions, 1));
    expect([moved[posts], moved[captions]]).toEqual([6, 7]);
  });

  it("turns Later off, with the same note, for the last step in its session when the next box starts below it anyway", () => {
    const placed = placedOf("newsletter");
    const pull = byTitle("newsletter", "Pull the new episode and its show notes").step.id;
    const start = Object.fromEntries(placed.list.map((p) => [p.step.id, p.moment]));
    const move = moveStep(placed, pull, 1);
    expect(move).toEqual({ refused: true, nowhere: true, reason: "Already the last step in Session 1", floor: placed.byId.get(pull)?.floor });
    // Off means nothing is written: the stored moments, and where they place every step, stay as they were.
    const making = setMapMoments(placed.from.making as never, start);
    expect(placeSteps(placed.from.steps, making, placed.from.madeBy).list.map((p) => p.moment)).toEqual(placed.list.map((p) => p.moment));
    expect(mapMomentsOf(making)).toEqual(start);
  });

  it("turns Later off, with no note yet, for a step whose next row holds only steps that must follow it", () => {
    // Open question: these are not the last in their sessions, so "Already the last step in Session n" would be untrue.
    expect(later("iht", "Desk voice")).toMatchObject({ refused: true, nowhere: true, reason: null });
    expect(later("cli-plain", "Write the schema from the audit")).toMatchObject({ refused: true, nowhere: true, reason: null });
  });

  it("gives the floors' refusals as refusals, and a move with nowhere to go as a note", () => {
    expect(moveStep(placedOf("iht"), byTitle("iht", "Property tests for the taper").step.id, -1)).toMatchObject({ nowhere: false });
    expect(moveStep(placedOf("iht"), byTitle("iht", "Desk voice").step.id, -1)).toMatchObject({ nowhere: true, reason: "Already the first step" });
  });

  it("numbers each session as the List does", () => {
    for (const name of MAP_VISUALISER_NAMES) {
      const { steps, making } = fixture(name);
      const made = making as unknown as Making;
      const groups = sessionGroups(steps, made.sessions ?? [], made.session_tools ?? {}, sessionsMetaOf(made), sessionOrderOf(made), storedWorkstreamsOf(made));
      expect(Object.fromEntries(placedOf(name).sessionNumbers)).toEqual(Object.fromEntries(groups.filter((g) => !g.implicit).map((g) => [g.key, g.number])));
    }
  });

  for (const name of MAP_VISUALISER_NAMES)
    it(`never offers ${name} a move that leaves the stored moments as they are`, () => {
      const placed = placedOf(name);
      const start = Object.fromEntries(placed.list.map((p) => [p.step.id, p.moment]));
      for (const p of placed.list)
        for (const dir of [-1, 1] as const) {
          const move = moveStep(placed, p.step.id, dir);
          if (!move.refused) expect(movedTo(move), `${p.step.title} ${dir}`).not.toEqual(start);
          else if (dir === 1) {
            // A disabled Later writes nothing: the draft keeps the moments it had, and they place as before.
            const kept = placeSteps(placed.from.steps, setMapMoments(placed.from.making as never, start), placed.from.madeBy);
            expect(Object.fromEntries(kept.list.map((q) => [q.step.id, q.moment]))).toEqual(start);
            const last = !placed.list.some((q) => q.session === p.session && q.moment > p.moment);
            expect(move).toMatchObject({ nowhere: true, reason: last ? MOMENT_MAP_COPY.notLater(placed.sessionNumbers.get(p.session) ?? null) : null });
          }
        }
    });
});

describe("a session holding only a system prompt (answer 1)", () => {
  it("places the system prompt as its box's tile, so the box is on the Map", () => {
    const placed = placedOf("newsletter");
    const voice = byTitle("newsletter", "The newsletter's voice");
    const houseStyle = (MAP_VISUALISER_BUILDS["newsletter"].build.making.session_order as string[])[1];
    expect(voice.step.kind).toBe("system_prompt");
    expect(voice.session).toBe(houseStyle);
    expect(placed.order).toContain(houseStyle);
  });
});

describe("placing a malformed build (MV-01 Part 3, test 4)", () => {
  const steps = [
    { id: "a", kind: "prompt", title: "A", defaultTitle: "Prompt", session: "s1", uses: [] },
    { id: "b", kind: "prompt", title: null, defaultTitle: "Prompt", session: "s1", uses: [{ kind: "output", node_id: "out" }] },
    { id: "out", kind: "file", title: null, defaultTitle: "out.md", session: "s2", uses: [] },
    { id: "c", kind: "prompt", title: "C", defaultTitle: "Prompt", session: "s2", uses: [{ kind: "output", node_id: "out" }, null, { kind: "output" }] },
    { id: "d", kind: "prompt", title: "D", defaultTitle: "Prompt", session: null, uses: undefined },
  ] as unknown as MapStepIn[];
  const madeBy = new Map([["out", "b"], ["ghost", "nobody"]]);
  const MALFORMED: unknown[] = [
    undefined,
    null,
    "making",
    {},
    { map_moments: "1", map_with: [], map_boxes: 3, map_canvas: {}, session_order: "s1", sessions_meta: [] },
    { map_moments: { a: "2", b: null, c: -4, d: {} }, map_with: { a: 7, c: "missing" }, session_order: ["empty", "s1", 4, "s2"], sessions_meta: { s2: "x", empty: { withAbove: true } } },
    { map_moments: { a: 9, b: 1, c: 1 }, map_with: { a: "b", b: "a" }, session_order: ["s2", "s1"], sessions_meta: { s1: { tool: null, withAbove: true } } },
  ];

  for (const making of MALFORMED)
    it(`places every step of ${JSON.stringify(making) ?? "undefined"}`, () => {
      const placed = placeSteps(steps, making, madeBy);
      for (const id of ["a", "b", "c", "d"]) expect(placed.byId.has(id) || placed.list.some((p) => p.sentWith.includes(id)), id).toBe(true);
      expect(placed.byId.has("out")).toBe(false);
      for (const p of placed.list) {
        expect(Number.isInteger(p.moment) && p.moment >= 1).toBe(true);
        expect(p.moment).toBeGreaterThanOrEqual(p.floor.at);
      }
      for (const p of placed.list) for (const dir of [-1, 1] as const) expect(() => moveStep(placed, p.step.id, dir)).not.toThrow();
    });

  it("places nothing, without throwing, when the steps are not a list", () => {
    expect(placeSteps(undefined as never, {}).list).toEqual([]);
    expect(placeSteps([null, 3] as never, {}).list).toEqual([]);
  });

  it("puts a step with no stored row after the step before it in its session, and raises a stored row under its floor", () => {
    const placed = placeSteps(steps, { map_moments: { a: 2, c: 1 } }, madeBy);
    const at = Object.fromEntries(placed.list.map((p) => [p.step.id, p.moment]));
    expect(at.b).toBe(at.a + 1);
    expect(at.c).toBe(at.b + 1);
    expect(placed.byId.get("c")?.floor).toMatchObject({ why: "input", name: "out.md", stepNumber: at.b });
  });

  it("refuses a move for a step that is not on the Map", () => {
    expect(moveStep(placeSteps(steps, {}, madeBy), "out", -1)).toMatchObject({ refused: true, reason: null });
  });
});

describe("the writers leave every other key (MV-01 Part 3, test 5)", () => {
  for (const name of MAP_VISUALISER_NAMES)
    it(`keeps every other key of ${name}'s making`, () => {
      const making = MAP_VISUALISER_BUILDS[name].build.making;
      const before = JSON.stringify(making);
      const rest = (m: Record<string, unknown>, key: string) => JSON.stringify(Object.entries(m).filter(([k]) => k !== key));
      const key = Object.keys(making.map_boxes as object)[0];
      const writes: [string, Record<string, unknown>][] = [
        ["map_moments", setMapMoments(making, { x: 1 })],
        ["map_with", setMapWith(making, { x: "y" })],
        ["map_canvas", setMapCanvas(making, "paper")],
        ["map_boxes", setMapBox(making, key, { fill: "blue" })],
      ];
      for (const [written, next] of writes) expect(rest(next, written)).toBe(rest(making, written));
      expect(JSON.stringify(making)).toBe(before);
    });
});
