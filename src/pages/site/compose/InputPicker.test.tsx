// TR-04 Part 1b: picking an input by hand. Every session's pieces, newest session last, a search, a version where a piece has more than
// one, and a session's branch.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildSteps, groupKey, inputRefusal, makersOf, sessionGroups } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import type { InputOption } from "./detailsModel";
import { bringTogetherOptions, resolveView, type ViewContext } from "./detailsView";
import { InputPicker } from "./InputPicker";
import { INPUT_PICKER_COPY, inputRowGroups, versionRows } from "./inputPickerModel";

afterEach(cleanup);

const node = (id: string, type: string, payload: Record<string, unknown>, position: number): NodeTree =>
  ({ id, build_id: "b", parent_id: null, type, title: null, note: null, payload, position, source_ref: null, event_id: null, children: [] }) as unknown as NodeTree;

const S1 = "typed-1";
const S2 = "typed-2";
const S3 = "typed-3";
const code = (id: string, by: string, at: number, more: Record<string, unknown> = {}) => node(id, "code", { filename: "src/schema.ts", language: "typescript", source: id, made_by: by, ...more }, at);
/** Session 1 makes a schema; Session 2, on its own branch, changes it twice; Session 3 joins. */
const tree: NodeTree[] = [
  node("p1", "prompt", { text: "Write the schema", session: S1 }, 1),
  code("c1", "p1", 2),
  node("p2", "prompt", { text: "Change it", session: S2 }, 3),
  code("c2", "p2", 4, { based_on: "c1" }),
  node("p3", "prompt", { text: "Join them", session: S3 }, 5),
  code("c3", "p3", 6, { based_on: "c2" }),
  node("d1", "document", { title: "brand.md" }, 7),
];
const making = { [S1]: { title: "The schema" }, [S2]: { ownCopy: "fix-totals" }, [S3]: {} };

function contextOf(of: NodeTree[], id: string): ViewContext {
  const steps = buildSteps(of);
  return { selectedId: id, steps, groups: sessionGroups(steps, [], {}, making as never, [S1, S2, S3]), tree: of, sources: [], sourceFiles: [], promptsState: () => ({ prompts: undefined, error: false }), intoResult: new Set(), media: () => undefined };
}
const optionsOf = (id: string, of = tree) => (resolveView(contextOf(of, id)) as unknown as { options: InputOption[] }).options;

describe("what the picker lists", () => {
  it("every session's pieces under their session, newest last, after the build's own files", () => {
    const groups = inputRowGroups(optionsOf("p3"));
    expect(groups.map((group) => group.head)).toEqual([INPUT_PICKER_COPY.outside, "Session 1 · The schema", "Session 2"]);
    expect(groups.map((group) => group.rows.map((row) => row.option.key))).toEqual([["file:d1"], ["output:p1"], [`branch:${S2}`, "output:p2", "file:c2"]]);
  });

  it("one row per file, at its newest version before this step, with the versions to choose from newest first", () => {
    const row = optionsOf("p3").find((option) => option.key === "file:c2") as InputOption;
    expect(row).toMatchObject({ name: "src/schema.ts", kind: "Code", number: "2.1" });
    expect(row.versions?.map((version) => [version.use.node_id, version.number, version.step])).toEqual([["c2", "2.1", "Step 2"], ["c1", "1.1", "Step 1"]]);
    expect(versionRows(row).map((one) => [one.name, one.line])).toEqual([["2.1 · Step 2", INPUT_PICKER_COPY.newest], ["1.1 · Step 1", ""]]);
    // Step 2 comes before its own version, so only the first is offered, with nothing to choose.
    const earlier = optionsOf("p2").find((option) => option.key === "file:c1") as InputOption;
    expect(earlier.versions).toBeUndefined();
  });

  it("never offers a piece the step could not take in, and offers another session's branch but not its own", () => {
    for (const id of ["p1", "p2", "p3"]) {
      const { steps } = contextOf(tree, id);
      for (const option of optionsOf(id)) expect(inputRefusal(id, [], option.use, steps, makersOf(tree)), option.key).toBeNull();
    }
    expect(optionsOf("p2").map((option) => option.key)).not.toContain(`branch:${S2}`);
    expect(optionsOf("p1").map((option) => option.key)).toContain(`branch:${S2}`);
  });

  it("lists a branch taken in as an input by the session's own name for it, and does not offer it again", () => {
    const taken = tree.map((one) => (one.id === "p3" ? { ...one, payload: { ...(one.payload as object), uses: [{ kind: "branch", node_id: S2 }, { kind: "file", node_id: "c1" }] } } : one)) as NodeTree[];
    const view = resolveView(contextOf(taken, "p3")) as unknown as { uses: { label: string; sub: string }[]; options: InputOption[] };
    expect(view.uses.map((row) => [row.label, row.sub])).toEqual([["fix-totals", "Branch"], ["src/schema.ts", "1.1 · Code"]]);
    expect(view.options.map((option) => option.key)).not.toContain(`branch:${S2}`);
  });

  it("a search keeps the rows that hold every word: a name, a number, a session, a branch", () => {
    const keys = (query: string) => inputRowGroups(optionsOf("p3"), query).flatMap((group) => group.rows.map((row) => row.key));
    expect(keys("schema.ts")).toEqual(["file:c2"]);
    expect(keys("2.1")).toEqual(["file:c2"]);
    expect(keys("totals")).toEqual([`branch:${S2}`]);
    expect(keys("session 1")).toEqual(["output:p1"]);
    expect(keys("nothing at all")).toEqual([]);
  });
});

describe("LP-03: a session's branch, and what a new manual step can bring together", () => {
  const withTools = (id: string) => ({ ...contextOf(tree, id), groups: contextOf(tree, id).groups.map((group) => ({ ...group, tool: { 1: "claude-code", 2: "codex" }[group.number] ?? null })) });

  it("heads name the session's tool, its title is still found, and a branch says how many steps changed something", () => {
    const { options } = resolveView(withTools("p3")) as unknown as { options: InputOption[] };
    const groups = inputRowGroups(options);
    expect(groups.map((group) => group.head)).toEqual([INPUT_PICKER_COPY.outside, "Session 1 · Claude Code", "Session 2 · Codex"]);
    expect(groups[2].rows[0]).toMatchObject({ name: "fix-totals", line: "Branch · 1 step of changes" });
    expect(inputRowGroups(options, "the schema").map((group) => group.head)).toEqual(["Session 1 · Claude Code"]);
  });

  it("offers each session's branch, its own among them, and a step's result only where it made nothing", () => {
    const from = contextOf(tree, "p3");
    const keys = (after: string | null) => bringTogetherOptions(from, after).map((option) => option.key);
    // The newest version before it; every prompt here made a file, so no result is offered.
    expect(keys(null)).toEqual(["file:c3", `branch:${S2}`]);
    // After Step 2 all there is came from Session 2: its branch, and the one file at its version there.
    expect(keys("p2")).toEqual([]);
  });

  it("lists the sessions in the order work comes together, and the step's own Inputs still in build order", () => {
    const from = withTools("p3");
    const heads = (options: readonly InputOption[], query = "") => inputRowGroups(options, query).map((group) => group.head);
    const late = bringTogetherOptions(from, null, { session: S2 });
    // None ran beside another: the newest session first, a branch still before its session's pieces, and a search covers them all.
    expect(heads(late)).toEqual(["Session 3", "Session 2 · Codex"]);
    expect(inputRowGroups(late)[1].rows[0].name).toBe("fix-totals");
    expect(heads(late, "session 2")).toEqual(["Session 2 · Codex"]);
    const beside = { ...from, groups: from.groups.map((group) => ({ ...group, extras: { ...group.extras, parallelWith: from.groups.filter((other) => other !== group).map(groupKey) } })) };
    expect(heads(bringTogetherOptions(beside, null, { session: S2 }))).toEqual(["Session 2 · Codex", "Session 3"]);
    expect(heads((resolveView(from) as unknown as { options: InputOption[] }).options)).toEqual([INPUT_PICKER_COPY.outside, "Session 1 · Claude Code", "Session 2 · Codex"]);
  });

  it("offers nothing while only one session has something", () => {
    const one = contextOf(tree.filter((entry) => ["p1", "c1"].includes(entry.id)), "p1");
    expect(bringTogetherOptions({ ...one, groups: one.groups.filter((group) => group.number === 1) }, null)).toEqual([]);
  });
});

describe("the picker", () => {
  const open = (phone = false) => {
    const onPick = vi.fn();
    const onChoose = vi.fn();
    render(<InputPicker label="Add an input" options={optionsOf("p3")} phone={phone} onPick={onPick} file={{ label: "File from computer", onChoose }} />);
    fireEvent.click(screen.getByRole("button", { name: "Add an input" }));
    return { onPick, onChoose, field: screen.getByRole("combobox", { name: "Find a piece or branch" }) };
  };

  it("takes a found piece by keyboard: Enter asks which version, Enter again takes the newest before this step", () => {
    const { onPick, field } = open();
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "schema.ts" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "Which version of src/schema.ts?" })).toBeTruthy();
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onPick.mock.calls[0][1].use).toEqual({ kind: "file", node_id: "c2" });
    expect(screen.queryByTestId("input-picker")).toBeNull();
  });

  it("takes an earlier version when that is picked, and All pieces goes back", () => {
    const { onPick } = open();
    fireEvent.click(screen.getByRole("option", { name: /src\/schema\.ts/ }));
    fireEvent.click(screen.getByRole("option", { name: INPUT_PICKER_COPY.back }));
    fireEvent.click(screen.getByRole("option", { name: /src\/schema\.ts/ }));
    fireEvent.click(screen.getByRole("option", { name: /^1\.1/ }));
    expect(onPick.mock.calls[0][1].use).toEqual({ kind: "file", node_id: "c1" });
  });

  it("offers a file from the computer first, and says when nothing matches", () => {
    const { onChoose, field } = open();
    fireEvent.change(field, { target: { value: "zzz" } });
    expect(screen.getByRole("status").textContent).toBe(INPUT_PICKER_COPY.none);
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onChoose).toHaveBeenCalledTimes(1);
  });

  it("is the same list on a phone, and a version is asked there too", () => {
    const { onPick } = open(true);
    const list = screen.getByRole("listbox", { name: "Add an input" });
    expect(within(list).getByRole("group", { name: "Session 2" })).toBeTruthy();
    fireEvent.click(within(list).getByRole("option", { name: /src\/schema\.ts/ }));
    fireEvent.click(screen.getByRole("option", { name: /^2\.1/ }));
    expect(onPick.mock.calls[0][1].use).toEqual({ kind: "file", node_id: "c2" });
  });
});
