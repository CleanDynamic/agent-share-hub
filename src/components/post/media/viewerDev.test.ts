import { describe, expect, it } from "vitest";

import { viewerDevOf } from "./viewerDev";

describe("viewerDevOf", () => {
  it("reads the layout and the item", () => {
    expect(viewerDevOf("?viewer=phone&at=3")).toEqual({ layout: "phone", at: 3 });
    expect(viewerDevOf("?viewer=desktop")).toEqual({ layout: "desktop", at: 0 });
  });

  it("asks for nothing without a layout it knows", () => {
    expect(viewerDevOf("")).toBeNull();
    expect(viewerDevOf("?viewer=tablet&at=1")).toBeNull();
    expect(viewerDevOf("?at=2")).toBeNull();
  });

  it("opens on the first item when the index is not a number from 0", () => {
    expect(viewerDevOf("?viewer=phone&at=-2")).toEqual({ layout: "phone", at: 0 });
    expect(viewerDevOf("?viewer=phone&at=two")).toEqual({ layout: "phone", at: 0 });
  });
});
