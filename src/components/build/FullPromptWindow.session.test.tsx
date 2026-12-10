// SW-01 P2, P4: a prompt in a session reads its model and effort from it: "From Session 2" with Change, in place of Model settings.

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Json } from "@/integrations/supabase/types";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, type Making } from "@/lib/build/making";
import type { NodeTree } from "@/lib/build/types";

import { openOptional, openRow } from "@/pages/site/compose/optionalKit";

import { FullPromptWindow, type FullPromptWindowProps } from "./FullPromptWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CODE = "typed-b0000000-0000-4000-8000-000000000001";
const CHAT = "typed-b0000000-0000-4000-8000-000000000002";

const node = (id: string, position: number, payload: Record<string, unknown>): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type: "prompt", title: null, note: null, payload: payload as Json, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as NodeTree;

const making = {
  sessions: [],
  session_order: [CODE, CHAT],
  sessions_meta: {
    [CODE]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-02", effort: "high" },
    [CHAT]: { tool: "claude", model: "Opus 5.5", date: "2026-11-03" },
  },
} as unknown as Making;

function open(tree: NodeTree[], openId: string, over: Partial<FullPromptWindowProps> = {}) {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, [], {}, sessionsMetaOf(making), sessionOrderOf(making));
  const props: FullPromptWindowProps = { steps, groups, openId, mode: "maker", onTitle: vi.fn(), onExtras: vi.fn(), onText: vi.fn(), onClose: vi.fn(), ...over };
  render(
    <MemoryRouter>
      <FullPromptWindow {...props} />
    </MemoryRouter>,
  );
  return props;
}

const line = () => screen.getByTestId("session-settings-line");

describe("the prompt window reads its session (maker)", () => {
  it("draws From Session 1 with the harness, model and effort, and no Model settings", () => {
    open([node("p1", 1, { text: "Build it", session: CODE, model: "Sonnet 5.5" })], "p1");
    expect(within(line()).getByTestId("session-settings-label").textContent).toBe("From Session 1");
    expect(within(line()).getByTestId("session-settings-value").textContent).toBe("Claude Code · Sonnet 5.5 · High");
    expect(within(line()).getByRole("button", { name: /^Change/ })).toBeTruthy();
    expect(within(line()).queryByRole("button", { name: "Use the session's" })).toBeNull();
    openRow("Web search, memory and project files"); // SW-10: web search, memory and project files sit in this closed row

    const window = screen.getByTestId("full-prompt-window").textContent ?? "";
    expect(window).not.toContain("Model settings");
    expect(window).not.toContain("Sent from");
    expect(window).not.toContain("Earlier messages");
    // Custom instructions stay on the prompt, and so do web search, memory and project files.
    expect(window).toContain("Custom instructions or project knowledge that applied");
    expect(window).toContain("Web search");
  });

  it("Change opens this prompt's model and effort; a pick is stored as the prompt's own settings", () => {
    const props = open([node("p1", 1, { text: "Build it", session: CODE })], "p1");
    fireEvent.click(within(line()).getByRole("button", { name: /^Change/ }));
    const efforts = within(screen.getByTestId("session-settings-change")).getByRole("radiogroup", { name: "Reasoning effort" });
    fireEvent.click(within(efforts).getByRole("radio", { name: "Low" }));
    expect(props.onExtras).toHaveBeenCalledWith("p1", { settings: { model: "", effort: "low", instructions: "" } });
  });

  it("a prompt that holds its own model reads Changed for this step, and Use the session's takes it off", () => {
    const props = open([node("p1", 1, { text: "Build it", session: CODE, settings: { model: "Opus 5.5", effort: "default", instructions: "Be brief" } })], "p1");
    expect(within(line()).getByTestId("session-settings-label").textContent).toBe("Changed for this step");
    expect(within(line()).getByTestId("session-settings-value").textContent).toBe("Claude Code · Opus 5.5 · High");
    fireEvent.click(within(line()).getByRole("button", { name: "Use the session's" }));
    expect(props.onExtras).toHaveBeenCalledWith("p1", { settings: { model: "", effort: "default", instructions: "Be brief" } });
  });

  it("a change carries to the prompts after it in the same session", () => {
    open([node("p1", 1, { text: "One", session: CODE, settings: { model: "Opus 5.5", effort: "default", instructions: "" } }), node("p2", 2, { text: "Two", session: CODE })], "p2");
    expect(within(line()).getByTestId("session-settings-label").textContent).toBe("From Step 1");
    expect(within(line()).getByTestId("session-settings-value").textContent).toBe("Claude Code · Opus 5.5 · High");
  });

  it("P4: in a chat harness's session the next prompt continues the chat, and the earlier messages box is gone", () => {
    open([node("c1", 1, { text: "One", session: CHAT }), node("c2", 2, { text: "Two", session: CHAT, context: { earlier: 4 } })], "c2");
    expect(screen.getByTestId("chat-continues").textContent).toBe("Continues the chat after Step 1");
    expect(screen.queryByRole("spinbutton")).toBeNull();
    cleanup();
    open([node("p1", 1, { text: "One", session: CODE }), node("p2", 2, { text: "Two", session: CODE })], "p2");
    expect(screen.queryByTestId("chat-continues")).toBeNull();
  });

  it("a stored Sent from and earlier messages still read in reader mode", () => {
    open([node("c1", 1, { text: "One", session: CHAT }), node("c2", 2, { text: "Two", session: CHAT, context: { from: "claude_app", earlier: 4 } })], "c2", { mode: "reader", onTitle: undefined, onExtras: undefined });
    expect(screen.queryByTestId("session-settings-line")).toBeNull();
    const applied = screen.getByTestId("reader-section-applied").textContent ?? "";
    expect(applied).toContain("Claude app");
    expect(applied).toContain("4");
  });

  it("a prompt in no session keeps its own Model settings", () => {
    open([node("p1", 1, { text: "Typed", model: "Fable 5.1" })], "p1");
    expect(screen.queryByTestId("session-settings-line")).toBeNull();
    openOptional();
    expect(screen.getByTestId("full-prompt-window").textContent).toContain("Model settings");
  });
});
