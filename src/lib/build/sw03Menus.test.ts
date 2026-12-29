// SW-03 P3: Copy for a group, the export in the page's numbers, the piece menu's "Open Step 2", addresses of a tile inside a step.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedBuild, groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { PIECE_MENU_COPY, pieceMenuExtras, pieceMenuItems } from "@/components/build/pieceMenuModel";
import { groupOfTile } from "@/pages/site/build/BuildSteps";

import { copyTogether } from "./copyTogether";
import { toMarkdown, toPortable } from "./portable";
import { readerSteps } from "./readerSteps";
import type { Build, BuildRecord } from "./types";

const record = { build: { id: "router", slug: "router", title: "Router", outcome: null, making: groupedMaking } as unknown as Build, tree: groupedTree, tray: [], events: [], nodeTypes: [] } as BuildRecord;

describe("Copy a group", () => {
  it("copies the prompt, then each tile sent with it in order under its kind", () => {
    const { steps } = groupedBuild();
    const text = copyTogether(steps[0]);
    const prompt = text.indexOf(steps[0].text.slice(0, 20));
    const dataset = text.indexOf("Dataset · tickets.csv");
    const repo = text.indexOf("GitHub repository · https://github.com/owner/support-bot");
    expect(prompt).toBeGreaterThanOrEqual(0);
    expect(dataset).toBeGreaterThan(prompt);
    expect(repo).toBeGreaterThan(dataset);
  });
});

describe("the export uses the page's numbers", () => {
  const portable = toPortable(record, { exportedAt: new Date("2026-12-01T00:00:00Z") });
  const flat = (nodes: typeof portable.nodes): typeof portable.nodes => nodes.flatMap((node) => [node, ...flat(node.children)]);

  it("keeps each path and adds the page's number beside it", () => {
    const dataset = flat(portable.nodes).find((node) => node.title === "tickets.csv");
    expect(dataset?.path).toBe("1.1");
    expect(dataset?.step).toBe("Step 1.1");
    expect(flat(portable.nodes).find((node) => node.title === "Plan the ticket router")?.step).toBe("Step 1");
  });

  it("labels the markdown's pieces Step 1.1, the piece the page calls Step 1.1", () => {
    const markdown = toMarkdown(portable);
    expect(markdown).toContain("Step 1.1 · tickets.csv");
    expect(markdown).toContain("Step 1 · Plan the ticket router");
    expect(markdown).not.toContain("1.1. tickets.csv");
  });
});

describe("the piece menu on a tile inside a step", () => {
  it("keeps its items (CN-03: Discuss in a space and Watch among them; RE-13: Use with my AI) and adds Open Step 2 after them", () => {
    expect(pieceMenuItems("step", false)).toEqual(["copy", "copyLink", "makeUse", "comment", "suggest", "discuss", "addToDraft", "save", "watch", "rebuild"]);
    expect(pieceMenuExtras("step", { inStep: true })).toEqual(["openStep"]);
    expect(pieceMenuExtras("step", { inPost: true, inStep: true })).toEqual(["showReplies", "openStep"]);
    expect(pieceMenuExtras("session", { inStep: true })).toEqual([]);
    expect(PIECE_MENU_COPY.openStep("2")).toBe("Open Step 2");
  });
});

describe("addresses of a tile inside a step", () => {
  const steps = readerSteps(groupedTree, groupedMaking);
  it("an instruction is its own; an inner tile's is its group's", () => {
    expect(groupOfTile(steps, "g1")).toBeNull();
    expect(groupOfTile(steps, "g2")).toBe("g1");
    expect(groupOfTile(steps, "g9")).toBe("g8");
  });
});
