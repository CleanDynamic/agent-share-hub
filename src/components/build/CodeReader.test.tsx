// WD-14 Part 1: the code reader window, on the WD code fixture: one line, the gaps, Changes and Resulting code with their two copy
// buttons, Made by, Versions, and Not shared with no Copy at all.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { WD_CODE_IDS as C, WD_NAMES, wdBuild, wdCodeTree } from "@/dev/fixtures/wd";
import { madeCodePieces } from "@/lib/build/placement";
import { codeMonoLineOf } from "@/lib/build/tileLines";
import type { NodeTree } from "@/lib/build/types";
import { refTo } from "@/lib/build/thread";

import { PartWindow } from "./PartWindow";

const written: string[] = [];
beforeEach(() => {
  written.length = 0;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (words: string) => (written.push(words), Promise.resolve()) } });
});
afterEach(() => cleanup());

function open(id: string, tree: NodeTree[] = wdCodeTree(), onGo = vi.fn()) {
  const { steps, groups, tree: read } = wdBuild(tree);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PartWindow steps={steps} groups={groups} names={WD_NAMES} open={refTo({ kind: "node", id })} onClose={vi.fn()} onGo={onGo} audience="reader" built={madeCodePieces(read, steps)} />
    </QueryClientProvider>,
  );
  return { win: screen.getByTestId("part-window"), steps };
}

describe("the code reader window (WD-14)", () => {
  it("opens with the same line the tile carries, and says where the code sits", () => {
    const { steps } = open(C.router);
    expect(screen.getByTestId("part-eyebrow").textContent).toBe("Step 3.2 · Code · Sent with Step 3");
    const sent = steps[2].sentWith?.find((tile) => tile.id === C.router);
    expect(screen.getByTestId("code-line").textContent).toBe("Whole file · src/router.ts · TypeScript");
    expect(screen.getByTestId("code-line").textContent).toBe(codeMonoLineOf(sent as NonNullable<typeof sent>));
  });

  it("a code prompt opens with what was asked as text above the code", () => {
    const { win } = open(C.step4);
    expect(screen.getByTestId("part-eyebrow").textContent).toBe("Step 4 · Code prompt");
    expect(screen.getByTestId("code-ask").textContent).toContain("Why does this filter ignore case?");
    const heads = [...win.querySelectorAll("[data-section-head]")].map((el) => el.textContent);
    expect(heads.slice(0, 2)).toEqual(["What did you ask?", "Code"]);
  });

  it("made code shows Changes and Resulting code, Made by, what changed, and Versions, with two copy buttons that never mix", async () => {
    const onGo = vi.fn();
    const { win } = open(C.searchV2, wdCodeTree(), onGo);
    expect(screen.getByTestId("part-eyebrow").textContent).toBe("Step 3.3 · Code · Made by Step 3");
    expect(screen.getByTestId("code-line").textContent).toBe("Changes to Search.tsx · based on Step 1 · TypeScript (TSX)");
    expect(screen.getAllByTestId("code-change-line").length).toBeGreaterThan(0);
    const heads = [...win.querySelectorAll("[data-section-head]")].map((el) => el.textContent?.replace(/\s*·.*$/, ""));
    expect(heads).toEqual(["Changes", "Made by", "Versions", "Outputs"]);
    expect(screen.getByTestId("code-changed-after").textContent).toBe("Changed by a person: Renamed the prop.");
    fireEvent.click(screen.getByText("Copy resulting code"));
    await waitFor(() => expect(written).toHaveLength(1));
    expect(written[0]).toContain("onChange");
    expect(written[0]).not.toMatch(/^[+-]/m);
    fireEvent.click(screen.getByText("Copy changes · patch"));
    await waitFor(() => expect(written).toHaveLength(2));
    expect(written[1]).toMatch(/^-export function Search\(\)/m);
    expect(written[1]).toMatch(/^\+export function Search\(\{ onChange/m);
    fireEvent.click(screen.getByTestId("code-made-by-row"));
    expect(onGo).toHaveBeenCalledWith(refTo({ kind: "node", id: C.step3 }));
    const versions = screen.getAllByTestId("code-version-row");
    expect(versions.map((row) => row.textContent)).toEqual(["Search.tsxVersion 1 · made by Step 1 · Code", "Search.tsxVersion 2 · this one · Code"]);
  });

  it("not shared shows the reason and the purpose, and has no Copy anywhere", () => {
    const tree = wdCodeTree().map((node) => (node.id === C.step4 ? { ...node, payload: { ...(node.payload as object), source: "", shared: "none", not_shared_reason: "private", purpose: "Filters tickets" } } : node));
    const { win } = open(C.step4, tree);
    expect(screen.getByTestId("code-line").textContent).toBe("Code not shared · private project");
    expect(screen.getByTestId("code-not-shared-reason").textContent).toBe("private project");
    expect(screen.getByTestId("code-purpose").textContent).toBe("Filters tickets");
    expect(win.textContent).not.toMatch(/Copy/);
  });

  it("names what was not recorded", () => {
    const tree = wdCodeTree().map((node) => (node.id === C.step4 ? { ...node, payload: { ...(node.payload as object), states: { needs: "not_recorded" } } } : node));
    open(C.step4, tree);
    expect(screen.getByTestId("code-gaps").textContent).toBe("Not recorded: what it needs");
  });
});
