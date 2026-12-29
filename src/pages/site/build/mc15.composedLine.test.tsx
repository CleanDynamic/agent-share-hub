// MC-15 Part 1: the build page's line for a build a connected tool composed, and the credit for copied work.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: false }) }));

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { composedLineOf, readComposedLine, reuseSourcesOf, type ComposedLine, type ComposedLineClient } from "@/lib/build/composedLine";
import { parseCreatedVia } from "@/lib/build/provenance";

import { BuildView, COMPOSED_LINE_COPY, type BuildViewProps } from "./BuildView";
import { stepTabs, type BuildHeroView } from "./buildModel";

const AFTER = { written: 0, quoted: 14, approach: null };
const IHT: ComposedLine = { composedBy: "Claude", sessions: 6, tools: 6, rebuilt: 0, ...AFTER };

function props(hero: Partial<BuildHeroView>): BuildViewProps {
  const { title, outcome, ...steps } = buildStepsFixture("list");
  const base = buildFixture("desktop");
  return { ...base, hero: { ...base.hero, title, outcome, ...hero }, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps };
}

function mount(p: BuildViewProps) {
  window.matchMedia = ((query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BuildView {...p} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
  vi.restoreAllMocks();
});

describe("MC-15 the words", () => {
  it("says the picture's line", () => {
    expect(COMPOSED_LINE_COPY.composed(IHT)).toBe("Composed with Claude from 6 sessions in 6 tools · prompts quoted from their sessions");
  });

  it("says how many prompts were rebuilt when any were", () => {
    expect(COMPOSED_LINE_COPY.composed({ ...IHT, rebuilt: 1 })).toBe("Composed with Claude from 6 sessions in 6 tools · 1 prompt rebuilt");
    expect(COMPOSED_LINE_COPY.composed({ ...IHT, rebuilt: 3 })).toBe("Composed with Claude from 6 sessions in 6 tools · 3 prompts rebuilt");
  });

  it("counts one session and one tool in the singular", () => {
    expect(COMPOSED_LINE_COPY.composed({ composedBy: "Codex", sessions: 1, tools: 1, rebuilt: 0, ...AFTER })).toBe("Composed with Codex from 1 session in 1 tool · prompts quoted from its session");
  });

  it("names no tool it was not told, and leaves out counts it does not have", () => {
    expect(COMPOSED_LINE_COPY.composed({ composedBy: null, sessions: 0, tools: 0, rebuilt: 0, ...AFTER })).toBe("Composed by a connected tool · prompts quoted from their sessions");
  });

  it("RE-09: says how the prompts were written", () => {
    const say = (over: Partial<ComposedLine>) => COMPOSED_LINE_COPY.composed({ ...IHT, approach: "from_output", ...over });
    expect(say({ written: 14, quoted: 0 })).toBe("Composed with Claude · prompts written from the output");
    expect(say({ written: 14, quoted: 3 })).toBe("Composed with Claude · 3 prompts quoted, 14 written from the output");
    expect(say({ written: 1, quoted: 1, rebuilt: 1 })).toBe("Composed with Claude · 1 prompt quoted, 1 written from the output, 1 rebuilt");
    // The builder rewrote every one: neither kind is claimed.
    expect(say({ written: 0, quoted: 0 })).toBe("Composed with Claude");
  });

  it("RE-09: before the migration the line ends after the tool's name", () => {
    expect(COMPOSED_LINE_COPY.composed(composedLineOf({ composed_by: "Claude", sessions: 6, tools: 6, rebuilt: 0 })!)).toBe("Composed with Claude");
  });

  it("credits each build work was copied from, three at most", () => {
    expect(COMPOSED_LINE_COPY.copied([{ buildTitle: "Inheritance tax desk calculator", handle: "mel" }])).toBe("From Inheritance tax desk calculator by @mel");
    expect(COMPOSED_LINE_COPY.copied([{ buildTitle: null, handle: null }])).toBe("From a posted build by a builder");
    const five = ["A", "B", "C", "D", "E"].map((buildTitle) => ({ buildTitle, handle: "kit" }));
    expect(COMPOSED_LINE_COPY.copied(five)).toBe("From A by @kit · From B by @kit · From C by @kit · and 2 more builds");
  });

  it("ranks nothing and proves nothing", () => {
    const words = [COMPOSED_LINE_COPY.composed({ ...IHT, rebuilt: 2 }), COMPOSED_LINE_COPY.copied([{ buildTitle: "x", handle: "y" }])].join(" ");
    expect(words).not.toMatch(/verified|score|complete|%|\bapp\b/i);
  });
});

describe("MC-15 the read", () => {
  const client = (answer: { data: unknown; error: unknown }) => {
    const rpc = vi.fn(async () => answer);
    return { client: { rpc } as unknown as ComposedLineClient, rpc };
  };

  it("asks composed_line for the one build", async () => {
    const { client: c, rpc } = client({ data: { composed_by: "Claude", sessions: 6, tools: 6, rebuilt: 1, approach: "from_output", written_prompts: 14, quoted_prompts: 3 }, error: null });
    expect(await readComposedLine("b1", c)).toEqual({ composedBy: "Claude", sessions: 6, tools: 6, rebuilt: 1, approach: "from_output", written: 14, quoted: 3 });
    expect(rpc).toHaveBeenCalledWith("composed_line", { _build_id: "b1" });
  });

  it("draws nothing before the migration, for a build nobody composed, and on a failed read", async () => {
    expect(await readComposedLine("b1", client({ data: null, error: { code: "PGRST202" } }).client)).toBeNull();
    expect(await readComposedLine("b1", client({ data: null, error: null }).client)).toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await readComposedLine("b1", client({ data: null, error: { code: "42501", message: "secret words" } }).client)).toBeNull();
    expect(warn).toHaveBeenCalledWith("[readComposedLine] line unreadable", { code: "42501", buildId: "b1" });
  });

  it("reads defensively: a name too long, a negative or odd count, an array", () => {
    expect(composedLineOf({ composed_by: "x".repeat(65), sessions: -2, tools: "6", rebuilt: 1.7 })).toEqual({ composedBy: null, sessions: 0, tools: 0, rebuilt: 1, written: null, quoted: 0, approach: null });
    expect(composedLineOf([1, 2])).toBeNull();
  });

  it("keeps one credit per source build, and only a plain handle", () => {
    const sources = reuseSourcesOf({
      imports: ["i1"],
      reuse: [
        { build_id: "b-1", creator_handle: "mel", build_title: "Taper" },
        { build_id: "b-1", creator_handle: "mel", build_title: "Taper" },
        { build_id: "b-2", creator_handle: "<script>", build_title: "Gifts" },
        "nonsense",
      ],
    });
    expect(sources).toEqual([
      { buildTitle: "Taper", handle: "mel" },
      { buildTitle: "Gifts", handle: null },
    ]);
    expect(parseCreatedVia({ source: "connector", imports: ["i1"], reuse: [{ build_id: "b-1", creator_handle: "mel", build_title: "Taper" }] })?.reuse).toEqual([{ buildTitle: "Taper", handle: "mel" }]);
    expect(parseCreatedVia({ source: "connector", imports: ["i1"] })).not.toHaveProperty("reuse");
  });
});

describe("MC-15 the page", () => {
  it("draws the line under the builder, in the title block", () => {
    mount(props({ composed: IHT }));
    const block = screen.getByTestId("build-title-block");
    const line = within(block).getByTestId("build-composed-line");
    expect(line.textContent).toBe("Composed with Claude from 6 sessions in 6 tools · prompts quoted from their sessions");
    expect(line.tagName).toBe("P");
    const byline = within(block).queryByTestId("build-author-row");
    if (byline) expect(byline.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws the copied credit as text, never as a link", () => {
    mount(props({ copiedFrom: [{ buildTitle: "Taper", handle: "mel" }] }));
    const credit = screen.getByTestId("build-copied-from");
    expect(credit.textContent).toBe("From Taper by @mel");
    expect(credit.querySelector("a")).toBeNull();
  });

  it("draws neither for a build made by hand", () => {
    mount(props({ composed: null, copiedFrom: [] }));
    expect(screen.queryByTestId("build-composed-line")).toBeNull();
    expect(screen.queryByTestId("build-copied-from")).toBeNull();
  });

  it("draws a tool's name as text", () => {
    mount(props({ composed: { ...IHT, composedBy: "<b>Claude</b>" } }));
    const line = screen.getByTestId("build-composed-line");
    expect(line.querySelector("b")).toBeNull();
    expect(line.textContent).toContain("Composed with <b>Claude</b>");
  });
});
