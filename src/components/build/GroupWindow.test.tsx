// LP-05: a group's window in the composer, where its sentences are edited in place, and the order the step viewer goes through a group in.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../e2e/fixtures/map-visualiser";
import { linkTo } from "@/lib/build/linkGroups";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { stepViewerItemsOf } from "@/lib/build/stepViewer";
import type { BuildNode } from "@/lib/build/types";
import { readerViewOf } from "@/pages/site/build/readerView";

import { BuildLinksProvider, type LinkEdits } from "./DefinedLinks";
import { PartWindow } from "./PartWindow";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const tree = nestNodes(nodes as unknown as BuildNode[]);
const making = build.making as unknown as Making;
const reader = readerViewOf({ making: making as never }, tree, new Map())!;
const steps = reader.steps.map((entry) => entry.step);
const whole = { steps, groups: reader.map.groups, outputs: reader.map.outputs, built: (reader.built ?? []).map((piece) => ({ step: piece.entry.step, madeBy: piece.madeBy, session: piece.session })) };
const links = (build.making as { links: { id: string; kind: string }[] }).links;
const idOf = (kind: string) => links.find((one) => one.kind === kind)?.id as string;

describe("LP-05: the composer's group window", () => {
  const edits = { save: vi.fn(), remove: vi.fn(), ask: vi.fn() } satisfies LinkEdits;
  beforeEach(() => vi.clearAllMocks());
  const open = (id: string, on: LinkEdits | null = edits, onGo = vi.fn()) => {
    render(<BuildLinksProvider making={making} build={whole} edits={on ?? undefined}><PartWindow steps={steps} groups={reader.map.groups ?? []} outputs={reader.map.outputs} open={linkTo(id)} onClose={vi.fn()} onGo={onGo} audience="maker" /></BuildLinksProvider>);
    return { dialog: screen.getByTestId("group-window"), onGo };
  };

  it("LP-06: Edit goes back into its questions, and Remove group takes the link alone", () => {
    for (const kind of ["parallel", "repeats", "each"]) {
      const { dialog } = open(idOf(kind));
      fireEvent.click(within(dialog).getByRole("button", { name: "Edit" }));
      expect(edits.ask, kind).toHaveBeenLastCalledWith({ kind: "edit", id: idOf(kind) });
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove group" }));
      expect(edits.remove, kind).toHaveBeenLastCalledWith(idOf(kind), "group");
      cleanup();
    }
    // The tasks a planner delegated were read from its session: there are no questions to go back into.
    const { dialog } = open(idOf("combines"));
    expect(within(dialog).queryByRole("button", { name: "Edit" })).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Remove group" })).toBeTruthy();
    expect(edits.save).not.toHaveBeenCalled();
  });

  it("a reader's group window has neither", () => {
    const { dialog } = open(idOf("repeats"), null);
    expect(within(dialog).queryByRole("button", { name: /^(Edit|Edit sentences|Remove group)$/ })).toBeNull();
  });

  it("Edit sentences opens the sentences where they stand; one taken away takes the link and no piece", async () => {
    const { dialog } = open(idOf("parallel"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Edit sentences" }));
    const sentences = within(dialog).getByTestId("build-sentences");
    expect(within(sentences).getAllByTestId("sentence")).toHaveLength(1);
    fireEvent.click(within(sentences).getByRole("button", { name: /^Remove/ }));
    await waitFor(() => expect(edits.remove).toHaveBeenCalledWith(idOf("parallel")));
    expect(edits.save).not.toHaveBeenCalled();
  });

  it("a loop's sentence stands only while it is edited: its lines say it already", () => {
    const { dialog } = open(idOf("repeats"));
    expect(within(dialog).queryByTestId("build-sentence")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Edit sentences" }));
    fireEvent.click(within(dialog).getByRole("button", { name: /^Edit: / }));
    const what = within(dialog).getByLabelText("What repeats?");
    expect((what as HTMLInputElement).value).toBe("reviews");
    fireEvent.change(what, { target: { value: "checks" } });
    fireEvent.blur(what);
    expect(edits.save).toHaveBeenCalledWith(expect.objectContaining({ id: idOf("repeats"), what: "checks" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Done editing" }));
    expect(within(dialog).queryByTestId("build-sentences")).toBeNull();
  });

  it("every row goes to its piece's own address", () => {
    const { dialog, onGo } = open(idOf("repeats"), undefined);
    const turns = within(dialog).getAllByRole("button", { name: /^Turn \d/ });
    turns.forEach((turn) => fireEvent.click(turn));
    const loop = links.find((one) => one.kind === "repeats") as unknown as { parts: { node: string }[] };
    expect(onGo.mock.calls.map(([to]) => to)).toEqual(loop.parts.map((part) => `node:${part.node}`));
  });
});

describe("LP-05 Part 4: the step viewer", () => {
  it("Back and Next go through a group's members in order, the folded turns among them", () => {
    const items = stepViewerItemsOf(tree, { title: build.title, making }, []).map((item) => item.id);
    const loop = links.find((one) => one.kind === "repeats") as unknown as { parts: { node: string }[] };
    const at = items.indexOf(loop.parts[0].node);
    expect(items.slice(at, at + loop.parts.length)).toEqual(loop.parts.map((part) => part.node));
    const beside = links.find((one) => one.kind === "parallel") as unknown as { parts: { key: string }[] };
    const firsts = beside.parts.map((part) => (reader.map.groups ?? []).find((group) => (group.key ?? "") === part.key)?.stepNumbers[0]).map(Number);
    expect(firsts).toEqual([...firsts].sort((a, b) => a - b));
  });
});
