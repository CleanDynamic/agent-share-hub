// SW-03 P4: the Δ lines speak in group numbers; the Library's edited note reads the whole group.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { statusOf, type StampRow } from "@/lib/library/sourceVersions";

import { serialiseChangeSet, type ChangeSet } from "./rebuild";

const empty: ChangeSet = { added: [], removed: [], changed: [], outcome_changed: false, title_changed: false, cover_changed: false, events_added: 0, header: [] };
const places = { draft: { p2: "2", d2: "2.3", n2: "2.4", c3: "2.2" }, source: { s2: "2", sd: "2.2", sx: "2.4" }, moved: [{ node_id: "c3", from: "3.2", to: "2" }] };

describe("the Δ lines in group numbers", () => {
  it("names an edited, an added, a taken-out and a moved tile by their numbers", () => {
    const lines = serialiseChangeSet({
      ...empty,
      places,
      changed: [
        { node_id: "d2", source_node_id: "sd", type: "dataset", type_label: "Dataset", title: "tickets.csv", fields: [{ key: "text", label: "Text", before: "a", after: "b" }] },
        { node_id: "c3", source_node_id: "sc", type: "code", type_label: "Code", title: "Trace", fields: [{ key: "text", label: "Text", before: "a", after: "b" }] },
      ],
      added: [{ node_id: "n2", type: "document", type_label: "File", title: "shot.png" }],
      removed: [{ node_id: "sx", type: "code", type_label: "Code", title: "Old" }],
    }).map((line) => line.text);
    expect(lines).toEqual(["Changed Step 2.3 tickets.csv", "Moved Step 3.2 to Step 2", "Added a tile to Step 2", "Took a tile out of Step 2"]);
  });

  it("a change set made before SW-03 reads as before", () => {
    const lines = serialiseChangeSet({ ...empty, changed: [{ node_id: "d2", source_node_id: "sd", type: "dataset", type_label: "Dataset", title: "tickets.csv", fields: [{ key: "text", label: "Text", before: "a", after: "b" }] }] });
    expect(lines.map((line) => line.text)).toEqual(["Changed the dataset 'tickets.csv'"]);
  });
});

describe("the Library's edited note for a group", () => {
  const stamp = (id: string, parent: string | null, at: string): StampRow => ({ id, build_id: "b", parent_id: parent, type: "prompt", updated_at: at, session: null, import_session: null });
  const saved = "2026-11-01T00:00:00Z";
  const snapshot = { role: "instruction", children: [{ id: "d" }, { id: "c" }] };
  const item = (ref: string) => ({ kind: "step" as const, ref, buildId: "b", sourceVersion: saved, snapshot });

  it("a saved step reads Edited when a tile of its group is edited, added or taken out", () => {
    expect(statusOf(item("p"), [stamp("p", null, saved), stamp("d", "p", saved), stamp("c", "p", saved)], true).state).toBe("same");
    expect(statusOf(item("p"), [stamp("p", null, saved), stamp("d", "p", "2026-11-02T00:00:00Z"), stamp("c", "p", saved)], true).state).toBe("edited");
    expect(statusOf(item("p"), [stamp("p", null, saved), stamp("d", "p", saved), stamp("c", "p", saved), stamp("n", "p", "2026-11-03T00:00:00Z")], true).state).toBe("edited");
    expect(statusOf(item("p"), [stamp("p", null, saved), stamp("d", "p", saved)], true).state).toBe("edited");
  });

  it("a saved tile inside a step reads Edited only when that tile changes", () => {
    const tile = { kind: "step" as const, ref: "d", buildId: "b", sourceVersion: saved };
    expect(statusOf(tile, [stamp("p", null, "2026-11-02T00:00:00Z"), stamp("d", "p", saved)], true).state).toBe("same");
    expect(statusOf(tile, [stamp("p", null, saved), stamp("d", "p", "2026-11-02T00:00:00Z")], true).state).toBe("edited");
  });
});

import { groupedTree } from "@/dev/fixtures/grouped";
import { groupPlacesOf } from "./rebuild";
import type { NodeTree } from "./types";

describe("groupPlacesOf", () => {
  it("numbers both sides and finds a tile moved from one step's group to another", () => {
    const clone = (tree: NodeTree[]): NodeTree[] => JSON.parse(JSON.stringify(tree));
    const draft = clone(groupedTree);
    const g8 = draft.find((node) => node.id === "g8")!;
    const trace = g8.children.pop()!;
    draft.find((node) => node.id === "g1")!.children.push({ ...trace, parent_id: "g1", position: 3 });
    const same = new Map(groupedTree.flatMap(function ids(node: NodeTree): [string, string][] { return [[node.id, node.id], ...node.children.flatMap(ids)]; }));
    const places = groupPlacesOf(groupedTree, draft, same);
    expect(places.source.g9).toBe("2.2");
    expect(places.draft.g9).toBe("1.4");
    expect(places.moved).toEqual([{ node_id: "g9", from: "2.2", to: "1" }]);
  });
});
