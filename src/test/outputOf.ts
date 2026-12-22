// TR-02: a step's output for a test that draws one: a made file, read as the build reads it, with the number the test asks for.

import { buildSteps } from "@/lib/build/graph";
import type { GroupOutput } from "@/lib/build/stepGroups";
import type { NodeTree } from "@/lib/build/types";

const row = (id: string, position: number, type: string, payload: Record<string, unknown>): NodeTree =>
  ({ id, build_id: "b", parent_id: null, position, type, title: null, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children: [] }) as unknown as NodeTree;

export function outputOf(id: string, number: string, name: string): GroupOutput {
  const [maker] = buildSteps([row("maker", 1, "prompt", { text: "Make it" }), row(id, 2, "document", { title: name, made_by: "maker" })]);
  const piece = maker.made?.[0];
  if (!piece) throw new Error("no output");
  return { id, number, name, piece: { ...piece, number } };
}
