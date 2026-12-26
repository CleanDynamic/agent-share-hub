// RP-07: Back closes what is open over a page one layer at a time, and never leaves the page while something is.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openLayer } from "./backLayers";

const settled = () => new Promise((done) => window.setTimeout(done, 40));
const heard = vi.fn();
const router = (event: PopStateEvent) => heard(event.state?.key ?? null);

describe("backLayers", () => {
  let start = 0;
  beforeEach(async () => {
    window.history.pushState({ key: "build", idx: 4 }, "", "/b2/iht");
    start = window.history.length;
    heard.mockClear();
    window.addEventListener("popstate", router);
    await settled();
  });
  afterEach(() => window.removeEventListener("popstate", router));

  it("gives each open layer one entry, at the same address, with the router's own state", async () => {
    const session = openLayer({ close: () => undefined });
    await settled();
    const sheet = openLayer({ close: () => undefined });
    await settled();
    expect(window.history.length).toBe(start + 2);
    expect(window.history.state).toMatchObject({ key: "build", idx: 4 });
    expect(window.location.pathname).toBe("/b2/iht");
    sheet();
    session();
    await settled();
  });

  it("closes the top one on Back, then the one under it, and the page never hears", async () => {
    const closed: string[] = [];
    openLayer({ close: () => closed.push("session") });
    await settled();
    openLayer({ close: () => closed.push("sheet") });
    await settled();
    window.history.back();
    await settled();
    expect(closed).toEqual(["sheet"]);
    window.history.back();
    await settled();
    expect(closed).toEqual(["sheet", "session"]);
    expect(heard).not.toHaveBeenCalled();
  });

  /** What the browser does with a Back that set off before a layer's entry was made: it lands on the entry under the viewer's. */
  const landUnder = () => window.dispatchEvent(new PopStateEvent("popstate", { state: { ...(window.history.state as object), backLayers: undefined } }));

  it.each([["before the question has its entry", false], ["just after", true]])("one Back closes one layer when it is pressed as a question opens over a viewer, %s", async (_when, entered) => {
    const closed: string[] = [];
    const viewer = openLayer({ close: () => closed.push("viewer") });
    await settled();
    openLayer({ close: () => closed.push("question") });
    if (entered) await settled();
    landUnder();
    await settled();
    expect(closed).toEqual(["question"]);
    // The viewer has an entry again, so the next Back is for it.
    expect((window.history.state as { backLayers?: { layers: number } }).backLayers?.layers).toBe(1);
    viewer();
    await settled();
  });

  it("takes its entry away when it closes another way, so the next Back leaves the page", async () => {
    const close = vi.fn();
    const done = openLayer({ close });
    await settled();
    done();
    await settled();
    expect((window.history.state as { backLayers?: unknown }).backLayers).toBeUndefined();
    expect(heard).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    window.history.back();
    await settled();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("keeps one entry when one layer takes another's place", async () => {
    const step = openLayer({ close: () => undefined });
    await settled();
    const length = window.history.length;
    step();
    const session = openLayer({ close: () => undefined });
    await settled();
    expect(window.history.length).toBe(length);
    session();
    await settled();
  });

  it("leaves a page alone that a link inside a layer went to, and Back comes to the page under it once", async () => {
    const done = openLayer({ close: () => undefined });
    await settled();
    window.history.pushState({ key: "profile", idx: 5 }, "", "/u/amara");
    done();
    await settled();
    expect(window.location.pathname).toBe("/u/amara");
    window.history.back();
    await settled();
    expect(window.location.pathname).toBe("/b2/iht");
    expect(heard).toHaveBeenCalledTimes(1);
    // The layer's own entry is not one more Back to press.
    expect((window.history.state as { backLayers?: unknown }).backLayers).toBeUndefined();
  });
});
