// MS-08b — lines in the editor: no line ever ends at nothing; while something moves its lines are hidden and the rest are
// quiet; on release every line is back, at full strength, routed for the layout drawn.

import { cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { drawEditor, drawnSlots, dragBox, expectLinesEndAtDrawnTiles, setUpEditorTests } from "./mapEditorTestSupport";

beforeEach(setUpEditorTests);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const S1 = "m-box-typed-s1";

describe("no line ever ends at nothing", () => {
  it("lifting S1 on the support inbox leaves no line ending where S1 was", () => {
    const map = drawEditor();
    const s1 = map.rect(S1);
    // Lifted, with nowhere to be yet: S1's place is drawn empty.
    dragBox(map, S1, { x: s1.x + 40, y: s1.y + 60 });
    expect(screen.getByTestId("map-lifted")).toBeTruthy();
    expectLinesEndAtDrawnTiles(drawnSlots(map.editor.geometry as NonNullable<typeof map.editor.geometry>));
  });
});
