// SW-02 P5: a comment on a tile inside a step names it by its number in the step, "on Step 1.2".

import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { groupedMaking, groupedTree } from "@/dev/fixtures/grouped";
import { readerSteps } from "@/lib/build/readerSteps";
import { placeLabel } from "@/lib/social/work";

import { buildPieceDirectory } from "./commentPieces";

describe("the piece directory (SW-02)", () => {
  it("names a tile sent with Step 1 as Step 1.2, and Step 1 as Step 1", () => {
    const directory = buildPieceDirectory({ steps: readerSteps(groupedTree, groupedMaking), groups: [], making: groupedMaking, build: { id: "b", title: "Router", slug: null } });
    expect(directory.get({ kind: "step", id: "g2" })?.name).toBe("Step 1.2");
    expect(placeLabel(directory.get({ kind: "step", id: "g3" })?.name)).toBe("on Step 1.3");
    expect(directory.get({ kind: "step", id: "g1" })?.name).toBe("Step 1");
  });
});
