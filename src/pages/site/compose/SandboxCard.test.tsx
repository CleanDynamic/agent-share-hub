// CA-16 P5, CL-07, the Classification window: the card lines, About it, Results, the fact rows, corrections, the gap
// questions, the optional sections, and an answer saved as it is given. The acceptance tests run the real data hook and the real storage layer over a mocked
// database, so what they check is what would be written.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxViewProps } from "@/dev/fixtures/sandbox";
import type { Build, NodeTree } from "@/lib/build/types";
import { emptyClassification } from "@/lib/classify/facets";
import { cardLines } from "@/lib/classify/lines";
import { readClassification } from "@/lib/classify/record";
import { resetClassificationColumns } from "@/lib/classify/storage";

const updateBuild = vi.fn();
const maybeSingle = vi.fn();

vi.mock("@/lib/build/builds", () => ({ updateBuild: (...args: unknown[]) => updateBuild(...args) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => maybeSingle() }) }) }) },
}));

import { NOT_SAVED_LINE, SandboxCard, type SandboxCardProps } from "./SandboxCard";
import { useClassificationCard } from "./useClassificationCard";

beforeEach(() => {
  resetClassificationColumns();
  updateBuild.mockReset();
  maybeSingle.mockReset();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

let counter = 0;
const node = (type: string, payload: Record<string, unknown>): NodeTree => {
  counter += 1;
  return { id: `n${counter}`, build_id: "b1", type, title: null, payload, position: counter, parent_id: null, source_ref: null, is_gap: false, created_at: "2026-10-22T00:00:00Z", children: [] } as unknown as NodeTree;
};

/** A build with tiles: two prompts (one names hybrid search and one names Python), a result with a link, a dataset, no code. */
const TREE: NodeTree[] = [
  node("prompt", { text: "Build hybrid search over our policy documents" }),
  node("prompt", { text: "Write a Python script that loads them" }),
  node("result", { summary: "Deployed", url: "https://example.com", kind: "deployed" }),
  // CL-02: a deployed link is no longer a Web app, so a dataset gives What was built a value and the old shape a write.
  node("document", { title: "policies.csv" }),
];

const BUILD = { id: "b1", making: null, repo_url: null, live_url: null, cost_monthly: null, cost_setup: null } as unknown as Build;

function Harness({ over = {}, tree = TREE, buildId = "b1" }: { over?: Partial<SandboxCardProps>; tree?: NodeTree[]; buildId?: string }) {
  const data = useClassificationCard({ buildId, build: BUILD, tree, title: "Policy search", description: "Finds the right policy.", owner: true, ensureBuild: () => Promise.resolve(buildId) });
  const onSelectSource = vi.fn();
  const props: SandboxCardProps = {
    ...sandboxViewProps("bakery"),
    title: "Policy search",
    description: "Finds the right policy.",
    onTitle: vi.fn(),
    onDescription: vi.fn(),
    onFiles: vi.fn(),
    open: true,
    onOpenChange: vi.fn(),
    phone: false,
    classification: { ...data, onSelectSource },
    ...over,
  };
  return <SandboxCard {...props} />;
}

function mount(over: Partial<SandboxCardProps> = {}, tree?: NodeTree[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onTitle = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/compose/b1"]}>
        <Harness over={{ onTitle, onOpenChange, ...over }} tree={tree} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { onTitle, onOpenChange };
}

const live = () => maybeSingle.mockResolvedValue({ data: { classification: {}, facets: [] }, error: null });
const card = () => screen.getByTestId("sandbox-card");
const row = (name: string) => within(card()).getByRole("button", { name: new RegExp(`^${name.replace(/[()£]/g, "\\$&")}`) });
const bring = (name: string) => {
  const back = within(card()).queryByRole("button", { name: `Bring back ${name}` });
  if (back) fireEvent.click(back);
};
type Written = { classification: { version: number; declared: Record<string, unknown> & { states: Record<string, string> }; disputes: Record<string, { values: string[]; reason: string }>; questions_dismissed?: string[] }; facets: string[] };
/** The last classification written. */
const written = () => updateBuild.mock.calls.map((call) => call[1] as Record<string, unknown>).filter((patch) => "classification" in patch).at(-1) as unknown as Written;
const stored = (classification: unknown) => maybeSingle.mockResolvedValue({ data: { classification, facets: [] }, error: null });

describe("CL-07 · the window", () => {
  it("is named by the build, 440 wide, pinned 48 from the top, its body scrolling inside", async () => {
    live();
    mount();
    const dialog = await screen.findByRole("dialog", { name: "Policy search" });
    expect(dialog.style.width).toBe("440px");
    expect(dialog.style.top).toBe("48px");
    expect(dialog.style.maxHeight).toBe("calc(100dvh - 96px)");
    expect(screen.getByTestId("card-body").style.overflowY).toBe("auto");
    expect(within(dialog).getByTestId("modal-eyebrow").textContent).toBe("Classification · Draft");
    expect(within(dialog).queryByLabelText("Title")).toBeNull();
  });

  it("says Build once posted", async () => {
    live();
    mount({ titleLive: true });
    await screen.findByTestId("sandbox-card");
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Classification · Build");
  });

  it("draws its sections in order, then the hidden ones by name", async () => {
    live();
    mount();
    await screen.findByTestId("sandbox-card");
    const heads = within(card()).getAllByRole("heading").map((head) => head.textContent ?? "");
    expect(heads.slice(1, 7)).toEqual(["Card", "About it", "Results", "Using it", "To rebuild", "Notices"]);
    for (const name of ["App pattern", "Stage", "Deployment", "Reuse terms", "Language", "Inputs and outputs"]) expect(within(card()).getByRole("button", { name: `Bring back ${name}` })).toBeTruthy();
    bring("Reuse terms");
    expect(within(card()).getByRole("heading", { name: "Reuse terms" })).toBeTruthy();
  });

  it("closes from Close and from Done", async () => {
    live();
    const { onOpenChange } = mount();
    fireEvent.click(await screen.findByRole("button", { name: /^Close/ }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says Not recorded for a row nobody answered: missing is never no", async () => {
    live();
    mount();
    await screen.findByTestId("sandbox-card");
    expect(screen.getByTestId("row-code-changes-value").textContent).toBe("Not recorded");
    expect(screen.getByTestId("row-sensitive-use-value").textContent).toBe("Not recorded");
  });
});

describe("CL-07 · answers", () => {
  it("saves each answer as it is given, and the card reads its lines from cardLines", async () => {
    live();
    updateBuild.mockResolvedValue({});
    mount();
    await screen.findByTestId("sandbox-card");
    fireEvent.click(within(screen.getByTestId("card-about")).getByRole("button", { name: /Hybrid search/ }));
    fireEvent.click(row("Code changes"));
    fireEvent.click(within(card()).getByRole("button", { name: "No code changes needed" }));
    await waitFor(() => expect(screen.getByTestId("card-status").textContent).toBe("Saved · just now"));
    await waitFor(() => expect(written().classification.declared.code_changes).toEqual([{ id: "no-code-changes-needed" }]));
    expect(written().classification.version).toBe(2);
    expect(written().classification.declared.field).toEqual([{ id: "ai-ml.retrieval.hybrid-search" }]);
    expect(written().facets).toEqual(expect.arrayContaining(["field:ai-ml.retrieval.hybrid-search", "code-changes:no-code-changes-needed"]));
    const lines = cardLines(readClassification(written().classification), { mainKind: null });
    expect(screen.getByTestId("card-line-1").textContent).toBe(lines.line1.join(" · "));
    expect(screen.getByTestId("card-line-2").textContent).toBe([...lines.line2, ...(lines.notice ? [lines.notice] : [])].join(" · "));
  });

  it("stores a correction as a dispute and says Corrected; the disagreement is the builder's line", async () => {
    live();
    updateBuild.mockResolvedValue({});
    // CL-10: a technique needs a step that shows it, so one prompt here has a placeholder.
    mount({}, [node("prompt", { text: "Write a poem about {{topic}}" }), ...TREE]);
    await screen.findByTestId("sandbox-card");
    bring("Techniques");
    const technique = screen.getByTestId("row-technique");
    const before = screen.getByTestId("row-technique-value").textContent ?? "";
    expect(screen.getByTestId("row-technique-mark").textContent).toMatch(/^From \d+ steps?$/);
    fireEvent.click(within(technique).getAllByRole("button")[0]);
    fireEvent.click(within(technique).getByRole("button", { name: "Correct this" }));
    // Out with what the steps show, in with another from the full list, under one of the register's headings.
    for (const label of before.split(", ")) fireEvent.click(within(technique).getByRole("button", { name: label }));
    fireEvent.click(within(technique).getAllByRole("button", { name: /, \d+$/ })[0]);
    fireEvent.click(within(technique).getAllByRole("button").filter((button) => button.getAttribute("aria-pressed") === "false")[0]);
    fireEvent.change(within(technique).getByLabelText("What's wrong?"), { target: { value: "It is one prompt" } });
    fireEvent.click(within(technique).getByRole("button", { name: "Correct this" }));
    expect(screen.getByTestId("row-technique-mark").textContent).toBe("Corrected");
    expect(technique.textContent).toContain(`The steps show: ${before}.`);
    await waitFor(() => expect(written().classification.disputes.technique).toMatchObject({ reason: "It is one prompt" }));
  });

  it("asks for a split Setting again in place of a value", async () => {
    stored({ version: 1, declared: { setting: [{ id: "education.lecturer" }] }, derived: {}, disputes: {} });
    mount();
    await screen.findByTestId("sandbox-card");
    await waitFor(() => expect(screen.getByTestId("card-about").textContent).toContain("Choose again"));
    expect(screen.getByTestId("card-about").textContent).toContain("You said: ");
  });

  it("follows what is stored when it changes under it, as Undo does", async () => {
    live();
    updateBuild.mockResolvedValue({});
    mount();
    await screen.findByTestId("sandbox-card");
    const work = within(card()).getByRole("button", { name: "Work" });
    fireEvent.click(work);
    expect(within(card()).getByRole("button", { name: "Work" }).getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(written().classification.declared.use_context).toEqual([{ id: "work" }]));
  });
});

describe("CL-07 · the gap questions", () => {
  it("shows one at a time at the top, with its action and Dismiss", async () => {
    live();
    updateBuild.mockResolvedValue({});
    mount();
    const question = await screen.findByTestId("card-question");
    const first = question.textContent;
    fireEvent.click(within(question).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(written().classification.questions_dismissed?.length).toBe(1));
    expect(screen.queryByTestId("card-question")?.textContent ?? "").not.toBe(first);
  });
});

describe("CL-07 · results", () => {
  it("lists every result, ticks one through the page, and changes its kind", async () => {
    live();
    const onResultCounts = vi.fn();
    mount({}, TREE);
    await screen.findByTestId("sandbox-card");
    cleanup();
    live();
    const data = { live: true, stored: emptyClassification(), derived: {}, questions: [], texts: [], onSave: async () => ({ written: true, missing: false }), onResultCounts, results: [{ id: "r1", name: "report.html", kind: "web-app", counts: null, suggested: true, main: false, why: null }, { id: "r2", name: "shot.png", kind: "image", counts: false, suggested: null, main: false, why: "Shows the build" }] };
    mount({ classification: data as unknown as SandboxCardProps["classification"] });
    const results = await screen.findByTestId("card-results");
    expect(within(results).getByText("Not results")).toBeTruthy();
    expect(within(results).getByRole("list", { name: "Not results" }).textContent).toContain("Shows the build");
    fireEvent.click(within(results).getByRole("checkbox", { name: "report.html" }));
    expect(onResultCounts).toHaveBeenCalledWith("r1", true);
  });
});

describe("Classification: Build details", () => {
  it("writes each field as it is typed, where it was always stored", async () => {
    live();
    const onDetail = vi.fn();
    mount({ onDetail });
    await screen.findByTestId("sandbox-card");
    bring("Build details");
    fireEvent.click(row("Known issue"));
    fireEvent.change(screen.getByLabelText("Problem"), { target: { value: "It broke" } });
    fireEvent.click(row("Build cost (£)"));
    fireEvent.change(screen.getByRole("spinbutton", { name: "Build cost (£)" }), { target: { value: "12" } });
    expect(Object.fromEntries(onDetail.mock.calls)).toMatchObject({ symptom: "It broke", costSetup: "12" });
    expect(screen.queryByText("Open a bounty")).toBeNull();
  });
});

describe("SV-05 P7 · Classification when its columns are missing", () => {
  it("says Classification not saved when an answer did not reach the database", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { code: "42703", message: "column builds.classification does not exist" } });
    updateBuild.mockImplementation(async (_id: string, patch: Record<string, unknown>) => {
      if ("classification" in patch) throw { code: "PGRST204", message: "Could not find the 'classification' column of 'builds'" };
      return {};
    });
    mount();
    await screen.findByTestId("sandbox-card");
    fireEvent.click(within(card()).getByRole("button", { name: "Work" }));
    await waitFor(() => expect(screen.getByTestId("card-status").textContent).toBe(NOT_SAVED_LINE));
  });
});

describe("MC-06 follow-up: the summary a connected tool wrote", () => {
  it("says Written by Claude under it until the builder edits it", async () => {
    live();
    mount({ summaryWrittenBy: { tool: "Claude" } });
    await screen.findByTestId("sandbox-card");
    expect(within(card()).getByTestId("written-by").textContent).toBe("Written by Claude");
    fireEvent.change(screen.getByRole("textbox", { name: "Summary" }), { target: { value: "Finds it fast." } });
    expect(within(card()).queryByTestId("written-by")).toBeNull();
  });

  it("says nothing when the builder wrote it", async () => {
    live();
    mount({ summaryWrittenBy: null });
    await screen.findByTestId("sandbox-card");
    expect(within(card()).queryByTestId("written-by")).toBeNull();
  });
});
