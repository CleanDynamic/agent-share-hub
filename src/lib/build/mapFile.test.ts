// MS-14 Parts 1 to 3 — the map file: Copy for chat, the writer, the reader and the parser's repairs, refusals and fixes.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { mapSandboxFixture, type MapSandboxName } from "@/dev/fixtures/mapSandbox";

import {
  forChat,
  forChatFileName,
  looksLikeMapFile,
  MAP_FILE_COPY,
  MAP_FILE_MAX_BYTES,
  mapFileCheck,
  parseMapFile,
  writeMapFile,
  type MapFileBuild,
  type MapFileParse,
} from "./mapFile";
import type { MapBox, MapLayout, MapRegion } from "./mapLayout";
import { box, layout, region, split } from "./mapSandboxTestSupport";

const EXAMPLES = join(process.cwd(), "design", "reference", "sandbox", "examples");
const GIVEN = readFileSync(join(EXAMPLES, "support-inbox-triage.for-chat.md"), "utf8");
const MAP = readFileSync(join(EXAMPLES, "support-inbox-triage.map.md"), "utf8");

function buildOf(name: MapSandboxName = "supportInbox", over: Partial<MapFileBuild> = {}): MapFileBuild {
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
    ...over,
  };
}
const INBOX = buildOf();

/** A small map file for the support inbox, with `rows` after the header. */
const file = (rows: string, header = "openbuilds_map: 1\nbuild: support-inbox-triage") => `${header}\n\n${rows}\n`;
const ok = (parsed: MapFileParse) => {
  if ("reason" in parsed) throw new Error(parsed.reason);
  return parsed;
};
const PLAIN = "## Row\n- Box S1 · cols 6 · tiles 1 2 3\n- Box S2 · cols 6 · tiles 4 5 6\n\n## Row\n- Box S3 · cols 12 · tiles 7 8 9";

describe("forChat", () => {
  const out = forChat(INBOX);

  it("is the support inbox's file", () => {
    expect(out).toMatchSnapshot();
  });

  it("has the example's sections and tables, in its words", () => {
    const headings = (text: string) => text.split("\n").filter((line) => /^#{1,4} /.test(line));
    expect(headings(out)).toEqual(headings(GIVEN));
    const tables = (text: string) => text.split("\n").filter((line) => line.startsWith("|"));
    expect(tables(out)).toEqual(tables(GIVEN));
    // The opening paragraph, the counts, the request.
    for (const line of [GIVEN.split("\n")[2], "- 9 tiles in 3 sessions and 2 parts", "- Made by: @neoscaleai", "(Write in plain language how you want the map to look, then send this file to the chat.)"]) expect(out).toContain(line);
  });

  it("lists what can run at the same time from canBeSimultaneous: the code's pairs, not the example's", () => {
    expect(out).toContain("a two-way arrow is allowed: 1 and 4, 1 and 5, 1 and 6, 2 and 4, 2 and 5, 2 and 6, 3 and 5, 3 and 6, 5 and 7, 5 and 8, 5 and 9, 6 and 7, 6 and 8, 6 and 9.");
    // 7 and 8 are one session; S1 and S2 aren't simultaneous (Prompt 3 uses Prompt 4).
    expect(out).not.toContain("7 and 8");
    expect(out).not.toContain("S1 and S2");
  });

  it("never holds prompt text, code, a uuid or an email", () => {
    for (const step of INBOX.steps) if (step.text) expect(out).not.toContain(step.text);
    expect(out).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/i);
    expect(out).not.toMatch(/@[a-z0-9-]+\.[a-z]/i);
    const leaky = buildOf("supportInbox", { title: "Ask ops@example.com about 1f2e3d4c-1234-4abc-8def-0123456789ab" });
    const said = forChat(leaky);
    expect(said).not.toContain("ops@example.com");
    expect(said).not.toContain("1f2e3d4c-1234");
  });

  it("adds the current map when one is stored, and says to change it or start again", () => {
    const stored = forChat(buildOf("removedTile"));
    expect(stored).toContain("## The current map");
    expect(stored).toContain("Change this map, or start again, as the request says.");
    expect(stored.indexOf("## The current map")).toBeLessThan(stored.indexOf("## My request"));
    expect(out).not.toContain("## The current map");
  });

  it("for a large build lists only tiles from sessions that ran side by side, and says so", () => {
    const fifty = forChat(buildOf("fiftyTiles"));
    expect(fifty).toContain("This build is large, so only tiles from sessions that ran side by side are listed");
  });

  it("names the download after the slug", () => {
    expect(forChatFileName(INBOX)).toBe("support-inbox-triage.for-chat.md");
    expect(forChatFileName({ slug: null, id: "b-1" })).toBe("b-1.for-chat.md");
  });
});

describe("writeMapFile", () => {
  it("writes a frame round part of a row as close as it can, and says so at the top", () => {
    const nested = layout(
      split("root", "down", [
        split("row", "across", [region("s1", { session: "typed-s1" }, split("col", "down", [box("a", ["p1"]), box("b", ["f2", "p3"])]), { title: "Kept" }), box("c", ["p4", "c5", "k6"])]),
        box("d", ["a7", "t8", "r9"]),
      ]),
    );
    const written = writeMapFile(nested, INBOX);
    expect(written.split("\n")[0]).toBe(`<!-- ${MAP_FILE_COPY.simplified} -->`);
    expect(written).toContain("- Column · cols 6\n  - Box S1 · tiles 1\n  - Box S1 · tiles 2 3\n- Box S2 · cols 6 · tiles 4 5 6");
  });

  it("writes every box setting the format has", () => {
    const styled = layout(
      split("root", "down", [
        box("t", [], { explanation: "Read this first.", title: "Intro", style: { fill: "amber" } }),
        split("row", "across", [
          box("a", ["p1", "f2", "p3"], { layout: "grid", gridColumns: 3, notesSide: "left", indent: { f2: 2 }, show: { p1: ["text", "settings"] }, notes: { p3: "Waits." }, style: { border: "dashed", corners: 8 }, collapsed: true }),
          box("b", ["p4", "c5", "k6"], { layout: "across" }),
        ], [0.25, 0.75]),
        box("c", ["a7", "t8", "r9"]),
      ]),
      { dotGrid: true, width: 1200, background: "#112233", numbers: "part" },
    );
    const written = writeMapFile(styled, INBOX);
    expect(written).toContain("width: wide\nbackground: #112233\nnumbers: part\ntiles: 9\ndot_grid: on");
    expect(written).toContain("- Text · cols 12 · fill amber\n  Read this first.\n  Title: Intro");
    expect(written).toContain("- Box S1 · cols 3 · tiles 1 2 3 · Grid 3 · notes left · indent 2:2 · show 1: text settings · border dashed · corners 8 · collapsed\n  Note 3: Waits.");
    expect(written).toContain("- Box S2 · cols 9 · tiles 4 5 6 · Across");
    const back = ok(parseMapFile(written, INBOX));
    expect(back.changes).toEqual([]);
    expect(writeMapFile(back.layout, INBOX)).toBe(written);
  });
});

describe("parseMapFile: refused", () => {
  it.each([
    ["no openbuilds_map", "build: support-inbox-triage\n\n## Row\n- Box S1 · cols 12 · tiles 1", MAP_FILE_COPY.notAMapFile],
    ["version 3", file(PLAIN, "openbuilds_map: 3\nbuild: support-inbox-triage"), MAP_FILE_COPY.version("3")],
    ["no build", file(PLAIN, "openbuilds_map: 1"), MAP_FILE_COPY.noBuild],
    ["another build", file(PLAIN, "openbuilds_map: 1\nbuild: other"), MAP_FILE_COPY.otherBuild],
    ["no tiles", file("## Row\n- Text · cols 12\n  Only words."), MAP_FILE_COPY.noTiles],
    ["only unknown tiles", file("## Row\n- Box S1 · cols 12 · tiles 40 41"), MAP_FILE_COPY.noTiles],
  ])("%s", (_name, text, reason) => {
    expect(parseMapFile(text, INBOX)).toEqual({ ok: false, reason });
  });

  it("over 200 KB, before reading it", () => {
    expect(parseMapFile(`${file(PLAIN)}${"x".repeat(MAP_FILE_MAX_BYTES)}`, INBOX)).toEqual({ ok: false, reason: MAP_FILE_COPY.tooLarge });
  });

  it("reads the build by its id when it has no slug", () => {
    const byId = buildOf("supportInbox", { slug: null, id: "b-42" });
    expect(parseMapFile(file(PLAIN, "openbuilds_map: 1\nbuild: b-42"), byId).ok).toBe(true);
  });
});

describe("parseMapFile: repairs and what is ignored, each listed", () => {
  it("a missing cols on a row's only item means 12", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · tiles 1 2 3\n\n## Row\n- Box S2 · cols 12 · tiles 4 5 6"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "repaired", text: MAP_FILE_COPY.repaired.onlyItem(1) });
  });

  it("several items without cols share what is left", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · tiles 1 2 3\n- Box S2 · tiles 4 5 6"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.colsMissing(1, 2) });
    // One row: the root is the row.
    expect(parsed.layout.root.kind === "split" && parsed.layout.root.sizes).toEqual([0.5, 0.5]);
  });

  it("settings, frames, header values, two-way lines and box lines it can't read are ignored and listed", () => {
    const parsed = ok(
      parseMapFile(
        `openbuilds_map: 1\nbuild: support-inbox-triage\nwidth: huge\nbackground: tartan\nnumbers: roman\ndot_grid: maybe\ntiles: lots\n\n## Row\nFrame: Part Z\n- Box S1 · cols 6 · tiles 1 2 3 · sparkles · fill purple · indent 9\n  Mood: calm\n  Note 7: not here\n- Box S2 · cols 6 · tiles 4 5 6\n\n## Notes\nSome words.\n\n## Two-way\n- 1 and 4\n`,
        INBOX,
      ),
    );
    const said = parsed.changes.map((change) => `${change.kind}: ${change.text}`);
    expect(said).toEqual(
      expect.arrayContaining([
        `ignored: ${MAP_FILE_COPY.header("width", "huge")}`,
        `ignored: ${MAP_FILE_COPY.header("background", "tartan")}`,
        `ignored: ${MAP_FILE_COPY.header("numbers", "roman")}`,
        `ignored: ${MAP_FILE_COPY.header("dot_grid", "maybe")}`,
        `ignored: ${MAP_FILE_COPY.header("tiles", "lots")}`,
        `ignored: ${MAP_FILE_COPY.frame(1, "Part Z")}`,
        `ignored: ${MAP_FILE_COPY.setting(1, "sparkles")}`,
        `ignored: ${MAP_FILE_COPY.setting(1, "fill purple")}`,
        `ignored: ${MAP_FILE_COPY.tileSetting(1, "9")}`,
        `ignored: ${MAP_FILE_COPY.boxLine(1, "Mood: calm")}`,
        `ignored: ${MAP_FILE_COPY.tileSetting(1, "7")}`,
        `ignored: ${MAP_FILE_COPY.twoWayLine("1 and 4")}`,
        `ignored: ${MAP_FILE_COPY.outside}`,
      ]),
    );
    // "Ignored text outside the map" is listed once.
    expect(said.filter((line) => line.endsWith(MAP_FILE_COPY.outside))).toHaveLength(1);
  });

  it("reads the header in any order, a width in px, and a hex background", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · cols 12 · tiles 1 2 3", "background: #aabbcc\nbuild: support-inbox-triage\nwidth: 2000px\nopenbuilds_map: 1\nnumbers: session\ndot_grid: on"), INBOX));
    expect([parsed.layout.width, parsed.layout.background, parsed.layout.numbers, parsed.layout.dotGrid]).toEqual([1600, "#AABBCC", "session", true]);
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.width(1600) });
  });
});

describe("parseMapFile: fixed and left out, each listed", () => {
  it("a tile listed twice keeps its first place; a number the build doesn't have is dropped", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · cols 6 · tiles 1 2 3 12\n- Box S2 · cols 6 · tiles 4 5 6 3"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.unknown("12") });
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: "Tile 3 was listed twice; its first place is kept." });
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: "Tile 12 isn't in this build." });
  });

  it("a box whose label isn't its tiles' session is labelled from the tiles", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S2 · cols 6 · tiles 1 2 3\n- Box S1 · cols 6 · tiles 4 5 6"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.label("S2", "S1") });
  });

  it("tiles out of build order inside a box are put in order", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · cols 6 · tiles 3 1 2\n- Box S2 · cols 6 · tiles 4 5 6"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.sorted("Box S1") });
  });

  it("a box with no tiles left is taken out", () => {
    const parsed = ok(parseMapFile(file(`${PLAIN}\n- Box S3 · cols 6 · tiles 7`), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.emptyBox(2) });
  });

  it("a frame round another session's tiles, or outside its part's frame, is left out", () => {
    const parsed = ok(parseMapFile(file("## Row\nFrame: Part A\n- Box S1 · cols 6 · tiles 1 2 3\n- Box S2 · cols 6 · tiles 4 5 6\n\n## Row\nFrame: S1\n- Box S3 · cols 12 · tiles 7 8 9"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.frameWrong(2, "S1") });
    const outside = ok(parseMapFile(file("## Row\nFrame: Part A\n- Box S1 · cols 12 · tiles 1 2 3\n\n## Row\nFrame: S2\n- Box S2 · cols 12 · tiles 4 5 6\n\n## Row\n- Box S3 · cols 12 · tiles 7 8 9"), INBOX));
    expect(outside.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.frameOutside(2, "S2") });
  });

  it("rows next to each other with the same part's frame share one frame", () => {
    const parsed = ok(parseMapFile(file("## Row\nFrame: Part A\n- Box S2 · cols 12 · tiles 4 5 6\n\n## Row\nFrame: Classify and rules\n- Box S1 · cols 12 · tiles 1 2 3\n\n## Row\nFrame: Part B\nFrame: S3\n- Box S3 · cols 12 · tiles 7 8 9"), INBOX));
    expect(parsed.changes).toEqual([]);
    const root = parsed.layout.root;
    expect(root.kind === "split" && root.children.map((kid) => (kid as MapRegion).of)).toEqual([{ part: "ws-a" }, { part: "ws-b" }]);
    expect(((root as { children: MapRegion[] }).children[1].child as MapRegion).of).toEqual({ session: "typed-s3" });
  });

  it("text over the limits is cut, and each cut listed", () => {
    const parsed = ok(parseMapFile(file(`## Row\n- Box S1 · cols 6 · tiles 1 2 3\n  Title: ${"t".repeat(90)}\n  Note 1: ${"n".repeat(210)}\n- Box S2 · cols 6 · tiles 4 5 6\n  Explanation: ${"e".repeat(300)}\n\n## Row\n- Box S3 · cols 12 · tiles 7 8 9`), INBOX));
    expect(parsed.changes).toEqual(expect.arrayContaining([MAP_FILE_COPY.cut("title", 80), MAP_FILE_COPY.cut("note", 200), MAP_FILE_COPY.cut("explanation", 280)].map((text) => ({ kind: "fixed", text }))));
    const first = (parsed.layout.root as { children: { children: MapBox[] }[] }).children[0].children[0];
    expect([first.title?.length, first.notes.p1.length]).toEqual([80, 200]);
  });

  it("says when the build has changed since the file was made, and which tiles aren't placed", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · cols 6 · tiles 1 2 3\n- Box S2 · cols 6 · tiles 4 5", "openbuilds_map: 1\nbuild: support-inbox-triage\ntiles: 8"), INBOX));
    expect(parsed.changes).toEqual(expect.arrayContaining([
      { kind: "left-out", text: MAP_FILE_COPY.changedSince(9, 8) },
      { kind: "left-out", text: MAP_FILE_COPY.unplaced(4) },
    ]));
  });

  it("two sessions' boxes as two-way ends: refused when they aren't simultaneous; a pair listed twice is kept once", () => {
    const parsed = ok(parseMapFile(file(`${PLAIN}\n\n## Two-way\n- S1 <-> S2\n- 1 <-> 4\n- 4 <-> 1\n- 1 <-> 40`), INBOX));
    expect(parsed.changes).toEqual(expect.arrayContaining([
      { kind: "fixed", text: MAP_FILE_COPY.twoWayRemoved("S1 and S2", "These happen one after the other.") },
      { kind: "fixed", text: MAP_FILE_COPY.twoWayTwice("4 and 1") },
      { kind: "fixed", text: MAP_FILE_COPY.twoWayEnd("1 and 40") },
    ]));
    expect(parsed.layout.twoWay).toEqual([{ a: { tile: "p1" }, b: { tile: "p4" } }]);
  });

  it("a two-way pair that isn't level slides level", () => {
    // Refund rules sits under a text box, lower than tile 1: space above it brings tile 4 level with tile 1.
    const parsed = ok(parseMapFile(file("## Row\n- Column · cols 6\n  - Text\n    Words first.\n  - Box S2 · tiles 4 5 6\n- Box S1 · cols 6 · tiles 1 2 3\n\n## Row\n- Box S3 · cols 12 · tiles 7 8 9\n\n## Two-way\n- 1 <-> 4"), INBOX));
    expect(parsed.changes).toContainEqual({ kind: "fixed", text: MAP_FILE_COPY.twoWaySlid("1 and 4") });
    expect(parsed.layout.twoWay).toHaveLength(1);
  });

  it("a box too narrow for the canvas widens the canvas", () => {
    const parsed = ok(parseMapFile(file("## Row\n- Box S1 · cols 2 · tiles 1 2 3\n- Box S2 · cols 10 · tiles 4 5 6\n\n## Row\n- Box S3 · cols 12 · tiles 7 8 9"), INBOX));
    expect(parsed.changes.some((change) => change.text.startsWith("The canvas widened to"))).toBe(true);
  });
});

describe("looksLikeMapFile", () => {
  it.each([
    [MAP, true],
    [`\`\`\`\n${MAP}\`\`\``, true],
    ["build: x\nopenbuilds_map: 1\n", true],
    ["Here is a map:\nopenbuilds_map: 1", false],
    ["openbuilds_build: 1", false],
    ["just some text", false],
  ])("%#", (text, expected) => {
    expect(looksLikeMapFile(text)).toBe(expected);
  });
});

describe("mapFileCheck", () => {
  it("ticks what is fine: tiles placed, order, two-way arrows, frames", () => {
    const parsed = ok(parseMapFile(MAP, INBOX));
    expect(mapFileCheck(parsed.layout, INBOX)).toEqual(["9 of 9 tiles placed", "Order holds in every row", "1 two-way arrow: tiles 1 and 4", "Frames for Part A and Part B"]);
    const bare: MapLayout = ok(parseMapFile(file("## Row\n- Box S1 · cols 12 · tiles 1 2 3"), INBOX)).layout;
    expect(mapFileCheck(bare, INBOX)).toEqual(["3 of 9 tiles placed", "Order holds in every row", "No two-way arrows"]);
  });
});
