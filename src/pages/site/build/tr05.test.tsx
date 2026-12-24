// TR-05: a command inside its step, commands in a row under one fold, and the window. On the CLI build under the tile rule, whose Step 5
// ran three commands: 5.3 to 5.5.

import { addEntries } from "@/pages/site/compose/SandboxView";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { COMMAND_COPY } from "@/lib/build/commandFacts";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";
import { readerViewOf } from "./readerView";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";

const { build, nodes } = MAP_VISUALISER_BUILDS["cli-plain"];
const rows = nodes as unknown as BuildNode[];
const commands = rows.filter((row) => row.type === "command");
const step5 = (commands[0].payload as { made_by: string }).made_by;

/** The build's page with `rows`: what a reader's List draws. */
function viewOf(of: BuildNode[], focus: string | null = null): BuildStepsView {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(of), new Map())!;
  return { ...reader, tree: nestNodes(of), groups: reader.map.groups ?? [], onCopy: async () => true, focus: focus ? { id: focus, n: 1 } : null } as unknown as BuildStepsView;
}
/** One more command in Step 5, after the three it has. */
const oneMore = (n: number, payload: Record<string, unknown> = {}): BuildNode =>
  ({ ...commands[0], id: `30000003-0000-4000-8000-0000000009${String(n).padStart(2, "0")}`, position: rows.length + n, payload: { ...(commands[0].payload as object), command: `echo ${n}`, order: 5 + n, ...payload } }) as BuildNode;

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

const show = (of: BuildNode[], focus: string | null = null) =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={viewOf(of, focus)} phone={width < 768} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
const tile = (id: string) => document.querySelector<HTMLElement>(`[data-testid="output-tile"][data-skel-id="${id}"]`);

/** Session 3 is opened by an address inside it. */
const shownStep5 = async (of: BuildNode[] = rows) => {
  show(of, step5);
  return screen.findByTestId("commands-run");
};

describe("commands in a row (Decision 10)", () => {
  it("three draw in the order the session recorded, under one open fold", async () => {
    const run = await shownStep5();
    const toggle = within(run).getByTestId("commands-toggle");
    expect(toggle.textContent).toBe("3 commands");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const tiles = within(run).getAllByTestId("output-tile");
    expect(tiles.map((one) => one.getAttribute("data-skel-id"))).toEqual(commands.map((one) => one.id));
    expect(tiles.map((one) => one.getAttribute("aria-label"))).toEqual(["5.3 · Command · Step 5: npx tsc --noEmit", "5.4 · Command · Step 5: npx vitest run test/migrate.test.ts", "5.5 · Command · Step 5: npx vitest run test/migrate.test.ts"]);
  });

  it("folds and unfolds, and no piece changes its number", async () => {
    const run = await shownStep5();
    fireEvent.click(within(run).getByTestId("commands-toggle"));
    expect(within(run).queryAllByTestId("output-tile")).toHaveLength(0);
    expect(within(run).getByTestId("commands-toggle").textContent).toBe("3 commands");
    fireEvent.click(within(run).getByTestId("commands-toggle"));
    expect(within(run).getAllByTestId("output-tile")[2].getAttribute("aria-label")).toMatch(/^5\.5 · /);
  });

  it("is closed for more than three, and the address of one inside opens it", async () => {
    const more = [...rows, oneMore(1), oneMore(2)];
    const run = await shownStep5(more);
    expect(within(run).getByTestId("commands-toggle").textContent).toBe("5 commands");
    expect(within(run).getByTestId("commands-toggle").getAttribute("aria-expanded")).toBe("false");
    cleanup();
    show(more, commands[1].id);
    await waitFor(() => expect(tile(commands[1].id)?.getAttribute("data-selected")).toBe("true"));
    expect(screen.getByTestId("commands-toggle").getAttribute("aria-expanded")).toBe("true");
  });

  it("one command on its own has no fold", async () => {
    show(rows.filter((row) => row !== commands[1] && row !== commands[2]), step5);
    await waitFor(() => expect(tile(commands[0].id)).not.toBeNull());
    expect(screen.queryByTestId("commands-run")).toBeNull();
  });
});

describe("a command's tile", () => {
  it("says its harness, its command and its facts, and shows two lines only where the footer does not say it all", async () => {
    await shownStep5();
    const [tsc, failed, passed] = commands.map((one) => tile(one.id)!);
    for (const one of [tsc, failed, passed]) expect(within(one).getByTestId("output-eyebrow").textContent).toBe("Command · Claude Code");
    expect(within(failed).getByTestId("command-output-sample").textContent).toBe("× keeps comments in a v1 YAML file\n   Tests  1 failed | 5 passed (6)");
    expect(failed.textContent).toContain("Exit code 1 · 1.8 s · 31 lines");
    expect(within(tsc).queryByTestId("command-output-sample")).toBeNull();
    expect(tsc.textContent).toContain("Exit code 0 · 3.2 s");
    expect(within(passed).queryByTestId("command-output-sample")).toBeNull();
    expect(passed.textContent).toContain("Exit code 0 · 1.7 s · 29 lines");
    expect(document.body.textContent).not.toMatch(/\b(succeeded|proves|verified)\b/i);
  });
});

describe("the window", () => {
  const opened = async (of: BuildNode[], id: string) => {
    width = 900;
    show(of, id);
    return screen.findByRole("dialog");
  };

  it("says what it ran against, its place, its output with the exact fold, what is missing, and its facts", async () => {
    const dialog = await opened(rows, commands[1].id);
    expect(within(dialog).getByTestId("part-eyebrow").textContent).toBe("5.4 · Command · Step 5");
    expect(within(dialog).getByTestId("command-input").textContent).toBe("5.2src/config/migrate.tsCode · the version written in Step 5");
    expect(within(dialog).getByTestId("part-text").textContent).toBe("npx vitest run test/migrate.test.ts");
    expect(within(dialog).getByTestId("command-place").textContent).toBe("Run in the project root. Second of 3 commands in Step 5, in the order the session recorded.");
    const output = within(dialog).getByTestId("command-output");
    expect(within(dialog).getByTestId("command-folded").textContent).toBe("15 lines folded here · Show all reveals them");
    expect(output.textContent).toContain("AssertionError");
    expect(output.textContent).not.toContain("56|");
    expect(within(dialog).getByTestId("missing-folded").textContent).toBe("15 linesAll 31 lines were kept.");
    expect(within(dialog).getByTestId("missing-cut").textContent).toBe("None");
    expect(within(dialog).getByTestId("missing-secrets").textContent).toBe("None found");
    fireEvent.click(within(dialog).getByText(COMMAND_COPY.showAll));
    expect(within(dialog).queryByTestId("command-folded")).toBeNull();
    expect(output.textContent).toContain("56|");
    expect(within(dialog).getByTestId("missing-folded").textContent).toBe("NoneAll 31 lines were kept.");
    expect(within(dialog).getByTestId("command-requested-by").textContent).toBe("Claude Code · Step 5");
    expect(within(dialog).getByTestId("command-listed-in").textContent).toBe("Step 6 · Check");
    expect(within(dialog).getByTestId("command-source").textContent).toBe("Imported sessionFrom the session log, 4 Nov");
  });

  it("copies the output and the command", async () => {
    const written: string[] = [];
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: async (words: string) => void written.push(words) } });
    const dialog = await opened(rows, commands[1].id);
    fireEvent.click(within(dialog).getByTestId("command-copy"));
    fireEvent.click(within(dialog).getByTestId("command-copy-output"));
    await waitFor(() => expect(written).toHaveLength(2));
    expect(written[0]).toBe("npx vitest run test/migrate.test.ts");
    expect(written[1].split("\n")).toHaveLength(31);
  });

  it("goes to the step that asked for it and to the check it is listed in", async () => {
    const dialog = await opened(rows, commands[1].id);
    fireEvent.click(within(dialog).getByTestId("command-listed-open"));
    await waitFor(() => expect(screen.getByRole("dialog").textContent).toContain("Every v1 fixture loads"));
  });

  it("with no order recorded says so, and what the source cut and what was removed are counted", async () => {
    const { order: _order, ...payload } = commands[2].payload as Record<string, unknown>;
    const odd = rows.map((row) => (row === commands[2] ? ({ ...row, payload: { ...payload, completeness: { cut_by_source: { lines: 120 }, secrets_removed: [{ kind: "openai_key", count: 2 }] } } } as BuildNode) : row));
    const dialog = await opened(odd, commands[2].id);
    expect(within(dialog).getByTestId("command-place").textContent).toBe("Run in the project root. Order not recorded");
    expect(within(dialog).getByTestId("missing-cut").textContent).toBe("120 lines");
    expect(within(dialog).getByTestId("missing-secrets").textContent).toMatch(/· 2$/);
  });

  it("shows what a command printed as text, never as markup", async () => {
    const odd = rows.map((row) => (row === commands[1] ? ({ ...row, payload: { ...(row.payload as object), command: "cat page.html", output: { text: "<img src=x onerror=alert(1)>", lines: 1 } } } as BuildNode) : row));
    const dialog = await opened(odd, commands[1].id);
    expect(dialog.querySelector("img[src='x']")).toBeNull();
    expect(within(dialog).getByTestId("command-output").textContent).toBe("<img src=x onerror=alert(1)>");
  });
});

describe("a command run by hand (Part 4)", () => {
  const publish = rows.find((row) => row.title === "Tag and publish to npm")!;
  const byHand = (extra: Record<string, unknown> = {}, title: string | null = null) =>
    rows.map((row) => (row === publish ? ({ ...row, title, payload: { session: (row.payload as { session: string }).session, text: "Once the changelog is merged.", command: "npm publish", shell: "zsh", requested_by: "builder", end: { kind: "exit", code: 0 }, duration_ms: 1800, ...extra } } as BuildNode) : row));

  it("is a step of its own that reads as a command", async () => {
    show(byHand(), publish.id);
    const card = await waitFor(() => document.querySelector<HTMLElement>(`#step-${publish.id} [data-kind="manual"], [data-tile-id="${publish.id}"]`)!);
    expect(card.getAttribute("aria-label")).toBe("Step 17: npm publish");
    expect(within(card).getByTestId("manual-eyebrow").textContent).toBe("Command · zsh");
    expect(card.textContent).toContain("Ran by hand · Exit code 0 · 1.8 s");
    expect(card.textContent).toContain("Once the changelog is merged.");
    expect(within(card).queryByTestId("manual-command-line")).toBeNull();
  });

  it("keeps the builder's own title, with the command under it; its window says it was run by hand", async () => {
    width = 900;
    show(byHand({}, "Publish it"), publish.id);
    fireEvent.click(await screen.findByText("Open command"));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByTestId("part-eyebrow").textContent).toBe("Step 17 · Command");
    expect(within(dialog).getByTestId("command-requested-by").textContent).toBe("The builderRan by hand");
    expect(within(dialog).queryByTestId("command-place")).toBeNull();
    expect(within(dialog).queryByTestId("command-source")).toBeNull();
    expect(screen.getByTestId("manual-command-line").textContent).toBe("npm publish");
  });
});

describe("the composer (Part 5)", () => {
  it("offers a command only inside a step, and only once its type is live (TR-10)", () => {
    const inside = { onAddInside: () => undefined, insideOf: () => ({ id: "p", number: "5", refuses: {} }) };
    const keys = (props: Parameters<typeof addEntries>[0]) => addEntries(props).map((entry) => entry.key);
    expect(keys(inside)).not.toContain("command");
    expect(keys({ commandAvailable: true })).not.toContain("command");
    expect(keys({ ...inside, commandAvailable: true })).toContain("command");
  });
});
