// TR-04: inputs, Used in, Before you send it and the Map's lines name a piece by its id, so a step added before Step 5 renumbers every
// one of them and none points at the wrong piece.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { placeOf } from "@/components/social/pieces";
import { changedSince, readSnapshot } from "@/lib/social";
import { BeforeYouSendPanel } from "@/pages/site/build/BeforeYouSend";
import { StepsList } from "@/pages/site/build/BuildSteps";
import type { BuildStepsView } from "@/pages/site/build/buildModel";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { linesOf, pieceJoins } from "@/pages/site/build/pieceLines";
import { inputGroups, inputOptions } from "@/pages/site/compose/detailsModel";
import { InputPicker } from "@/pages/site/compose/InputPicker";
import { stepsViewOf } from "@/pages/dev/ConnectedGrouped";
import { bringRowsOf } from "./bringRows";
import { buildSteps, inputRefusal, madeFilesOf, sessionGroups, usesOf, withSentWith, type Step } from "./graph";
import { sessionsMetaOf, storedWorkstreamsOf, type Making } from "./making";
import { nestNodes } from "./nodes";
import { laterVersionOf, outputUseOf, stepEdgesOf } from "./stepEdges";
import type { BuildNode, NodeTree } from "./types";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const making = build.making as unknown as Making;
const before = nodes as unknown as BuildNode[];
const allOf = (rows: readonly BuildNode[]) => buildSteps(nestNodes(rows.map((row) => ({ ...row })))).flatMap(withSentWith);
const start = allOf(before);
const idOf = (number: string) => start.find((step) => step.number === number)!.id;

/** The build after a step is added in the composer just before Step 5: every later position moves on by one. */
function withStepBeforeFive(): BuildNode[] {
  const five = before.find((row) => row.id === idOf("5"))!;
  const at = five.position as number;
  const added = { ...five, id: "added-step", title: "Agree the names first", position: at, payload: { text: "Agree the names first.", session: (five.payload as { session?: string }).session } } as unknown as BuildNode;
  return [...before.map((row) => (row.parent_id === null && (row.position as number) >= at ? { ...row, position: (row.position as number) + 1 } : row)), added];
}

const facts = (rows: readonly BuildNode[]) => {
  const tree = nestNodes(rows.map((row) => ({ ...row })));
  const steps = buildSteps(tree);
  const ctx = { steps, names: {} };
  const edges = steps.map((step) => ({ id: step.id, inputs: stepEdgesOf(step, ctx).inputs.map((row) => ({ id: row.id, piece: row.piece, number: row.number })) }));
  return { tree, steps, ctx, edges, bring: bringRowsOf(stepsViewOf(tree, making).steps) };
};
const bump = (number: string) => number.replace(/^\d+/, (n) => String(Number(n) >= 5 ? Number(n) + 1 : Number(n)));

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false }));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("inputs (Part 1)", () => {
  const { steps, ctx } = facts(before);
  const four = steps.find((step) => step.number === "4")!;

  it("Step 4 takes in config-by-command.md 2.1 and config-issues.md 3.1", () => {
    expect(stepEdgesOf(four, ctx).inputs.map((row) => [row.piece, row.number])).toEqual([["config-by-command.md", "2.1"], ["config-issues.md", "3.1"]]);
  });

  it("draws them under the title as one line, and choosing one goes to the piece", () => {
    const view = stepsViewOf(nestNodes(before.map((row) => ({ ...row }))), making);
    render(<MemoryRouter><StepsList view={{ ...view, focus: { id: four.id, n: 1 } } as BuildStepsView} phone={false} announce={() => undefined} /></MemoryRouter>);
    const line = document.querySelector<HTMLElement>(`[data-testid="step-inputs"][data-edge-step="${four.id}"]`)!;
    expect(line.textContent).toBe("2 inputsconfig-by-command.md2.1config-issues.md3.1");
    expect(within(line).getByRole("button", { name: "config-issues.md, 3.1" })).toBeTruthy();
    expect(document.querySelector("[data-edge-tabs]")).toBeNull();
  });

  it("says a later version of the file a step used", () => {
    const node = (id: string, position: number, type: string, payload: Record<string, unknown>) => ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as unknown as NodeTree;
    const list = buildSteps([
      node("p1", 1, "prompt", { text: "Write it" }),
      node("v1", 2, "code", { source: "a", filename: "schema.ts", made_by: "p1" }),
      node("p2", 3, "prompt", { text: "Use it", uses: [{ kind: "output", node_id: "v1" }] }),
      node("p3", 4, "prompt", { text: "Change it" }),
      node("v2", 5, "code", { source: "b", filename: "schema.ts", made_by: "p3", based_on: "v1" }),
    ]);
    expect(laterVersionOf("v1", list)).toEqual({ id: "v2", number: "3.1" });
    expect(laterVersionOf("v2", list)).toBeNull();
    const row = stepEdgesOf(list[1], { steps: list, names: {} }).inputs[0];
    expect([row.id, row.number, row.later?.number]).toEqual(["v1", "1.1", "3.1"]);
  });
});

describe("Used in (Part 2)", () => {
  it("names the steps by number, from the inputs", () => {
    const { steps, ctx } = facts(before);
    const four = steps.find((step) => step.number === "4")!;
    const made = (four.made ?? []).map((piece) => ({ id: piece.id, name: piece.title ?? "" }));
    const users = steps.filter((step) => step.uses.some((use) => use.node_id === idOf("4.2"))).map((step) => step.number);
    expect(users.length).toBeGreaterThan(1);
    const line = outputUseOf(four, ctx, made, idOf("4.2"))!.line;
    expect(line).toMatch(/^Used in \d/);
    expect(line).not.toContain("Step");
    expect(outputUseOf(four, ctx, made, idOf("4.2"))!.usedIn).toEqual(users);
  });
});

describe("Before you send it (Part 3)", () => {
  it("has a row per piece: the verb by its kind, its name, the step and its number, linked to the piece", () => {
    const { bring } = facts(before);
    expect(bring.slice(0, 5).map((row) => [row.verb, row.name, row.before, row.number])).toEqual([
      ["paste", "config-audit.md", "2", "1.1"],
      ["paste", "config-by-command.md", "4", "2.1"],
      ["paste", "config-issues.md", "4", "3.1"],
      ["attach", "src/config/schema.ts", "5", "4.2"],
      ["attach", "src/config/migrate.ts", "6", "5.2"],
    ]);
    render(<MemoryRouter><BeforeYouSendPanel steps={stepsViewOf(nestNodes(before.map((row) => ({ ...row }))), making).steps} /></MemoryRouter>);
    const rows = screen.getAllByTestId("bring-row");
    expect(rows).toHaveLength(6);
    expect(rows[3].getAttribute("href")).toBe(`/#node-${idOf("4.2")}`);
    expect(rows[3].getAttribute("aria-label")).toBe("Attach src/config/schema.ts, 4.2. Before Step 5");
    fireEvent.click(screen.getByRole("button", { name: `Show ${bring.length - 6} more` }));
    expect(screen.getAllByTestId("bring-row")).toHaveLength(bring.length);
  });
});

describe("picking an input (Part 1b)", () => {
  const { tree, steps } = facts(before);
  const meta = sessionsMetaOf(making);
  const groups = sessionGroups(steps, [], {}, meta, (making as { session_order?: string[] }).session_order, storedWorkstreamsOf(making));
  const last = steps[steps.length - 1];
  const branches = new Map(groups.slice(0, 2).map((group, i) => [group.key as string, `config-${i + 1}`]));
  const options = inputOptions(last, steps, groups, [], [], madeFilesOf(tree), branches);

  it("reaches every session, newest last, with each branch, and takes only what may be taken", () => {
    const heads = inputGroups(options).map((group) => group.head);
    expect(heads).toEqual([...heads].sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, ""))));
    expect(heads.length).toBeGreaterThanOrEqual(8);
    expect(inputGroups(options)[0].items.at(-1)).toMatchObject({ name: "config-1", line: "Branch" });
    for (const option of options.filter((one) => one.use.kind === "output")) expect(inputRefusal(last.id, last.uses, option.use, steps)).toBeNull();
  });

  it("searches names, numbers and branches", () => {
    expect(inputGroups(options, "schema.ts").flatMap((group) => group.items.map((item) => item.number))).toContain("4.2");
    expect(inputGroups(options, "config-2").flatMap((group) => group.items.map((item) => item.name))).toEqual(["config-2"]);
    expect(inputGroups(options, "nothing at all")).toEqual([]);
  });

  it("offers each version of a file, the newest before this step first", () => {
    const base = { use: { kind: "output" as const, node_id: "x" }, label: "", sub: "", name: "schema.ts", kindName: "Code", session: 1, file: "f" };
    const [group] = inputGroups([{ ...base, key: "1", number: "4.2", versionNo: 1 }, { ...base, key: "2", number: "5.2", versionNo: 2 }]);
    expect(group.items.map((item) => [item.value, item.line])).toEqual([["2", "Code · Version 2 · newest before this step"], ["1", "Code · Version 1"]]);
  });

  it("picks from the keyboard, and says when nothing matches", async () => {
    const onPick = vi.fn();
    render(<InputPicker label="Add an input" options={options} onPick={onPick} phone={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Add an input" }));
    const field = await screen.findByRole("combobox", { name: "Find a piece or branch" });
    fireEvent.change(field, { target: { value: "zzz" } });
    expect(screen.getByRole("status").textContent).toBe("No piece or branch has that name.");
    fireEvent.change(field, { target: { value: "config-2" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onPick).toHaveBeenCalledWith(`branch:${groups[1].key}`);
  });

  it("keeps a branch as an input when the step is read back", () => {
    expect(usesOf({ payload: { uses: [{ kind: "branch", node_id: "s1" }] } } as never)).toEqual([{ kind: "branch", node_id: "s1" }]);
    // Drawn by its name, and opening at that session's first step.
    const key = groups[1].key as string;
    const joined = { ...last, uses: [{ kind: "branch" as const, node_id: key }] };
    const row = stepEdgesOf(joined, { steps, names: { [key]: "config-2" } }).inputs[0];
    expect([row.piece, row.number, row.open]).toEqual(["config-2", null, steps.find((step) => step.session === key)!.id]);
  });
});

describe("a step added before Step 5 (Part 5)", () => {
  const was = facts(before);
  const now = facts(withStepBeforeFive());

  it("renumbers every input and points each at the same piece", () => {
    for (const { id, inputs } of was.edges) {
      expect(now.edges.find((edge) => edge.id === id)!.inputs).toEqual(inputs.map((row) => ({ ...row, number: bump(row.number as string) })));
    }
  });

  it("renumbers Used in and Before you send it", () => {
    expect(now.bring).toEqual(was.bring.map((row) => ({ ...row, before: bump(row.before), number: row.number && bump(row.number) })));
    const used = (from: typeof was, id: string) => {
      const step = from.steps.find((one) => one.made?.some((piece) => piece.id === id)) as Step;
      return outputUseOf(step, from.ctx, (step.made ?? []).map((piece) => ({ id: piece.id, name: "" })), id)!.usedIn;
    };
    for (const number of ["4.2", "5.2"]) expect(used(now, idOf(number))).toEqual(used(was, idOf(number)).map(bump));
  });

  it("joins the same pieces to the same steps on the Map", () => {
    const joins = (from: typeof was) => pieceJoins(new Map(from.edges.map((edge) => [edge.id, edge.inputs])), new Map(from.steps.flatMap((step) => (step.made ?? []).map((piece) => [piece.id, step.id] as const))));
    expect(joins(was).length).toBeGreaterThan(10);
    expect(joins(now)).toEqual(joins(was));
    const lines = joins(was).map((join) => ({ ...join, x1: 0, y1: 0, x2: 1, y2: 1 }));
    expect(linesOf(lines, null)).toEqual([]);
    expect(linesOf(lines, idOf("4")).every((line) => line.maker === idOf("4") || line.user === idOf("4"))).toBe(true);
  });

  it("moves a comment on 5.4 to 6.4, unchanged", () => {
    const directory = (from: typeof was) => {
      const view = stepsViewOf(from.tree, making);
      return buildPieceDirectory({ steps: view.steps, groups: view.groups, making, build: { id: build.id, slug: build.slug, title: build.title } } as never);
    };
    const key = { kind: "step", id: idOf("5.4") } as const;
    const [then, after] = [directory(was).get(key)!, directory(now).get(key)!];
    expect(placeOf(then)).toBe("5.4 · Command · Step 5");
    expect(placeOf(after)).toBe("6.4 · Command · Step 6");
    expect(changedSince(readSnapshot(JSON.parse(JSON.stringify(then.snapshot))), after.snapshot)).toBe("same");
    // A step, and the session that holds it, say no change when only their numbers moved.
    const step = { kind: "step", id: idOf("6") } as const;
    expect(changedSince(readSnapshot(JSON.parse(JSON.stringify(directory(was).get(step)!.snapshot))), directory(now).get(step)!.snapshot)).toBe("same");
    const session = was.tree.find((node) => node.id === idOf("17"))!.payload as { session: string };
    const at = { kind: "session", key: session.session } as const;
    expect(changedSince(readSnapshot(JSON.parse(JSON.stringify(directory(was).get(at)!.snapshot))), directory(now).get(at)!.snapshot)).toBe("same");
  });
});
