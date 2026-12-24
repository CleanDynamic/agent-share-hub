// LP-11: the four groups on the Map by moments: what each draws and says, and the window its name opens.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const idOf = (title: string): string => rows.find((row) => row.title === title)?.id as string;
const WIRE = idOf("Replace reads in build and serve");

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

const onCopy = vi.fn(async () => true);
const show = (focus: string, making: unknown = build.making) => {
  const reader = readerViewOf({ making: making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy, credit: { build: "Typed config for an open-source CLI", by: "maya" }, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const onMap = async (making?: unknown) => {
  show(WIRE, making);
  fireEvent.click(await screen.findByRole("button", { name: "Map" }));
  return waitFor(() => {
    const map = document.querySelector<HTMLElement>("[data-moment-map]");
    if (!map) throw new Error("no map yet");
    return map;
  });
};
const group = (map: HTMLElement, kind: string) => map.querySelector<HTMLElement>(`[data-group-kind="${kind}"]`) as HTMLElement;

describe("LP-11: the groups on the Map", () => {
  it("draws all four, each saying what it stands for", async () => {
    const map = await onMap();
    expect(group(map, "beside").textContent).toBe("3 sessions ran beside each other · Recorded · Their changes were brought together in Merge the three branches");
    expect(group(map, "loop").textContent).toBe("Reviews repeat · Set up to continue when the review asks for changes");
    expect(group(map, "delegated").textContent).toBe("3 delegated tasks· RecordedRead src/commands and list each config keyRead src/config and list defaultsRead test/ and list keys the tests set");
    expect(group(map, "started").textContent).toBe("20 agents from 2 setups· Recorded");
  });

  it("the agents open by setup, then by task", async () => {
    const started = group(await onMap(), "started");
    const rows = () => [...started.querySelectorAll("[data-map-group-row]")].map((row) => row.textContent);
    expect(rows()).toEqual([]);
    fireEvent.click(within(started).getByRole("button", { name: /^Show the setups/ }));
    expect(rows()).toEqual(["Issue reader · v1 · 14 agents", "Repro writer · v1 · 6 agents"]);
    fireEvent.click(within(started).getByRole("button", { name: "By task" }));
    expect(rows()).toHaveLength(6);
    expect(rows()[0]).toMatch(/^Issue 212/);
    fireEvent.click(within(started).getByRole("button", { name: /^Hide the setups/ }));
    expect(rows()).toEqual([]);
  });

  it("says nothing outside the reference's words: none of its Out list, no id, no step number of the List's", async () => {
    const map = await onMap();
    fireEvent.click(within(group(map, "started")).getByRole("button", { name: /^Show the setups/ }));
    const said = [...map.querySelectorAll("[data-map-group]")].map((one) => one.textContent).join(" ");
    expect(said).not.toMatch(/\b(swarm|synthesiser|orchestrator|run|trace|span|worker|strong|cheap|saving)s?\b/i);
    expect(said).not.toMatch(/[0-9a-f]{8}-|Step \d/);
  });

  it.each([["loop", /^Open loop: Reviews repeat/, "Reviews repeat"], ["beside", /^Open group: 3 sessions/, "3 sessions ran beside each other"], ["started", /^Open group: 20 agents/, "20 agents from 2 setups"], ["delegated", /^Open group: 3 delegated/, "3 delegated tasks"]])("a %s opens the window the List opens", async (kind, name, title) => {
    fireEvent.click(within(group(await onMap(), kind)).getByRole("button", { name }));
    expect(within(await screen.findByTestId("group-window")).getByRole("heading", { name: title })).toBeTruthy();
  });

  it("draws nothing on a build without links", async () => {
    const map = await onMap(MAP_VISUALISER_BUILDS["cli-plain"].build.making);
    expect(map.querySelectorAll("[data-map-group], [data-map-group-line]")).toHaveLength(0);
  });
});
