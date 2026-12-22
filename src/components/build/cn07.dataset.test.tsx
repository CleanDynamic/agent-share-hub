/* CN-07: a dataset's tile says how many other builds hold it, and goes to Builds filtered by it. */

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { datasetRefsOf } from "@/lib/build/gallery";
import { galleryHref, parseGalleryParams } from "@/lib/build/galleryParams";
import { datasetOf } from "@/lib/build/sourceTiles";
import type { Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";
import { activeChips, listParamsOf, withoutChip } from "@/pages/site/builds/buildsModel";

import { BuildConnectionsProvider } from "./BuildConnections";
import { DatasetTileBody } from "./tileBodies";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const step = { id: "d1", kind: "dataset", dataset: datasetOf({ description: "Tickets", format: "CSV", record_count: 240, columns: ["a", "b"] }) } as unknown as Step;
const draw = (datasetIn?: ReadonlyMap<string, { count: number; to: string }>) =>
  render(
    <MemoryRouter>
      <BuildConnectionsProvider value={{ save: null, usedIn: new Map(), datasetIn }}>
        <DatasetTileBody step={step} />
      </BuildConnectionsProvider>
    </MemoryRouter>,
  );

describe("CN-07: a dataset used in other builds", () => {
  it("ends the structure line with the count, a link to the filtered Builds", () => {
    draw(new Map([["d1", { count: 3, to: galleryHref({ dataset: A }) }]]));
    expect(screen.getByTestId("dataset-structure").textContent).toMatch(/fields · in 3 other builds$/);
    expect(screen.getByRole("link", { name: "in 3 other builds" }).getAttribute("href")).toBe(`/builds?dataset=${A}`);
  });

  it("says one in the singular, and nothing at zero", () => {
    const { unmount } = draw(new Map([["d1", { count: 1, to: "/builds" }]]));
    expect(screen.getByRole("link").textContent).toBe("in 1 other build");
    unmount();
    draw();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("stands for the dataset it was copied from; anything that is not an id is not asked about", () => {
    const node = (id: string, from?: string, children: NodeTree[] = []) => ({ id, type: "dataset", source_ref: from ? { node_id: from } : null, children }) as unknown as NodeTree;
    expect(datasetRefsOf([node(A), node(B, A), node("x", "a),status.eq.draft")])).toEqual([{ id: A, dataset: A }, { id: B, dataset: A }, { id: "x", dataset: "x" }]);
  });

  it("is a filter of Builds: in the address, on the list, as a chip that comes off", () => {
    const params = parseGalleryParams(new URLSearchParams(`dataset=${A}`));
    expect(listParamsOf(params).dataset).toBe(A);
    expect(activeChips(params, "tickets.csv")).toEqual([{ key: "dataset", name: "Dataset", value: "tickets.csv" }]);
    expect(galleryHref(withoutChip(params, "dataset"))).toBe("/builds");
    expect(parseGalleryParams(new URLSearchParams("dataset=nope")).dataset).toBeUndefined();
  });
});
