// SW-06a P2: one approvals label everywhere. The progression's option, its review and the build page's session window say the
// same words for each mode, in Claude Code and in one other harness; the harness's note shows under the chosen option and under
// the build page's value; no "calls this" is left on screen.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { tileView } from "@/dev/fixtures/detailsKinds";
import { APPROVAL_MODES, type ApprovalMode } from "@/lib/build/agentFields";
import { buildSteps, groupKey, type SessionGroup } from "@/lib/build/graph";
import { approvalLabel, approvalNote } from "@/lib/build/harnessMap";
import type { NodeTree } from "@/lib/build/types";
import { toolFor } from "@/lib/tools/registry";
import type { DetailsHandlers, SessionView } from "@/pages/site/compose/DetailsPanel";
import { SessionDialog } from "@/pages/site/compose/SessionDialog";
import { openQuestion } from "@/pages/site/compose/progressionKit";

import { PartWindow } from "./PartWindow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => cleanup());

const tree = [{ id: "p1", build_id: "b1", contributor_id: null, updated_at: "", parent_id: null, position: 1, type: "prompt", title: null, note: null, payload: { text: "Plan it", session: "typed-s1" }, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] } as NodeTree];

const handlers = () => ({ onSessionMeta: vi.fn(), onSessionExtras: vi.fn(), onSessionGoal: vi.fn(), onToggleSessionPrompt: vi.fn() }) as unknown as DetailsHandlers;

/** The progression for a session made here in `tool`, with `mode` chosen: the option's row and the review's answer. */
function progression(tool: string, mode: ApprovalMode) {
  const view = { ...(tileView("session", "full") as SessionView), editable: { tool, date: "2026-10-08" }, extras: { approval_mode: mode } };
  render(<SessionDialog view={view} handlers={handlers()} inBuild={[]} onClose={vi.fn()} />);
  const dialog = screen.getByRole("dialog");
  // The review row's answer, after its title.
  const review = (within(dialog).getAllByTestId("review-row")[3].textContent ?? "").replace(/^What could it do without asking\?/, "");
  openQuestion("What could it do without asking?");
  const option = within(dialog).getByRole("radio", { checked: true }).closest("label")?.textContent ?? within(dialog).getByRole("radiogroup").textContent ?? "";
  const text = dialog.textContent ?? "";
  cleanup();
  return { review, option, text };
}

/** The build page's session window for the same session. */
function buildPage(tool: string, mode: ApprovalMode) {
  const group: SessionGroup = { key: "typed-s1", kind: "typed", sessionId: null, number: 1, tool: toolFor(tool)?.name ?? tool, model: "Sonnet 5.5", startedAt: "2026-10-08", stepNumbers: ["1"], extras: { approval_mode: mode } };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow steps={buildSteps(tree)} groups={[group]} open={`session:${groupKey(group)}`} onClose={vi.fn()} onGo={vi.fn()} audience="reader" />
    </QueryClientProvider>,
  );
  const window = screen.getByTestId("part-window");
  const value = within(window).getByTestId("session-approvals").textContent ?? "";
  const note = within(window).queryByTestId("session-approvals-note")?.textContent ?? null;
  const text = window.textContent ?? "";
  cleanup();
  return { value, note, text };
}

describe.each(["claude-code", "openclaw"])("one approvals label in %s", (tool) => {
  it.each(APPROVAL_MODES)("%s: the option, the review and the build page say the same label, and no calls this", (mode) => {
    const label = approvalLabel(mode, tool);
    const shown = progression(tool, mode);
    const page = buildPage(tool, mode);
    expect(shown.option.startsWith(label)).toBe(true);
    expect(shown.review.startsWith(label)).toBe(true);
    expect(page.value).toBe(label);
    for (const text of [shown.text, page.text]) expect(text).not.toMatch(/calls this/);
    // The note, where the harness gives one, under the chosen option and under the build page's value.
    const note = approvalNote(mode, tool);
    expect(page.note).toBe(note);
    if (note) expect(shown.option).toContain(note);
  });
});

describe("the harness's note", () => {
  it("Claude Code's reviewer mode shows its note under the option and under the value", () => {
    const note = approvalNote("reviewer", "claude-code") as string;
    expect(note).toMatch(/^Claude Code: /);
    expect(progression("claude-code", "reviewer").option).toContain(note);
    expect(buildPage("claude-code", "reviewer").note).toBe(note);
  });

  it("a mode with no note shows none", () => {
    expect(buildPage("claude-code", "risky").note).toBeNull();
  });
});
