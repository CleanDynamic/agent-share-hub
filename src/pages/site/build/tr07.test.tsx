// TR-07: a workflow's window and its row under What you need, on the newsletter build under the tile rule.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { NeedPanel, StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const { build, nodes } = MAP_VISUALISER_BUILDS.newsletter;
const rows = nodes as unknown as BuildNode[];
const flow = rows.find((row) => (row.payload as { workflow?: unknown }).workflow) as BuildNode;
const stored = (flow.payload as { workflow: { nodes: unknown[]; to_use: object[] } }).workflow;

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

const show = (of: BuildNode[], focus: string) => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(of), new Map())!;
  const view = { ...reader, tree: nestNodes(of), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
/** Narrow screens open an addressed piece in its own window. */
const opened = async (of: BuildNode[], id: string) => {
  width = 900;
  show(of, id);
  return screen.findByRole("dialog");
};
const withPayload = (of: BuildNode, payload: Record<string, unknown>): BuildNode[] => rows.map((row) => (row.id === of.id ? ({ ...row, payload: { ...(row.payload as object), ...payload } } as BuildNode) : row));

const rowsIn = (dialog: HTMLElement) => within(dialog).getAllByTestId("to-use-row").map((row) => row.textContent);

describe("a workflow's window (Part 3)", () => {
  it("lists its nodes first, where a branch goes, and what a reader does", async () => {
    const dialog = await opened(rows, flow.id);
    expect(within(dialog).getByTestId("workflow-nodes").children[2].textContent).toBe("3Approved?Filter · if false, stops");
    expect(within(dialog).queryByTestId("workflow-graph")).toBeNull();
    expect(rowsIn(dialog)).toEqual(["NotionRead access to the newsletter database", "Mailchimp", "Database IDIn node 2", "Audience IDIn node 4"]);
    expect(within(dialog).getByTestId("workflow-credentials").textContent).toBe("Names kept, secrets removed1 auth header removed");
    expect(within(dialog).getByTestId("workflow-download").textContent).toBe("Download JSON");
    expect(within(dialog).queryByText(/Open in n8n/)).toBeNull();
  });

  it("draws a graph of the file's own edges, and says when there are none", async () => {
    const dialog = await opened(rows, flow.id);
    fireEvent.click(within(dialog).getByRole("radio", { name: "Graph" }));
    expect(within(dialog).getAllByTestId("workflow-edge")).toHaveLength(4);
    cleanup();
    const bare = await opened(withPayload(flow, { workflow: { ...stored, edges: [] } }), flow.id);
    fireEvent.click(within(bare).getByRole("radio", { name: "Graph" }));
    expect(within(bare).getByTestId("workflow-section").textContent).toContain("The file does not say how its nodes connect.");
  });
});

describe("a row the builder added (Part 5)", () => {
  it("is said to be theirs, and the file's rows stay the file's", async () => {
    const dialog = await opened(withPayload(flow, { workflow: { ...stored, to_use: [...stored.to_use, { action: "supply", what: "A sender address", by: "builder" }] } }), flow.id);
    const said = rowsIn(dialog);
    expect(said[4]).toMatch(/^A sender address(You|The builder) said$/);
    expect(said[1]).toBe("MailchimpFrom the file");
  });

  it("a workflow for a platform nobody reads still says what it is and what to do", async () => {
    const dialog = await opened(withPayload(flow, { workflow: { platform: "Make", nodes: [], importable: false, to_use: [{ action: "connect", what: "Airtable", by: "builder" }] } }), flow.id);
    expect(dialog.textContent).toContain("Its nodes are not listed.");
    expect(within(dialog).getByTestId("workflow-format").textContent).toBe("Make workflow JSON");
  });
});

describe("What you need (Part 4)", () => {
  it("lists the workflow after the tools and before the files, going to its piece", () => {
    const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
    render(<MemoryRouter><NeedPanel view={{ ...reader, onCopy: async () => true } as unknown as BuildStepsView} onOpenOther={() => undefined} /></MemoryRouter>);
    const names = screen.getAllByTestId("need-kind").map((one) => one.getAttribute("aria-label"));
    expect(names.slice(-3)).toEqual(["1 tool", "1 workflow", "4 files"]);
    const kind = screen.getByRole("region", { name: "1 workflow" });
    expect(within(kind).getByRole("link").getAttribute("href")).toBe(`/#node-${flow.id}`);
    expect(within(kind).getByTestId("need-to-use").textContent).toBe("To use it Connect Notion and Mailchimp, then replace the database and audience IDs.");
  });
});
