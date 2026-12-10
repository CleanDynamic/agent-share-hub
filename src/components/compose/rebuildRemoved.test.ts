// SW-11a: the line that names the steps a rebuild no longer has, read by the anatomy panel and the current composer's List.
import { describe, expect, it } from "vitest";

import type { NodeRef } from "@/lib/build";

import { removedLine } from "./rebuildRemoved";

const ref = (title: string | null): NodeRef => ({ node_id: title ?? "x", title, type_label: "Prompt" }) as NodeRef;

describe("removedLine", () => {
  it("names one step, then the first and how many more", () => {
    expect(removedLine([ref("Draft the reply")])).toBe("1 step removed: Draft the reply");
    expect(removedLine([ref("Draft the reply"), ref("a"), ref(null)])).toBe("3 steps removed: Draft the reply, and 2 more");
    expect(removedLine([ref(null)])).toBe("1 step removed: Untitled prompt");
  });
});
