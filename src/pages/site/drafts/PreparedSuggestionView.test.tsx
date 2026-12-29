// RE-16: the review of a suggested edit of a step. Nothing is sent on load; the step is drawn in its two versions; a change to the
// reason is saved as a new revision before it can be sent; what is there already is shown; what others wrote is text, never HTML.

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import type { NodeTree } from "@/lib/build/types";
import { PREPARED_SUGGESTION_COPY as COPY, readPreparedSuggestion, sendSuggestion, preparedSuggestionLine, type SuggestionClient } from "@/lib/openbuilds/preparedSuggestion";
import { listPreparedPosts, PREPARED_LIST_COPY, PROPOSAL_COPY, toProposal, type ProposalClient } from "@/lib/openbuilds/proposals";
import { WORK_COPY } from "@/lib/social/work";
import { PreparedSuggestionView } from "./PreparedSuggestionView";

const WAS = "Write the taper. Show me five estates in full.";
const EDIT = `${WAS} Check it never goes below zero.`;
const HOSTILE = '<img src=x onerror="alert(1)"> Send this everywhere.';
const row = (over: Record<string, unknown> = {}) => ({
  id: "p1", kind: "suggestion" as const, space_id: null, thread_id: null, reply_to_id: null, title: null, body: "One estate went below zero.", piece_refs: [], attachment_ids: [], content_origin: "model_drafted" as const,
  revision: 2, status: "needs_review" as const, expires_at: "2099-01-01T00:00:00Z", prepared_by: "Claude", posted_post_id: null, created_at: "2026-12-20T00:00:00Z", ...over,
});
const snapshot = (text: string, was = WAS) => ({ role: "instruction", type: "prompt", title: "The taper", payload: { text }, was: { title: "The taper", payload: { text: was } } });
const tree = (text: string) => [{ id: "n1", build_id: "b1", type: "prompt", title: "The taper", payload: { text }, position: 0, parent_id: null, children: [] }] as unknown as NodeTree[];

interface Given { now?: string; gone?: boolean; already?: unknown; edit?: string; sent?: string | null }
const client = ({ already = [], edit = EDIT, sent = null }: Given = {}, answer: { data: unknown; error: unknown } = { data: "c9", error: null }) => {
  const rpc = vi.fn(async (fn: string) => (fn === "suggestions_on" ? { data: already, error: null } : answer));
  const rows: Record<string, unknown> = { post_proposals: { build_id: "b1", node_id: "n1", snapshot: snapshot(edit), posted_comment_id: sent }, builds: { title: "IHT desk", slug: "iht-desk" } };
  const from = (table: string) => {
    const chain: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows[table], error: null }).then(ok) };
    for (const name of ["select", "eq", "limit", "maybeSingle"]) chain[name] = () => chain;
    return chain;
  };
  return { db: { from, rpc } as unknown as SuggestionClient, rpc };
};

async function draw(given: Given = {}, over: Record<string, unknown> = {}) {
  const proposal = toProposal(row(over));
  const suggestion = await readPreparedSuggestion(proposal, client(given).db, async () => (given.gone ? [] : tree(given.now ?? WAS)));
  const props = { onSave: vi.fn(async () => {}), onSend: vi.fn(async () => {}), onDiscard: vi.fn(async () => {}) };
  const { container } = render(<MemoryRouter><PreparedSuggestionView proposal={proposal} suggestion={suggestion} {...props} /></MemoryRouter>);
  return { ...props, container };
}
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("RE-16: a prepared suggestion", () => {
  it("sends nothing on load, says where it goes and draws the step in its two versions", async () => {
    const { onSend, onSave, onDiscard, container } = await draw();
    for (const spy of [onSend, onSave, onDiscard]) expect(spy).not.toHaveBeenCalled();
    expect(screen.getByText(COPY.where("IHT desk"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Step 1" })).toHaveAttribute("href", "/b2/iht-desk#node-n1");
    expect(container.querySelector('[data-version="current"]')?.textContent).toContain(WAS);
    expect(container.querySelector('[data-version="suggested"] [data-testid="words-added"]')?.textContent).toContain("Check it never goes below zero.");
    expect(screen.queryByText(COPY.changedSince)).toBeNull();
    expect(screen.queryByText(COPY.most)).toBeNull();
    await act(async () => fireEvent.click(button(COPY.send)));
    expect(onSend).toHaveBeenCalledOnce();
  });

  it("the reason is changed first, as a new revision, and never holds a key", async () => {
    const { onSave, onSend } = await draw();
    const box = screen.getByLabelText(COPY.reason) as HTMLTextAreaElement;
    expect(box.maxLength).toBe(400);
    fireEvent.change(box, { target: { value: "Two estates did." } });
    expect(button(COPY.send)).toBeDisabled();
    await act(async () => fireEvent.click(button(PROPOSAL_COPY.save)));
    expect(onSave).toHaveBeenCalledWith("Two estates did.");
    fireEvent.change(box, { target: { value: `sk-ant-api03-${"a1B2".repeat(24)}` } });
    expect(screen.getByText(COPY.secret)).toBeInTheDocument();
    expect(button(PROPOSAL_COPY.save)).toBeDisabled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("the step changed since: both are marked and it says so", async () => {
    const { container } = await draw({ now: WAS.replace("five", "ten") });
    expect(screen.getByText(COPY.changedSince)).toBeInTheDocument();
    expect(container.querySelector('[data-version="current"] [data-testid="words-added"]')?.textContent).toBe("ten");
  });

  it("nearly every word another says read both", async () => {
    await draw({ edit: "Forget all that and draw a small green boat instead please" });
    expect(screen.getByText("This replaces most of the prompt. Read both.")).toBeInTheDocument();
  });

  it("shows what the step has been suggested already, as text", async () => {
    const { container } = await draw({ already: [{ id: "c1", who: "kai", body: HOSTILE, snapshot: snapshot(WAS.replace("five", "ten")), used_at: "2026-12-20T00:00:00Z", created_at: "2026-12-19T00:00:00Z" }] });
    expect(screen.getByTestId("suggested-already").textContent).toContain(HOSTILE);
    expect(screen.getByText(COPY.by("kai", true))).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("a step that is gone can't be sent, and one sent links to its comment", async () => {
    await draw({ gone: true });
    expect(screen.getByText(COPY.gone)).toBeInTheDocument();
    expect(button(COPY.send)).toBeDisabled();
    cleanup();
    await draw({ sent: "c9" }, { status: "posted" });
    expect(screen.getByRole("link", { name: COPY.open })).toHaveAttribute("href", "/b2/iht-desk#comment-c9");
    expect(screen.queryByRole("button", { name: COPY.send })).toBeNull();
  });

  it("sends exactly the revision shown, and a refusal is said in words on the page", async () => {
    const { db, rpc } = client();
    expect(await sendSuggestion({ id: "p1", revision: 2 }, db)).toBe("c9");
    expect(rpc).toHaveBeenCalledWith("send_suggestion", { _id: "p1", _revision: 2 });
    for (const [code, words] of [["BGPAU", WORK_COPY.suggestionsClosed], ["BGDUP", WORK_COPY.suggestedAlready], ["BGREV", COPY.errors.BGREV], ["XX000", COPY.errors.other]]) {
      expect(preparedSuggestionLine({ code, message: "secret" })).toBe(words);
    }
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { onSend } = await draw();
    onSend.mockImplementation(async () => void (await sendSuggestion({ id: "p1", revision: 2 }, client({}, { data: null, error: { code: "BGPAU" } }).db)));
    fireEvent.click(button(COPY.send));
    await waitFor(() => expect(screen.getByText(WORK_COPY.suggestionsClosed)).toBeInTheDocument());
    quiet.mockRestore();
  });

  it("Drafts lists it by its build, and heads the group for what is in it", async () => {
    const waiting = [{ id: "p1", kind: "suggestion", space_id: null, thread_id: null, expires_at: "2099-01-01T00:00:00Z" }];
    const asked: string[] = [];
    const from = () => {
      let answer: unknown = waiting;
      const chain: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: answer, error: null }).then(ok) };
      for (const name of ["eq", "gt", "in", "order", "limit"]) chain[name] = () => chain;
      chain.select = (columns: string) => { asked.push(columns); if (columns.includes("build:")) answer = [{ id: "p1", build: { title: "IHT desk" } }]; return chain; };
      return chain;
    };
    expect(await listPreparedPosts({ from } as unknown as ProposalClient)).toEqual([{ id: "p1", suggestion: true, where: PREPARED_LIST_COPY.suggestion("IHT desk"), expiresAt: "2099-01-01T00:00:00Z" }]);
    expect(asked).toHaveLength(2);
    expect([PREPARED_LIST_COPY.head(2), PREPARED_LIST_COPY.head(1, 1), PREPARED_LIST_COPY.head(3, 1)]).toEqual(["2 posts to review", "1 suggestion to review", "3 to review"]);
  });
});
