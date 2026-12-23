// TR-09: what is missing, where it came from, and a piece whose step was not recorded, as a reader sees them.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { cliMissing, MISSING_IDS } from "../../../../e2e/fixtures/map-visualiser/missing";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

const rows = cliMissing.nodes as unknown as BuildNode[];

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

const show = (focus: string) => {
  const reader = readerViewOf({ making: cliMissing.build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, focus: { id: focus, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};
const opened = async (id: string) => {
  width = 900;
  show(id);
  return screen.findByRole("dialog");
};

describe("what is missing (Part 1)", () => {
  it("a command cut at 200 lines says so, and Show all shows the 200 and promises no more", async () => {
    const dialog = await opened(MISSING_IDS.command);
    const missing = within(dialog).getByTestId("command-missing");
    expect(within(missing).getByTestId("missing-folded").textContent).toBe("184 lines200 of 640 lines were kept.");
    expect(within(missing).getByTestId("missing-cut").textContent).toBe("440 lines");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Show all/ }));
    expect(dialog.textContent).toContain("case-200.yaml loads");
    expect(dialog.textContent).toContain("case-100.yaml loads");
    expect(within(missing).getByTestId("missing-folded").textContent).toBe("None200 of 640 lines were kept.");
    expect(within(missing).getByTestId("missing-cut").textContent).toBe("440 lines");
  });

  it("code with two keys taken out says how many and what kind, never the keys", async () => {
    const dialog = await opened(MISSING_IDS.schema);
    const missing = within(dialog).getByTestId("piece-missing");
    expect(missing.textContent).toContain("Secrets removed · 2");
    expect(within(missing).getByTestId("missing-secrets").textContent).toBe("OpenAI key · 2");
    expect(within(missing).getByTestId("missing-cut").textContent).toBe("None");
  });

  it("a part pasted by hand with no count says how much is not known", async () => {
    const dialog = await opened(MISSING_IDS.plan);
    expect(within(dialog).getByTestId("missing-cut").textContent).toBe("How much not known");
  });
});

describe("where it came from (Part 2)", () => {
  it("keeps its source, says it was edited, and holds what it said in More details", async () => {
    const dialog = await opened(MISSING_IDS.schema);
    expect(within(dialog).getByTestId("piece-source").textContent).toBe("Imported sessionFrom the session log, 4 NovEdited by the builder");
    expect(within(dialog).queryByTestId("original-code")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "More details" }));
    expect(within(dialog).getByTestId("original-code").textContent).toContain('default("dist")');
  });
});

describe("a producing step that was not recorded (Part 3)", () => {
  it("stands at the end of its session under its own heading, with no number and nothing a reader can move", async () => {
    show(MISSING_IDS.schema);
    const section = await screen.findByTestId("maker-unknown");
    expect(within(section).getByRole("heading").textContent).toBe("Producing step not recorded");
    expect(within(section).getAllByTestId("output-tile")).toHaveLength(1);
    expect(section.textContent).toContain("scripts/check-config.sh");
    expect(section.textContent).not.toMatch(/\d\.\d/);
    expect(within(section).queryByRole("button", { name: /Move into/ })).toBeNull();
  });

  it("its window says the same in place of a step", async () => {
    const dialog = await opened(MISSING_IDS.unplaced);
    expect(dialog.textContent).toContain("Producing step not recorded");
    expect(within(dialog).getByTestId("piece-source").textContent).toContain("From the session log, 4 Nov");
  });
});
