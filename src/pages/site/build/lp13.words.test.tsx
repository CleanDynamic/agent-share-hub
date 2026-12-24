// LP-13: the words the series put on a page. None is from the reference's Out list, and what was set up is never called recorded.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { GROUP_COPY_WINDOW_COPY } from "@/components/build/GroupCopyWindow";
import { GROUP_WINDOW_COPY } from "@/components/build/GroupWindow";
import { GROUP_COPY_COPY } from "@/lib/build/groupCopy";
import { GROUP_TASKS_COPY } from "@/lib/build/groupTasks";
import { JOIN_COPY } from "@/lib/build/joins";
import { LINK_GROUP_COPY } from "@/lib/build/linkGroups";
import { PROPOSAL_COPY } from "@/lib/build/linkProposals";
import { MAP_GROUP_COPY } from "@/lib/build/mapGroups";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import type { BuildNode } from "@/lib/build/types";
import { LINK_MAKING_COPY } from "@/pages/site/compose/linkMakingCopy";
import { PROPOSAL_PANEL_COPY } from "@/pages/site/compose/ProposalPanel";

import { StepsList } from "./BuildSteps";
import type { BuildStepsView } from "./buildModel";
import { readerViewOf } from "./readerView";

/** The reference README's Out list (`design/reference/loops/README.md`, Words). */
const OUT = /\b(swarms?|synthesi[sz]ers?|orchestrators?|runs?|traces?|spans?|workers?|strong(er|est)?|cheap(er|est)?|savings?)\b/i;

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as BuildNode[];
const FIRST = rows.find((row) => row.title === "Make every schema error name the file and the line")?.id as string;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, onchange: null, addListener: () => undefined, removeListener: () => undefined, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false }));
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = () => {
  const reader = readerViewOf({ making: build.making as unknown as Making as never }, nestNodes(rows), new Map())!;
  const view = { ...reader, tree: nestNodes(rows), groups: reader.map.groups ?? [], onCopy: async () => true, credit: { build: "Typed config", by: "maya" }, focus: { id: FIRST, n: 1 } } as unknown as BuildStepsView;
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><StepsList view={view} phone={false} announce={() => undefined} /></MemoryRouter></QueryClientProvider>);
};

/** Everything a reader is told in a box: its words, one text at a time, and the names its controls have. A file's own text is data. */
const toldIn = (box: Element): string[] => {
  const words: string[] = [];
  const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) if (!node.parentElement?.closest("pre, code, style")) words.push(node.textContent ?? "");
  return [...words, ...[box, ...box.querySelectorAll("[aria-label], [title], [placeholder]")].flatMap((one) => ["aria-label", "title", "placeholder"].map((name) => one.getAttribute(name) ?? ""))];
};
const outIn = (words: readonly string[]) => [...new Set(words.filter((one) => OUT.test(one)))];

/** Every string in a copy object, with a count or a name put into the ones that take one. */
const stringsOf = (value: unknown): string[] => {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (typeof value === "function") {
    for (const args of [[2, 2, 2], ["Name", "Name", "Name"], [["Name", "Name"], 2]]) {
      try {
        const said = (value as (...a: unknown[]) => unknown)(...args);
        if (said) return stringsOf(said);
      } catch {
        /* The next kind of argument. */
      }
    }
    return [];
  }
  return value && typeof value === "object" ? Object.values(value).flatMap(stringsOf) : [];
};

describe("LP-13: the words", () => {
  it.each(Object.entries({ LINK_GROUP_COPY, GROUP_WINDOW_COPY, GROUP_COPY_COPY, GROUP_COPY_WINDOW_COPY, GROUP_TASKS_COPY, JOIN_COPY, PROPOSAL_COPY, PROPOSAL_PANEL_COPY, MAP_GROUP_COPY, LINK_MAKING_COPY }))("%s uses none from the Out list, and no em dash", (_name, copy) => {
    const said = stringsOf(copy);
    expect(said.length).toBeGreaterThan(0);
    expect(outIn(said)).toEqual([]);
    expect(said.filter((one) => one.includes("—"))).toEqual([]);
  });

  it("the groups on the page and each of their windows use none", async () => {
    show();
    await screen.findByRole("button", { name: "Open loop: Reviews repeat" });
    const groups = [...document.querySelectorAll('[data-testid="link-group"], [data-testid="started-group"], [data-testid="delegated-run"], [data-testid="folded-turns"]')];
    expect(groups.length).toBeGreaterThanOrEqual(2);
    expect(outIn(groups.flatMap(toldIn))).toEqual([]);
    const names = screen.getAllByRole("button", { name: /^(Open (group|loop)|Copy the [^:]+): / }).map((one) => one.getAttribute("aria-label") as string);
    expect(names.length).toBeGreaterThanOrEqual(4);
    for (const name of names) {
      fireEvent.click(screen.getAllByRole("button", { name })[0]);
      const dialog = await screen.findByRole("dialog");
      expect(outIn(toldIn(dialog)), name).toEqual([]);
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
  });

  it("the Map's groups use none, and say set up or recorded as the List does", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Map" }));
    await waitFor(() => expect(document.querySelectorAll("[data-map-group]")).toHaveLength(4));
    const groups = [...document.querySelectorAll<HTMLElement>("[data-map-group]")];
    expect(outIn(groups.flatMap(toldIn))).toEqual([]);
    const links = (build.making as unknown as { links: { id: string; intent: string }[] }).links;
    for (const group of groups) {
      const link = links.find((one) => one.id === group.dataset.mapGroup);
      const said = group.textContent ?? "";
      expect([/Set up/.test(said), /Recorded/.test(said)], said).toEqual(link?.intent === "set_up" ? [true, false] : [false, true]);
    }
  });
});
