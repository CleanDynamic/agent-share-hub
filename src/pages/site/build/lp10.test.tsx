// LP-10: Copy for a group on the build page: its window, each way into it, and what the clipboard is given.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const clipboard = vi.hoisted(() => vi.fn(async (_text: string) => true));
vi.mock("@/lib/connect/copyText", async (own) => ({ ...(await own<object>()), copyText: clipboard }));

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
const FAN_OUT = idOf("Find every open issue about config and say what each needs");
const WIRE = idOf("Replace reads in build and serve");
const TURNS = ["Make every schema error name the file and the line", "Count the lines in YAML from one", "Name the file when a key is missing, and give the review two minutes", "Stop here: the messages read well"];
const [TURN_1] = TURNS.map(idOf);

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
const show = (focus: string, phone = false) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy, credit: { build: "Typed config for an open-source CLI", by: "maya" }, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={phone} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const card = (id: string) => document.getElementById(`step-${id}`);
const said = (id: string) => screen.getByTestId(id).textContent ?? "";
const copyWindow = () => screen.findByTestId("group-copy");

describe("LP-10: Copy the loop", () => {
  it.each([1440, 1180, 900, 390])("says what you get, what you need and what stays behind, at %i (09)", async (at) => {
    width = at;
    show(TURN_1, at < 768);
    fireEvent.click(await screen.findByRole("button", { name: "Copy the loop: Reviews repeat" }));
    const dialog = await copyWindow();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Reviews repeat"));
    expect(said("group-copy-credit")).toBe("From Typed config for an open-source CLI by @maya");
    expect(said("group-copy-files")).toBe("What you get· 3settings.jsonThe Stop hook.claude/review.mdThe review agent.claude/agents/README.mdHow the loop starts and stops");
    expect(said("group-copy-needs")).toBe("What you need· 2Claude CodeWith hooks and agentsReplace{base_branch} and {max_reviews} in review.md");
    expect(said("group-copy-left")).toContain("The 4 recorded turns, their outputs and the builder's home folder.");
    expect(screen.queryByTestId("group-copy-readable")).toBeNull();
    expect(screen.getByTestId("group-copy-download").textContent).toBe("Download 3 files");
  });

  it("puts the files on the clipboard with the credit, and says so", async () => {
    clipboard.mockClear();
    show(TURN_1);
    fireEvent.click(await screen.findByRole("button", { name: "Copy the loop: Reviews repeat" }));
    await copyWindow();
    fireEvent.click(screen.getByTestId("group-copy-clipboard"));
    await waitFor(() => expect(said("group-copy-status")).toBe("Copied."));
    const text = clipboard.mock.calls[0][0];
    for (const held of [".claude/settings.json", ".claude/agents/review.md", "From Typed config for an open-source CLI by @maya"]) expect(text).toContain(held);
    for (const turn of TURNS) expect(text).not.toContain(turn);
  });

  it("opens from the group's own window", async () => {
    show(TURN_1);
    fireEvent.click(await screen.findByRole("button", { name: /^Open loop: / }));
    fireEvent.click(await screen.findByTestId("group-window-copy"));
    await copyWindow();
    expect(screen.queryByTestId("group-window")).toBeNull();
  });

  it("a turn copies itself, and its window offers the loop instead", async () => {
    // Narrower than the width that puts Details beside the List, where a press opens the step.
    width = 900;
    show(TURN_1);
    const turn = await waitFor(() => card(TURN_1) as HTMLElement);
    fireEvent.click(within(turn).getByRole("heading", { level: 3 }));
    fireEvent.click(await screen.findByRole("button", { name: "Copy the loop instead" }));
    expect((await copyWindow()).textContent).toContain("Reviews repeat");
  });
});

describe("LP-10: the other groups", () => {
  it.each([["the setups", FAN_OUT, "Copy the setups: 20 agents from 2 setups", ["issue-reader.md", "repro-writer.md"]], ["the sessions", WIRE, "Copy the group: 3 sessions ran beside each other", ["README.md"]]])("%s", async (_, id, name, files) => {
    show(id);
    fireEvent.click(await screen.findByRole("button", { name }));
    await copyWindow();
    for (const file of files) expect(said("group-copy-files")).toContain(file);
    // Nothing here is a harness's own file, so it is read and not run.
    expect(said("group-copy-readable")).toBe("Readable, not runnable as is");
  });
});
