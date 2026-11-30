// MS-14 Part 6 — the guide stays true. The two example files in `design/reference/sandbox/examples/` are what a chat is
// shown and what it sends back: this keeps the parser, the writer and `forChat`'s guide agreeing with them, the way
// `buildfileDocuments.test.ts` keeps the Build File documents true.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { MAP_SANDBOX_NAMES, mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";

import { geometryOf } from "./mapGeometry";
import { evenOut, insertNode, mapLayoutRefusal, moveEdge, nodeById, removeBox, spanNode, splitBox, swapNodes, type MapBox, type MapEnd, type MapLayout, type MapNode, type MapRegion } from "./mapLayout";
import { colsOf, forChat, MAP_FILE_COPY, MAP_FILE_MEASURE, parseMapFile, readMapFile, writeMapFile, type MapFileBuild, type MapFileChange } from "./mapFile";
import { orderFacts, orderRefusal, twoWayProblems } from "./mapOrder";
import { startFromBuild } from "./mapStart";
import { sessionMapFor } from "./sessionMap";

const EXAMPLES = join(process.cwd(), "design", "reference", "sandbox", "examples");
const MAP = readFileSync(join(EXAMPLES, "support-inbox-triage.map.md"), "utf8");

/** A fixture as `MapEditor` gives it to the map file, with a slug. */
function buildOf(name: MapSandboxName): MapFileBuild {
  const fixture = mapSandboxFixture(name);
  return {
    title: name === "supportInbox" ? "Support inbox triage" : fixture.label,
    slug: name === "supportInbox" ? "support-inbox-triage" : name.toLowerCase(),
    maker: "neoscaleai",
    steps: fixture.steps,
    groups: fixture.groups,
    files: fixture.files,
    making: fixture.making,
    results: fixture.results,
  };
}
const INBOX = buildOf("supportInbox");

/** The layout passes every check a drag passes. */
function expectSound(layout: MapLayout, build: MapFileBuild) {
  const facts = orderFacts(build.steps, build.groups, build.files, build.results);
  const model = sessionMapFor({ groups: build.groups, steps: build.steps, files: build.files, making: build.making });
  const partOf = (session: string) => model.parts.find((part) => part.sessions.includes(session))?.key;
  const geometry = geometryOf(layout, MAP_FILE_MEASURE);
  expect(mapLayoutRefusal(layout, partOf)).toBeNull();
  expect(orderRefusal(layout, geometry, facts)).toBeNull();
  expect(twoWayProblems(layout, geometry, facts)).toEqual([]);
}

/* ── a layout's shape: what the file can hold, without ids ── */

const loneBox = (node: MapNode): node is MapRegion & { child: MapBox } => node.kind === "region" && "session" in node.of && node.child.kind === "box" && !node.title && !node.explanation && !node.style && !node.collapsed;

function shapeOf(node: MapNode): unknown {
  if (node.kind === "box") {
    const { id: _id, kind: _kind, ...rest } = node;
    return { box: JSON.parse(JSON.stringify(rest)) };
  }
  // A lone box's session region draws no frame (README Decision 17), and the file doesn't write it.
  if (loneBox(node)) return shapeOf(node.child);
  if (node.kind === "region") return { region: node.of, child: shapeOf(node.child) };
  return { dir: node.dir, cols: node.dir === "across" ? colsOf(node.sizes) : null, children: node.children.map(shapeOf) };
}

function layoutShape(layout: MapLayout): unknown {
  const end = (each: MapEnd) => ("tile" in each ? { tile: each.tile } : { box: (nodeById(layout, each.box) as MapBox).tiles });
  return {
    width: layout.width,
    background: layout.background,
    numbers: layout.numbers,
    dotGrid: layout.dotGrid,
    root: shapeOf(layout.root),
    twoWay: layout.twoWay.map(({ a, b }) => [end(a), end(b)]),
  };
}

describe("examples/support-inbox-triage.map.md", () => {
  it("parses with no changes against the support inbox fixture", () => {
    const parsed = parseMapFile(MAP, INBOX);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.changes).toEqual([]);
    expectSound(parsed.layout, INBOX);
  });

  it("has the structure of 01-finished-map.png", () => {
    const parsed = parseMapFile(MAP, INBOX);
    if ("reason" in parsed) throw new Error(parsed.reason);
    const { root } = parsed.layout;
    expect(root.kind === "split" && root.dir).toBe("down");
    if (root.kind !== "split") return;
    const [text, partA, partB] = root.children;
    expect(root.children).toHaveLength(3);
    expect(text.kind === "box" && text.tiles).toEqual([]);
    // Part A's row: S1 and S2 side by side, 6 columns each.
    expect(partA.kind === "region" && partA.of).toEqual({ part: "ws-a" });
    const row = (partA as MapRegion).child;
    expect(row.kind === "split" && row.dir).toBe("across");
    if (row.kind !== "split") return;
    expect(colsOf(row.sizes)).toEqual([6, 6]);
    expect(row.children.map((each) => (each as MapBox).tiles)).toEqual([["p1", "f2", "p3"], ["p4", "c5", "k6"]]);
    expect((row.children[1] as MapBox).style).toEqual({ fill: "green" });
    expect((row.children[1] as MapBox).indent).toEqual({ k6: 1 });
    // Part B's column: S3's box above the Result box.
    expect(partB.kind === "region" && partB.of).toEqual({ part: "ws-b" });
    const column = (partB as MapRegion).child;
    expect(column.kind === "split" && column.dir).toBe("down");
    if (column.kind !== "split") return;
    expect(column.children.map((each) => [(each as MapBox).tiles, (each as MapBox).title])).toEqual([
      [["a7", "t8"], "Draft and send"],
      [["r9"], "Result"],
    ]);
    // One two-way arrow, tiles 1 and 4.
    expect(parsed.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
  });
});

describe("forChat's guide", () => {
  /** The guide's example: the fenced block under "### Example". */
  const exampleIn = (text: string) => {
    const from = text.indexOf("### Example");
    const open = text.indexOf("```\n", from) + 4;
    return text.slice(open, text.indexOf("\n```", open));
  };

  it.each(MAP_SANDBOX_NAMES)("its example parses with no changes for %s", (name) => {
    const build = buildOf(name);
    const parsed = parseMapFile(exampleIn(forChat(build)), build);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.changes).toEqual([]);
    expectSound(parsed.layout, build);
  });

  it("for the support inbox, it is the example in support-inbox-triage.for-chat.md", () => {
    const given = readFileSync(join(EXAMPLES, "support-inbox-triage.for-chat.md"), "utf8");
    expect(exampleIn(forChat(INBOX))).toBe(exampleIn(given));
  });
});

describe("writeMapFile, then parseMapFile", () => {
  it.each(MAP_SANDBOX_NAMES)("gives the same layout for %s's plain arrangement", (name) => {
    const build = buildOf(name);
    const fixture = mapSandboxFixture(name);
    const plain = startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results);
    const written = writeMapFile(plain, build);
    expect(written).not.toContain(MAP_FILE_COPY.simplified);
    const parsed = parseMapFile(written, build);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.changes).toEqual([]);
    expect(layoutShape(parsed.layout)).toEqual(layoutShape(plain));
  });

  /** A seeded generator (mulberry32), as MS-01's random sequences use, so a failure can be run again. */
  function seeded(seed: number) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 50 layouts from MS-01's operations on the 50-tile build's plain arrangement: each box keeps one session. */
  function randomLayouts(): MapLayout[] {
    const fixture = mapSandboxFixture("fiftyTiles");
    const order = new Map([...fixture.steps.map((step) => step.id), ...fixture.results.map((result) => result.id)].map((id, at) => [id, at]));
    const out: MapLayout[] = [];
    for (let run = 0; run < 50; run += 1) {
      const random = seeded(run + 101);
      const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
      let made = 0;
      const options = { buildOrder: (tile: string) => order.get(tile) ?? 0, newId: () => `g${run}-${(made += 1)}` };
      let current = startFromBuild(fixture.steps, fixture.groups, fixture.making, fixture.results);
      for (let move = 0; move < 4; move += 1) {
        const all: MapNode[] = [];
        const walk = (node: MapNode) => {
          all.push(node);
          if (node.kind === "split") node.children.forEach(walk);
          else if (node.kind === "region") walk(node.child);
        };
        walk(current.root);
        const boxIds = all.filter((node) => node.kind === "box").map((node) => node.id);
        const splits = all.filter((node): node is Extract<MapNode, { kind: "split" }> => node.kind === "split");
        const someBox = pick(boxIds);
        const op = Math.floor(random() * 7);
        const own = (nodeById(current, someBox) as MapBox).tiles;
        const result =
          op === 0
            ? splitBox(current, someBox, random() < 0.5 ? "across" : "down", 0.2 + random() * 0.6, own.length > 1 ? own.slice(Math.ceil(own.length / 2)) : [], options)
            : op === 1
            ? insertNode(current, pick(all).id, pick(all).id, pick(["left", "right", "top", "bottom"] as const), options)
            : op === 2
            ? swapNodes(current, pick(all).id, pick(all).id, options)
            : op === 3
            ? spanNode(current, pick(all).id, options)
            : op === 4 && splits.length
            ? evenOut(current, pick(splits).id, undefined, options)
            : op === 5 && splits.length
            ? moveEdge(current, pick(splits).id, 0, random() - 0.5, options)
            : removeBox(current, someBox, options);
        if (result.ok) current = result.layout;
      }
      out.push(current);
    }
    return out;
  }

  it("holds 50 random layouts: exactly when the file can hold them, and as the file shows them when it can't", () => {
    const build = buildOf("fiftyTiles");
    let exact = 0;
    for (const [at, layout] of randomLayouts().entries()) {
      const written = writeMapFile(layout, build);
      const read = readMapFile(written, build);
      expect(read.ok, `layout ${at}`).toBe(true);
      if (!read.ok) continue;
      // Read back and written again, the file is the same: nothing more is lost the second time (and the comment goes,
      // as what is read back is what the file holds).
      const plainText = (text: string) => text.replace(`<!-- ${MAP_FILE_COPY.simplified} -->\n\n`, "");
      expect(writeMapFile(read.layout, build), `layout ${at}`).toBe(plainText(written));
      if (written.includes(MAP_FILE_COPY.simplified)) continue;
      exact += 1;
      expect(read.changes, `layout ${at}`).toEqual([]);
      expect(layoutShape(read.layout), `layout ${at}`).toEqual(layoutShape(layout));
    }
    // The run means something only when many layouts are held exactly.
    expect(exact).toBeGreaterThan(10);
  });
});

describe("sloppy variants of the example map", () => {
  const variant = (change: (text: string) => string) => parseMapFile(change(MAP), INBOX);
  const expectChange = (text: string, kind: MapFileChange["kind"], change: (text: string) => string) => {
    const parsed = variant(change);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return null;
    expect(parsed.changes).toContainEqual({ kind, text });
    expectSound(parsed.layout, INBOX);
    return parsed;
  };

  it("wrapped in a fence with a paragraph before it", () => {
    const parsed = expectChange(MAP_FILE_COPY.repaired.fence, "repaired", (text) => `Here is the map file you asked for.\n\n\`\`\`markdown\n${text}\`\`\`\n`);
    expect(parsed?.changes).toContainEqual({ kind: "ignored", text: MAP_FILE_COPY.outside });
  });

  it("smart quotes and non-breaking spaces", () => {
    const parsed = expectChange(MAP_FILE_COPY.repaired.quotes, "repaired", (text) => text.replace("Title: Classify", "Title: “Classify”").replace("cols 6 · tiles 1 2 3", "cols 6 · tiles 1 2 3"));
    if (!parsed?.ok) return;
    expect(parsed.layout.root.kind === "split" && JSON.stringify(parsed.layout.root)).toContain('"title":"\\"Classify\\""');
  });

  it("• list markers and | between settings", () => {
    const parsed = variant((text) => text.replace("- Box S1 · cols 6 · tiles 1 2 3 · Stack · notes left", "• Box S1 | cols 6 | tiles 1 2 3 | Stack | notes left"));
    expect(parsed.ok && parsed.changes).toEqual([
      { kind: "repaired", text: MAP_FILE_COPY.repaired.pipes },
      { kind: "repaired", text: MAP_FILE_COPY.repaired.markers },
    ]);
  });

  it("columns adding up to 10", () => {
    const parsed = expectChange(MAP_FILE_COPY.cols(2, 10), "fixed", (text) => text.replace("Box S2 · cols 6", "Box S2 · cols 4"));
    const root = parsed?.layout.root;
    const row = root?.kind === "split" ? (root.children[1] as MapRegion).child : null;
    expect(row?.kind === "split" && colsOf(row.sizes)).toEqual([7, 5]);
  });

  it("tile 6 in S1's box: the box is split per session, and the new box moves down until the order holds", () => {
    const parsed = expectChange(MAP_FILE_COPY.split("Box S1", ["S1", "S2"]), "fixed", (text) => text.replace("tiles 1 2 3 ·", "tiles 1 2 3 6 ·").replace("tiles 4 5 6", "tiles 4 5"));
    expect(parsed?.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.moved("Box S2") });
  });

  it("S3 placed above S1", () => {
    const rows = MAP.split("\n## Row");
    const swapped = [rows[0], rows[1], rows[3].replace("\n\n## Two-way", "").replace(/\n- 1 <-> 4\n?/, ""), rows[2].trimEnd()].join("\n## Row") + "\n\n## Two-way\n- 1 <-> 4\n";
    const parsed = parseMapFile(swapped, INBOX);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.changes.filter((change) => change.kind === "fixed").map((change) => change.text)).toContain(MAP_FILE_COPY.moved("Box S3"));
    expectSound(parsed.layout, INBOX);
  });

  it("two-way 4 and 5", () => {
    expectChange(MAP_FILE_COPY.twoWayRemoved("4 and 5", "These happen one after the other."), "fixed", (text) => text.replace("- 1 <-> 4", "- 4 <-> 5"));
  });

  it("a missing tile", () => {
    expectChange(MAP_FILE_COPY.unplaced(1), "left-out", (text) => text.replace("tiles 4 5 6", "tiles 4 5").replace(" · indent 6", "").replace("  Note 6: Indented one level: it tests Code 5.\n", ""));
  });

  it("a 1 -> 2 line", () => {
    expectChange(MAP_FILE_COPY.lines(1, "1 -> 2"), "ignored", (text) => text.replace("## Two-way", "## Lines\n- 1 -> 2\n\n## Two-way"));
  });

  it("version 2 is refused", () => {
    expect(variant((text) => text.replace("openbuilds_map: 1", "openbuilds_map: 2"))).toEqual({ ok: false, reason: "This map file is version 2. This site reads version 1." });
  });

  it("another build's slug is refused", () => {
    expect(variant((text) => text.replace("build: support-inbox-triage", "build: release-notes"))).toEqual({ ok: false, reason: MAP_FILE_COPY.otherBuild });
  });
});
