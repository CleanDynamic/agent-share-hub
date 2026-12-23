// TR-03: a piece inside a step is a full piece. On the CLI build under the tile rule: its address selects it, its comment count sits on
// it, Find reads what a command printed, and a quote, a copy, a post and a notification all say where it is.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { PieceView } from "@/components/build/PieceView";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { placeOf } from "@/components/social/pieces";
import { findMatches } from "@/lib/build/findInBuild";
import { buildSteps, withSentWith } from "@/lib/build/graph";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { madeOutputs, madePieces, stepPhrase } from "@/lib/build/placement";
import type { BuildNode } from "@/lib/build/types";
import { stepNameOf } from "@/lib/notifications/stepNumbers";
import { changedSince, readSnapshot } from "@/lib/social";
import { findTargetsOf } from "@/pages/site/compose/findIndex";
import { readerViewOf } from "./readerView";

import { stepDomId, StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { buildPieceDirectory } from "./commentPieces";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const tree = nestNodes(rows);
const making = build.making as unknown as Making;
const steps = buildSteps(tree);
const all = [...steps.flatMap(withSentWith), ...madePieces(tree, steps).map((piece) => piece.step)];
const at = (number: string) => all.find((step) => step.number === number)!;
const reader = readerViewOf({ making: build.making as never }, tree, new Map())!;
const view = { ...reader, groups: reader.map.groups ?? [], onCopy: async () => true };
const directory = buildPieceDirectory({ steps: view.steps, groups: view.groups, making, build: { id: build.id, slug: build.slug, title: build.title }, outputs: view.map.outputs, made: view.made } as never);

let width = 1280;
beforeEach(() => {
  width = 1280;
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: (!min || width >= Number(min[1])) && (!max || width <= Number(max[1])), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false };
  });
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
const list = (id: string | null) => <StepsList view={{ ...view, focus: id ? { id, n: 1 } : null } as unknown as BuildStepsView} phone={width < 768} announce={() => undefined} />;
const tile = (id: string) => document.querySelector<HTMLElement>(`[data-testid="output-tile"][data-skel-id="${id}"]`);

describe("an address (Part 2)", () => {
  it("opens the session holding 5.4 and selects 5.4", async () => {
    wrap(list(at("5.4").id));
    await waitFor(() => expect(tile(at("5.4").id)?.getAttribute("data-selected")).toBe("true"));
  });

  it("at 900 opens 5.4's own window, with Back to Step 5", async () => {
    width = 900;
    wrap(list(at("5.4").id));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByTestId("back-to-step").textContent).toBe("Back to Step 5");
  });
});

describe("a text's sample (Part 1)", () => {
  it("is its own words, never half a sentence left after its name", () => {
    wrap(list(at("5").id));
    const plan = tile(at("5.1").id)!;
    expect(within(plan).getByTestId("text-sample").textContent).toBe("Run the migration once, when the file loads, not on every read.");
  });
});

describe("a comment count (Part 1)", () => {
  it("sits on 5.4 and is not said again by Step 5", () => {
    const id = at("5.4").id;
    wrap(<PieceCountsProvider counts={{ node: { [id]: { comments: 1, suggestions: 0 } }, session: {}, part: {} } as never}>{list(id)}</PieceCountsProvider>);
    expect(tile(id)?.textContent).toContain("1 comment");
    const card = document.getElementById(stepDomId(at("5").id));
    expect((card?.textContent?.match(/1 comment(?!s)/g) ?? []).length).toBe(1);
  });
});

describe("Find in the build (Part 2)", () => {
  it("finds a word only a command printed, and names the session to open", () => {
    const targets = findTargetsOf({ steps, dividers: new Map(), emptySessions: [], outputs: madeOutputs(tree, steps), parts: undefined } as never);
    const command = all.find((step) => step.kind === "command" && step.command?.output)!;
    const line = command.command!.output!.split("\n").map((part) => part.trim()).find((part) => part.length > 8 && !all.some((step) => `${step.title} ${step.text}`.includes(part)))!;
    const hits = findMatches(targets, line);
    expect(hits.map((hit) => hit.id)).toContain(command.id);
  });
});

describe("where a piece is said to be (Part 3)", () => {
  it("is 4.2 · Code · Step 4 in a comment and in Activity; a step keeps its own name", () => {
    const code = at("4.2");
    expect(placeOf(directory.get({ kind: "step", id: code.id }))).toBe("4.2 · Code · Step 4");
    expect(placeOf(directory.get({ kind: "step", id: at("4").id }))).toBe("Step 4");
    expect(stepPhrase(stepNameOf(rows, code.id, making) ?? "")).toBe("4.2 · Code · Step 4");
  });

  it("a comment's copy of a piece draws the same tile, with the number it had, and is unchanged", () => {
    for (const number of ["4.2", "5.4"]) {
      const piece = at(number);
      const key = { kind: "step", id: piece.id } as const;
      const copy = JSON.parse(JSON.stringify(directory.get(key)!.snapshot));
      expect(changedSince(readSnapshot(copy), directory.get(key)!.snapshot)).toBe("same");
      wrap(<PieceView piece={key} build={{ id: build.id, slug: build.slug, title: build.title }} saved={copy} prefer="saved" badge={number} />);
      expect(tile(piece.id)?.getAttribute("data-kind")).toBe(piece.kind);
      expect(screen.getByTestId("piece-view-place").textContent).toBe(`${number} · ${piece.kind === "code" ? "Code" : "Command"} · Step ${number[0]}`);
      cleanup();
    }
  });

  it("a session's copy keeps what its steps made inside them", () => {
    const session = view.groups.find((group) => group.stepNumbers.includes("4"))!;
    const key = { kind: "session", key: session.key ?? (session as never as { source: { key: string } }).source?.key } as { kind: "session"; key: string };
    const live = directory.get(key);
    expect(live).not.toBeNull();
    wrap(<PieceView piece={key} build={{ id: build.id, slug: build.slug, title: build.title }} saved={JSON.parse(JSON.stringify(live!.snapshot))} prefer="saved" />);
    expect(document.querySelectorAll('[data-testid="output-tile"]').length).toBe(7);
  });

  it("a Library copy saved when the code was a numbered card opens the same piece", () => {
    const code = at("4.2");
    const old = { type: "code", title: code.title, note: null, payload: { source: "export const schema = {};", language: "typescript", filename: "src/config/schema.ts" }, children: [] };
    wrap(<PieceView piece={{ kind: "step", id: code.id }} build={{ id: build.id, slug: build.slug, title: build.title }} saved={old} reader={reader} />);
    expect(tile(code.id)).not.toBeNull();
    expect(screen.getByTestId("piece-view-place").textContent).toBe("4.2 · Code · Step 4");
    expect(screen.getByRole("link", { name: /Open in/ }).getAttribute("href")).toContain(`#node-${code.id}`);
  });
});
