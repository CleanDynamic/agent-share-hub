/* RE-13: Make this with my AI: what each choice hands over, signed in and out, and where Use with my AI is offered. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const held = vi.hoisted(() => ({ user: null as { id: string } | null, apps: vi.fn(), copied: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: held.user }) }));
vi.mock("@/lib/settings/apps", () => ({ listApps: held.apps }));
vi.mock("@/lib/connect/copyText", () => ({ copyText: held.copied }));

import { PieceMenu } from "../PieceMenu";
import { PieceActionsProvider } from "../pieceActions";
import { MakeThis } from "./MakeThis";
import { makeAddress, makeChoices, makeRequest, type MakeWhat } from "./makeModel";
import { makeSource, nothingToInstall } from "./pageSource";
import type { MakeSource } from "./MakeMenu";
import type { NodeTree } from "@/lib/build/types";

const what: MakeWhat = { slug: "desk", size: "build" };
const source: MakeSource = { what, follow: () => undefined, text: () => [{ text: "one", first: 1, last: 2 }, { text: "two", first: 3, last: 4 }] };
const show = (make: Partial<Parameters<typeof MakeThis>[0]["make"]> = {}, phone = false) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MakeThis make={{ source, now: null, line: null, open: null, onClosed: () => undefined, ...make }} phone={phone} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
/** As a keyboard opens a menu, which is all Radix hears in jsdom. */
const openMenu = (name: string) => fireEvent.keyDown(screen.getByRole("button", { name }), { key: "Enter" });
const choose = (name: RegExp) => fireEvent.click(screen.getByRole("menuitem", { name }));
const rows = () => screen.getAllByRole("menuitem").map((row) => row.textContent);

beforeEach(() => {
  held.user = null;
  held.apps.mockReset().mockResolvedValue({ state: "listed", apps: [{ name: "Claude Code" }, { name: "Claude" }, { name: "Cursor" }] });
  held.copied.mockReset().mockResolvedValue(true);
});
afterEach(cleanup);

describe("the choices", () => {
  it("signed out: two chats, this page and Copy, and nothing is asked of the account", async () => {
    show();
    openMenu("Make this with my AI");
    expect(rows()).toEqual(["ClaudeOpens a new chat", "ChatGPTOpens a new chat", "Follow on this pageNo connector", "CopyFor any other AI"]);
    expect(held.apps).not.toHaveBeenCalled();
  });
  it("signed in: what they have connected first, each tool once", async () => {
    held.user = { id: "u1" };
    show();
    expect(held.apps).not.toHaveBeenCalled();
    openMenu("Make this with my AI");
    await waitFor(() => expect(rows()).toEqual(["Claude CodeConnected", "ClaudeConnected", "CursorConnected", "ChatGPTOpens a new chat", "Follow on this pageNo connector", "CopyFor any other AI"]));
    choose(/Claude Code/);
    await waitFor(() => expect(held.copied).toHaveBeenCalled());
    expect(held.copied).toHaveBeenCalledWith("/openbuilds use https://openbuilds.ai/b2/desk");
  });
  it("hands over one sentence and an address of ours, short enough for a link, with nothing about the person", () => {
    const pieces: MakeWhat[] = [what, { ...what, size: "step", key: "n1" }, { ...what, size: "session", key: "s1" }, { ...what, size: "part", key: "p1" }, { ...what, carryOn: { at: 4, stepId: "n4" } }];
    for (const one of pieces) {
      const at = new URL(makeAddress(one));
      expect([at.host, at.search]).toEqual(["openbuilds.ai", ""]);
      for (const choice of makeChoices(one, ["Claude Code", "Cursor"])) {
        const said = choice.does === "open" ? decodeURIComponent(choice.href) : choice.does === "copyLine" ? choice.text : "";
        expect(said.length).toBeLessThan(400);
        if (said) expect(said).toContain(makeAddress(one));
      }
    }
    expect(makeRequest(what)).toBe("Make this build with me: https://openbuilds.ai/b2/desk\nAsk what I want changed before you start.");
  });
  it("part way through, says which step and carries on", () => {
    show({ now: "You're on step 4", line: "You need a Claude account. Nothing to install." }, true);
    expect(screen.getByText("You're on step 4")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Carry on" })).toBeTruthy();
    expect(screen.queryByText(/Nothing to install/)).toBeNull();
  });
  it("says nothing needs installing only when it was made in chats alone", () => {
    const need = (...given: { kind: string; title: string }[]) => [{ key: "tools", rows: given }];
    expect(nothingToInstall(need({ kind: "harness", title: "Claude" }, { kind: "model", title: "Opus" }))).toBe("You need a Claude account. Nothing to install.");
    expect(nothingToInstall(need({ kind: "harness", title: "Claude" }, { kind: "harness", title: "Claude Code" }))).toBeNull();
    expect(nothingToInstall(need({ kind: "harness", title: "Claude" }, { kind: "tool", title: "Gmail" }))).toBeNull();
    expect(nothingToInstall([])).toBeNull();
  });
});

describe("Use with my AI", () => {
  const node = (id: string, position: number, type: string, payload: Record<string, unknown>) => ({ id, build_id: "b", parent_id: null, position, type, title: id, note: null, payload, source_ref: null, children: [] }) as unknown as NodeTree;
  const tree = [node("rules", 1, "prompt", { text: "Find them", session: "s1" }), node("Rules table", 2, "document", { made_by: "rules", text: "a,b", session: "s1" }), node("engine", 3, "prompt", { text: "Use it", session: "s2", uses: [{ kind: "file", node_id: "Rules table" }] })];
  const start = vi.fn(async () => undefined);
  const of = { build: { slug: "desk", title: "Desk" }, builder: "amara", tree, making: {}, start };
  const menu = (build = { id: "b", slug: "desk" }) =>
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <PieceActionsProvider value={{ build: { id: "b", slug: "desk" }, makeUse: (size, piece) => () => makeSource(of, size, piece.id ?? null) }}>
            <PieceMenu size="step" piece={{ id: "engine", name: "Step 2" }} build={build} />
          </PieceActionsProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
  it("has the same choices for the piece, and says what comes from elsewhere", async () => {
    menu();
    openMenu("Step 2 options");
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Use with my AI" }), { key: "ArrowRight" });
    expect(await screen.findByText("Also needs: Rules table, from step 1")).toBeTruthy();
    choose(/Follow on this page/);
    await waitFor(() => expect(start).toHaveBeenCalled());
    expect(start).toHaveBeenCalledWith("step", "engine");
  });
  it("isn't on a piece of another build", async () => {
    menu({ id: "other", slug: "other" });
    openMenu("Step 2 options");
    expect(screen.queryByText("Use with my AI")).toBeNull();
  });
});
