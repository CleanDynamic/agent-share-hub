// LP-09: which version of its file a loop's turns used, and which one its lines are from, on the CLI build with the LP sample data.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../e2e/fixtures/map-visualiser/loops";
import { readerViewOf } from "@/pages/site/build/readerView";

import { buildLinksOf, storedLinksOf, type BuildLink } from "./buildLinks";
import { linksForCopy, storedLink } from "./buildLinkWrites";
import { linesReadOf, linesFromOf, newestOf, pinned, ruleFromAfter, sameFile, usedByATurn, versionsUsed, withRuleFrom } from "./definitionVersions";
import { linkGroupsOf, type LinkBuild, type LoopGroup } from "./linkGroups";
import { repeatsLink, ruleWords } from "./linkMaking";
import { linkPiecesOf } from "./linkPieces";
import { nestNodes } from "./nodes";
import { builtBySession } from "./placement";

type Raw = Record<string, unknown>;
type Row = { id: string; title: string | null; type: string; payload: Raw } & Raw;
const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as Row[];
const links = buildLinksOf(build.making);
const loop = links.find((link) => link.id === CLI_LINKS.reviews) as BuildLink;
const settings2 = rows.find((row) => row.id === loop.definition?.node) as Row;
const settings1 = rows.find((row) => row.id === settings2.payload.based_on) as Row;
const LINES = '{ "hooks": { "SubagentStop": [{ "hooks": [{ "type": "agent", "agent": "reviewer" }] }] } }';

function wholeOf(list: readonly Row[]): LinkBuild {
  const tree = nestNodes(list as never);
  const view = readerViewOf({ making: build.making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  return { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() };
}
const whole = wholeOf(rows);
const idOf = (number: string) => whole.steps.find((step) => step.number === number)!.id;
/** Version 3, made in Step 19: after the four turns. */
const third: Row = { ...settings2, id: "settings-3", position: 9_000, payload: { ...settings2.payload, source: LINES, based_on: settings2.id, made_by: idOf("19") } };
const later = wholeOf([...rows, third]);
const [pieces, laterPieces] = [linkPiecesOf(whole), linkPiecesOf(later)];
const groupIn = (link: BuildLink, of: LinkBuild) => linkGroupsOf([link], of).byId.get(link.id) as LoopGroup;

describe("LP-09: the version each turn used", () => {
  it("turns 1 to 3 used version 1, the one made in turn 3 is used from turn 4, and a version 3 changes none of them", () => {
    for (const of of [pieces, laterPieces]) expect(["15", "16", "17", "18"].map((n) => versionsUsed(loop, of).get(idOf(n)))).toEqual([1, 1, 1, 2]);
    const groups = linkGroupsOf([loop], later);
    expect(groups.usedVersion.get(idOf("15"))).toEqual(["Used version 1 of settings.json"]);
    expect(groups.usedVersion.get(idOf("18"))).toEqual(["Used version 2 of settings.json"]);
    expect((groups.byId.get(loop.id) as LoopGroup).older).toBe("Older turns used version 1");
  });

  it("a link pinned to the first version says it of every turn, and one that names none says nothing", () => {
    const first = { ...loop, definition: { node: settings1.id, version: "1" } };
    expect([...versionsUsed(first, laterPieces).values()]).toEqual([1, 1, 1, 1]);
    expect(groupIn(first, later).older).toBeNull();
    expect(versionsUsed({ ...loop, definition: { node: settings2.id } }, pieces).size).toBe(0);
    expect(versionsUsed({ ...loop, definition: undefined }, pieces).size).toBe(0);
  });

  it("confirmed, a loop is pinned to the version its last turn used, whichever one the file is at now", () => {
    expect(pinned("settings-3", loop, laterPieces)).toEqual({ node: settings2.id, version: "2" });
    expect(pinned("settings-3", { parts: loop.parts.slice(0, 2) }, laterPieces)).toEqual({ node: settings1.id, version: "1" });
    // A file added after the turns: the one the builder named.
    const alone = rows.map((row) => (row.id === settings1.id ? { ...row, payload: { ...row.payload, made_by: idOf("19") } } : row)).filter((row) => row.id !== settings2.id);
    const only = linkPiecesOf(wholeOf(alone));
    expect(pinned(settings1.id, loop, only)).toEqual({ node: settings1.id, version: "1" });
    expect([...versionsUsed({ ...loop, definition: { node: settings1.id, version: "1" } }, only).values()]).toEqual([1, 1, 1, 1]);
    // A prompt that asked for the loop has no versions.
    expect(pinned(idOf("15"), loop, pieces)).toEqual({ node: idOf("15") });
  });

  it("new text is a new version once a turn has used it, and not before", () => {
    expect([settings1.id, settings2.id, "settings-3"].map((id) => usedByATurn(id, links, laterPieces))).toEqual([true, true, false]);
    // The other file the loop is defined in has one version, and every turn used it.
    const review = rows.find((row) => row.title === ".claude/agents/review.md") as Row;
    expect(usedByATurn(review.id, links, pieces)).toBe(true);
    expect(usedByATurn(settings2.id, [], pieces)).toBe(false);
    const other = rows.find((row) => row.type === "code" && !row.payload.defines) as Row;
    expect(usedByATurn(other.id, links, pieces)).toBe(false);
  });

  it("the newest version is the one that is offered, for a file as for code", () => {
    expect(newestOf(settings1.id, laterPieces)?.id).toBe("settings-3");
    expect(laterPieces.definers(loop.id).map((piece) => piece.id)).toContain("settings-3");
    expect(sameFile(settings1.id, "settings-3", laterPieces)).toBe(true);
    const files = [settings1, settings2, third].map((row, at) => ({ ...row, type: "document", payload: { ...row.payload, title: "nightly.json", summary: `Version ${at + 1}` } }));
    const filed = linkPiecesOf(wholeOf([...rows.filter((row) => row.id !== settings1.id && row.id !== settings2.id), ...files]));
    expect(filed.piece(settings2.id)?.step?.kind).toBe("file");
    expect(newestOf(settings1.id, filed)?.id).toBe("settings-3");
    expect(["15", "18"].map((n) => versionsUsed(loop, filed).get(idOf(n)))).toEqual([1, 2]);
  });
});

describe("LP-09: the version the lines are from", () => {
  const two = linesReadOf(settings2.id, pieces)!;
  const three = linesReadOf("settings-3", laterPieces)!;
  const read: BuildLink = { ...loop, rule: { ...two.rule, stop: "after 3 reviews" }, ruleFrom: { node: settings2.id, version: "2" } };

  it("is stored as rule_from, and read back; one with no version is not one", () => {
    expect(storedLink(read)).toMatchObject({ rule_from: { node: settings2.id, version: "2" } });
    expect(storedLinksOf({ links: [storedLink(read)] })[0].ruleFrom).toEqual(read.ruleFrom);
    expect(storedLinksOf({ links: [{ ...storedLink(read), rule_from: { node: "x" } }] })[0]).not.toHaveProperty("ruleFrom");
    expect(storedLink({ ...read, ruleFrom: undefined }, storedLink(read))).not.toHaveProperty("rule_from");
  });

  it("a copy points at its own copy of the file, and has none when the file stayed behind", () => {
    const came = (missing: string | null) => ({ node: (id: string) => (id === missing ? null : `copy-${id}`), session: (key: string) => key });
    const [copy] = linksForCopy({ links: [storedLink(read)] }, came(null)) as Raw[];
    expect(copy.rule_from).toEqual({ node: `copy-${settings2.id}`, version: "2" });
    const [without] = linksForCopy({ links: [storedLink(read)] }, came(settings2.id)) as Raw[];
    expect(without).not.toHaveProperty("rule_from");
    expect(without.rule).toEqual(read.rule);
  });

  it("stays while a line is as the file gave it, and goes when none is", () => {
    const after = (rule: BuildLink["rule"]) => ruleFromAfter(rule, read, pieces);
    expect(after(read.rule)).toEqual(read.ruleFrom);
    expect(after({ ...read.rule, when: "the build finishes" })).toEqual(read.ruleFrom);
    // Stop was the builder's own, so keeping it alone keeps nothing the file gave.
    expect(after({ when: "the build finishes", then: "I read it", stop: "after 3 reviews" })).toBeUndefined();
    expect(after({})).toBeUndefined();
    expect(withRuleFrom({ ...read, rule: { then: "I read it" } }, read, pieces)).not.toHaveProperty("ruleFrom");
    // Its file is gone: a line nobody changed is still the one that was read.
    const gone = { piece: () => null };
    expect(ruleFromAfter({ ...read.rule, when: "the build finishes" }, read, gone)).toEqual(read.ruleFrom);
  });

  it("lines that were typed have none, whatever the file says, and nothing is filled in for an older loop", () => {
    const old = { ...read, ruleFrom: undefined };
    expect(ruleFromAfter(old.rule, old, pieces)).toBeUndefined();
    expect(ruleFromAfter(old.rule, old, pieces, two)).toBeUndefined();
    expect(ruleFromAfter({ then: "I fixed it" }, null, pieces, two)).toBeUndefined();
    expect(linesFromOf(old, laterPieces)).toBeNull();
    expect(ruleFromAfter(two.rule, null, pieces, two)).toEqual({ node: settings2.id, version: "2" });
  });

  it("a later version is said, and only a later one", () => {
    expect(linesFromOf(read, pieces)).toEqual({ name: "settings.json", version: "2", newer: null });
    expect(linesFromOf(read, laterPieces)).toEqual({ name: "settings.json", version: "2", newer: { node: "settings-3", version: "3" } });
    expect(linesFromOf({ ruleFrom: { node: "gone", version: "2" } }, pieces)).toBeNull();
  });

  it("read again and confirmed: the lines and rule_from change, and the definition does not", () => {
    const typed = { ...ruleWords(read), ...three.rule };
    const next = repeatsLink(read.id, [], { by: "file", rule: typed, what: "reviews", file: "settings-3", defines: ["settings-3"], read: three, again: true }, laterPieces, read)!;
    expect(next).toMatchObject({ rule: { when: "a subagent stops", then: "the reviewer agent starts", stop: "after 3 reviews" }, ruleFrom: { node: "settings-3", version: "3" }, definition: loop.definition, limit: loop.limit, parts: loop.parts });
    expect(versionsUsed(next, laterPieces)).toEqual(versionsUsed(read, laterPieces));
    // The same lines in a newer version are still read from it.
    expect(ruleFromAfter(read.rule, read, laterPieces, { ...three, rule: two.rule }, true)).toEqual({ node: "settings-3", version: "3" });
  });
});
