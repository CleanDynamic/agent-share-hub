// WD-05 (README Decision 11): a prompt says whether its response is the model's words or the builder's summary.
// The label follows `reply_kind`; a prompt saved before has none and reads as "Response", as today; Copy copies the words exactly.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildFile, buildWords } from "@/lib/build/buildWords";
import { buildSteps } from "@/lib/build/graph";
import { toMarkdown, type PortableBuild } from "@/lib/build/portable";
import { replyKindOf, replyLabelOf } from "@/lib/build/replyKind";
import { readSections } from "@/lib/build/tileSections";
import type { NodeTree } from "@/lib/build/types";

import { FullPromptWindow, replyGapsOf, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const TEXT = "Plan the router.\n\nThen   write the table.  ";
const REPLY = "Route on the subject first.";
const node = (payload: Record<string, unknown>): NodeTree =>
  ({ id: "p1", build_id: "b", parent_id: null, position: 1, type: "prompt", title: "Plan", note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

function open(payload: Record<string, unknown>, over: Partial<FullPromptWindowProps> = {}) {
  const props: FullPromptWindowProps = { steps: buildSteps([node({ text: TEXT, ...payload })]), openId: "p1", mode: "reader", onClose: vi.fn(), ...over };
  render(
    <MemoryRouter>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
  return props;
}

const maker = { mode: "maker", onTitle: vi.fn(), onReply: vi.fn(), onReplyKind: vi.fn(), onExtras: vi.fn(), onText: vi.fn() } as const;
const headings = () => within(screen.getByTestId("full-prompt-window")).getAllByRole("heading").map((heading) => heading.textContent);

describe("the response's name follows reply_kind", () => {
  it("reads only the two kinds", () => {
    expect(replyKindOf("summary")).toBe("summary");
    expect(replyKindOf("verbatim")).toBe("verbatim");
    expect(replyKindOf("both")).toBeNull();
    expect(replyKindOf(undefined)).toBeNull();
    expect([replyLabelOf("summary"), replyLabelOf("verbatim"), replyLabelOf(null)]).toEqual(["Response summary", "Response", "Response"]);
  });

  it("a reader sees Response summary, with whose words it is, and a gaps line", () => {
    open({ reply: REPLY, reply_kind: "summary" });
    expect(headings()).toContain("Response summary");
    expect(screen.getByTestId("reply-read").textContent).toContain(REPLY);
    expect(screen.getByTestId("reply-summary-note").textContent).toBe("Written by the builder.");
    expect(screen.getByTestId("reply-gaps").textContent).toBe("Not recorded: the full response");
  });

  it("a summary with an output says the full output is the file below", () => {
    // The page gives the window the files each step made, as the List draws them under it.
    open({ reply: REPLY, reply_kind: "summary" }, { outputs: { p1: [{ id: "f1", number: "1.1", name: "plan.md" }] } });
    expect(screen.getByTestId("reply-summary-note").textContent).toBe("Written by the builder. The full output is the file below.");
  });

  it("a verbatim response is Response, with no summary note and no gaps line", () => {
    open({ reply: REPLY, reply_kind: "verbatim" });
    expect(headings()).toContain("Response");
    expect(headings()).not.toContain("Response summary");
    expect(screen.queryByTestId("reply-summary-note")).toBeNull();
    expect(screen.queryByTestId("reply-gaps")).toBeNull();
  });

  it("a prompt saved before WD-05 reads unchanged: Response, no gaps line, no note", () => {
    open({ reply: REPLY });
    expect(headings()).toContain("Response");
    expect(screen.getByTestId("reply-read").textContent).toContain(REPLY);
    expect(screen.queryByTestId("reply-gaps")).toBeNull();
    expect(screen.queryByTestId("reply-summary-note")).toBeNull();
    expect(buildSteps([node({ text: TEXT, reply: REPLY })])[0].replyKind).toBeUndefined();
  });

  it("names a missing response only when the builder said what kind it is", () => {
    const step = (payload: Record<string, unknown>) => buildSteps([node({ text: TEXT, ...payload })])[0];
    expect(replyGapsOf(step({}))).toEqual([]);
    expect(replyGapsOf(step({ reply_kind: "verbatim" }))).toEqual(["the response"]);
    expect(replyGapsOf(step({ reply: REPLY, reply_kind: "summary" }))).toEqual(["the full response"]);
    expect(replyGapsOf(step({ reply: REPLY }))).toEqual([]);
  });

  it("Details labels the section the same way", () => {
    const label = (payload: Record<string, unknown>) => {
      const view = { kind: "prompt", id: "p1", text: TEXT, words: 5, payload: { text: TEXT, ...payload }, uses: [], makes: [], usedBy: [], goesInto: [] } as never;
      return readSections(view, {} as never).sections.find((section) => section.key === "response")?.label;
    };
    expect(label({ reply: REPLY, reply_kind: "summary" })).toBe("Response summary");
    expect(label({ reply: REPLY })).toBe("Response");
  });
});

describe("the builder's response", () => {
  it("offers Verbatim and Summary, labels the field by the pick, and saves the pick", () => {
    open({ reply: REPLY }, { ...maker });
    const choice = screen.getByRole("radiogroup", { name: "What the response is" });
    expect(within(choice).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Verbatim", "Summary"]);
    // An old prompt has neither picked until its builder says which it is.
    expect(within(choice).getAllByRole("radio").map((radio) => radio.getAttribute("aria-checked"))).toEqual(["false", "false"]);
    expect(screen.getByLabelText("Response")).toBeTruthy();
    fireEvent.click(within(choice).getByRole("radio", { name: "Summary" }));
    expect(maker.onReplyKind).toHaveBeenLastCalledWith("p1", "summary");
  });

  it("calls the field Response summary once the prompt is a summary", () => {
    open({ reply: REPLY, reply_kind: "summary" }, { ...maker });
    expect(screen.getByLabelText("Response summary")).toBeTruthy();
    expect(within(screen.getByRole("radiogroup", { name: "What the response is" })).getByRole("radio", { name: "Summary" }).getAttribute("aria-checked")).toBe("true");
  });

  it("puts the sections in the window's order and ends with More details and Done", () => {
    open({ reply: REPLY, reply_kind: "summary" }, { ...maker });
    const words = screen.getByTestId("full-prompt-window").textContent ?? "";
    let at = -1;
    for (const part of ["Prompt", "Copy", "Response", "Verbatim", "Response summary", "More details", "Done"]) {
      const next = words.indexOf(part, at + 1);
      expect(next, part).toBeGreaterThan(at);
      at = next;
    }
  });
});

describe("Copy", () => {
  it("copies the prompt's words exactly, whatever the response is", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    open({ reply: REPLY, reply_kind: "summary" });
    fireEvent.click(screen.getByRole("button", { name: /^Copy the prompt of Step/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith(TEXT);
  });

  it("a reader reads the prompt as plain text, not in a box", () => {
    open({ reply: REPLY });
    const text = screen.getByTestId("full-prompt-text");
    expect(text.textContent).toBe(TEXT);
    expect(text.style.border).toBe("");
    expect(text.style.background).toBe("");
  });
});

describe("Copy and Download of a build", () => {
  const portable = (payload: Record<string, unknown>): PortableBuild =>
    ({
      build: { title: "A build", outcome: null, shape: null, made_for: [], made_with: [], cost: null, time_to_first_result: null, live_url: null, repo_url: null },
      source_url: "https://example.test/b",
      exported_at: "2026-12-16T00:00:00Z",
      nodes: [{ path: "1", step: "Step 1", type: "prompt", title: "Plan", label: null, note: null, ran_with: null, payload, children: [] }],
      events: [],
    }) as unknown as PortableBuild;

  it("Copy names a summary and leaves any other response bare", () => {
    const text = "Route on the subject first, then the body.";
    expect(buildWords(portable({ text: "Plan the router for us", reply: text, reply_kind: "summary" }), [])).toContain(`Response summary: ${text}`);
    expect(buildWords(portable({ text: "Plan the router for us", reply: text, reply_kind: "verbatim" }), [])).not.toContain("Response");
    expect(buildWords(portable({ text: "Plan the router for us", reply: text }), [])).toContain(text);
    expect(buildWords(portable({ text: "Plan the router for us", reply: text, reply_kind: "summary" }), [])).not.toContain("reply_kind");
  });

  it("Download writes Response summary, and never the key", () => {
    const summary = toMarkdown(portable({ text: "Plan", reply: "Short", reply_kind: "summary" }));
    expect(summary).toContain("- Response summary: Short");
    expect(summary).not.toMatch(/Reply kind|reply_kind/);
    expect(toMarkdown(portable({ text: "Plan", reply: "Short" }))).toContain("- Response: Short");
    expect(buildFile(portable({ text: "Plan", reply: "Short", reply_kind: "summary" }), [])).toContain("Response summary");
  });
});
