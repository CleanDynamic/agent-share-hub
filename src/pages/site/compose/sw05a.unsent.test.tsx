// SW-05a answer 1: a repository Provided as model context waits, unnumbered, under its session's "Not sent with a step".

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sandboxListProps } from "@/dev/fixtures/sandbox";
import type { Step } from "@/lib/build/graph";

import { BuildList, type BuildListProps } from "./BuildList";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const repo = (id: string, title: string, session: string): Step => ({ id, kind: "repo", number: "", title, defaultTitle: title, text: "", words: 0, model: null, sessionId: null, session, tool: null, runs: null, uses: [], children: [] }) as unknown as Step;

describe("an unanswered model-context repository (SW-05a answer 1)", () => {
  it("is listed under Not sent with a step, and Send with Step n and Leave as its own step answer it", () => {
    const base = sandboxListProps("bakery");
    const key = [...base.dividers.values()][0].key;
    const onSendUnplaced = vi.fn();
    const onLeaveUnplaced = vi.fn();
    const props: BuildListProps = { ...base, onSelect: vi.fn(), unsent: { [key]: [repo("ctx", "owner/shop-docs", key)] }, onSendUnplaced, onLeaveUnplaced };
    render(
      <MemoryRouter>
        <BuildList {...props} />
      </MemoryRouter>,
    );
    const section = screen.getByTestId("unplaced-files");
    expect(within(section).getByRole("heading", { name: "Not sent with a step" })).toBeTruthy();
    const row = within(section).getByTestId("unplaced-file");
    expect(row.getAttribute("data-file")).toBe("ctx");
    const send = within(row).getByRole("button", { name: /^Send with Step / });
    fireEvent.click(send);
    expect(onSendUnplaced).toHaveBeenCalledWith("ctx", expect.any(String), expect.any(String));
    fireEvent.click(within(row).getByRole("button", { name: "Leave as its own step" }));
    expect(onLeaveUnplaced).toHaveBeenCalledWith("ctx");
  });

  it("is not listed for a reader", () => {
    const base = sandboxListProps("bakery");
    const key = [...base.dividers.values()][0].key;
    render(
      <MemoryRouter>
        <BuildList {...base} reader onSelect={vi.fn()} unsent={{ [key]: [repo("ctx", "owner/shop-docs", key)] }} />
      </MemoryRouter>,
    );
    expect(screen.queryByTestId("unplaced-files")).toBeNull();
  });
});

describe("on the build page (SW-05a answer 1)", () => {
  it("an unanswered one sits with the session's setup, labelled by its Usage", async () => {
    const { SetupRow } = await import("./SessionHead");
    render(<SetupRow sessionKey="s" sessionNumber={2} phone={false} entries={[{ id: "s1", name: "CLAUDE.md", kind: "Instructions", repo: false }, { id: "ctx", name: "owner/shop-docs", kind: "Provided as model context", repo: true, context: true }]} />);
    const row = screen.getByTestId("setup-row");
    expect(row.textContent).toBe("SetupCLAUDE.md andowner/shop-docs · Provided as model context");
    expect(screen.getByTestId("setup-row-usage").textContent).toBe(" · Provided as model context");
  });
});

describe("a Trigger on the build page's List (SW-05a Part 5)", () => {
  it("is called by its event for a reader, with its words shown too; a Prompt with no title of its own keeps none", () => {
    const base = sandboxListProps("bakery");
    const first = base.steps.find((step) => step.kind === "prompt") as Step;
    const trigger = { ...first, title: null, trigger: "New ticket in Zendesk", defaultTitle: "New ticket in Zendesk" } as Step;
    const plain = { ...first, id: "plain", title: null } as Step;
    render(
      <MemoryRouter>
        <BuildList {...base} reader onSelect={vi.fn()} steps={base.steps.map((step) => (step.id === first.id ? trigger : step))} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "New ticket in Zendesk" })).toBeTruthy();
    cleanup();
    render(
      <MemoryRouter>
        <BuildList {...base} reader onSelect={vi.fn()} steps={base.steps.map((step) => (step.id === first.id ? plain : step))} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("heading", { name: plain.defaultTitle })).toBeNull();
  });
});
