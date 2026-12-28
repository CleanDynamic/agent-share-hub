// VW-05: the code viewer on the example build. Its way in, the files as tabs, the change and its marks, Copy, code that is not shared, and the panel.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyCounts } from "@/lib/social/work";
import { N } from "../../../../e2e/build-page/build";
import { ENGINE_NOW, viewerNodes } from "../../../../e2e/viewers/fixture-viewers";

import { cardOf, current, itemIn, keys, mediaRows, openList, openSessions, treeOf, viewOf } from "../pieceViewer/testing";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
const saves = vi.hoisted(() => ({ toggle: vi.fn() }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: saves.toggle }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: [], workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: emptyCounts() }),
}));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast, Toaster: () => null }));
vi.mock("@/lib/build/media", async (original) => ({ ...(await original<typeof import("@/lib/build/media")>()), getMediaForBuild: async () => mediaRows }));
const clip = vi.hoisted(() => ({ copyText: vi.fn(async (_: string) => true), saveText: vi.fn() }));
vi.mock("@/lib/connect/copyText", () => ({ copyText: clip.copyText }));
vi.mock("@/lib/saveText", async (original) => ({ ...(await original<typeof import("@/lib/saveText")>()), saveText: clip.saveText }));

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  vi.clearAllMocks();
});
afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

async function open(id: string = ENGINE_NOW, how: Parameters<typeof openList>[0] = {}) {
  openList(how);
  openSessions();
  fireEvent.click(cardOf(id));
  const viewer = await screen.findByTestId("code-viewer");
  expect(current(viewer).dataset.itemId).toBe(id);
  return viewer;
}
const panel = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const at = (id: string) => viewOf(treeOf()).steps.find((entry) => entry.step.id === id)!.step.number;
const engine = String(viewerNodes.find((node) => node.id === ENGINE_NOW)!.payload.source);
const labels = (el: HTMLElement) => [...el.querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label") ?? button.textContent);

describe("the files", () => {
  it("are tabs in step order; a tab, its arrows and the viewer's keys all move between them", async () => {
    const viewer = await open();
    const tabs = () => within(itemIn(viewer)).getAllByRole("tab");
    expect(tabs().map((tab) => tab.getAttribute("aria-label"))).toEqual(["src/engine/iht.ts", "tests/edge-cases.test.ts", "src/engine/gifts.ts"]);
    expect(tabs().map((tab) => tab.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
    fireEvent.click(tabs()[2]);
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(N[16]));
    await waitFor(() => expect(document.activeElement).toBe(tabs()[2]));
    fireEvent.keyDown(tabs()[2], { key: "ArrowLeft" });
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(N[14]));
    keys(viewer, "ArrowLeft");
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(ENGINE_NOW));
  });
});

describe("the change", () => {
  it("is named with both steps and its counts, and marks the lines it added and took out", async () => {
    const item = itemIn(await open());
    expect(item.querySelector("[data-code-head]")!.textContent).toBe(`Changed by Step ${at(N[13])} against the version Step ${at(N[9])} made · +2 −2`);
    expect(item.querySelectorAll("[data-code-row=add]")).toHaveLength(2);
    expect(item.querySelectorAll("[data-code-row=remove]")).toHaveLength(2);
    expect(item.querySelector("[data-code-row=add]")!.textContent).toContain("Added: ");
  });
  it("is not there for a file with no earlier version: it says how long it is", async () => {
    const item = itemIn(await open(N[16]));
    expect(item.querySelector("[data-code-head]")!.textContent).toMatch(/^\d+ lines$/);
    expect(item.querySelector("[data-code-row=add], [data-code-row=remove]")).toBeNull();
  });
});

describe("Copy", () => {
  it("copies the file as it is now, without the lines taken out, and says Copied", async () => {
    const item = itemIn(await open());
    fireEvent.click(within(item).getByRole("button", { name: "Copy" }));
    expect(await within(item).findByRole("button", { name: "Copied" })).toBeTruthy();
    expect(clip.copyText).toHaveBeenCalledWith(engine);
  });
});

describe("code that is not shared", () => {
  it("says so and why, and has no lines, no Copy and no Download", async () => {
    const viewer = await open(N[16], { change: { [N[16]]: { shared: "none", purpose: "Works out taper relief", source: "SECRET LINES" } } });
    expect(itemIn(viewer).textContent).toContain("Code not shared");
    expect(itemIn(viewer).textContent).toContain("Works out taper relief");
    expect(viewer.textContent).not.toContain("SECRET LINES");
    expect(labels(panel(viewer))).toEqual(["Save", "Share"]);
    expect(within(itemIn(viewer)).queryByRole("button", { name: "Copy" })).toBeNull();
  });
});

describe("the panel and the phone's block", () => {
  it("name the step and session, the path, the language and the steps that made, changed and use it", async () => {
    const viewer = await open();
    expect(panel(viewer).querySelector("[data-viewer-context]")!.textContent).toMatch(new RegExp(`Step ${at(N[13])} · Session \\d+ · Cursor$`));
    expect(panel(viewer).querySelector("[data-viewer-meta]")!.textContent).toMatch(/^TypeScript · \d+ lines · \+2 −2$/);
    const rows = [...panel(viewer).querySelectorAll("[data-viewer-rows] dt")].map((row) => row.textContent);
    expect(rows.slice(0, 2)).toEqual(["Made by", "Changed by"]);
    expect(labels(panel(viewer))).toEqual(["Copy", "Download", "Save", "Share"]);
    fireEvent.click(within(panel(viewer)).getByRole("button", { name: "Download" }));
    expect(clip.saveText).toHaveBeenCalledWith(engine, "iht.ts", "application/octet-stream");
  });
  it("opens a step its rows name", async () => {
    const viewer = await open();
    fireEvent.click(within(panel(viewer).querySelector<HTMLElement>("[data-viewer-rows]")!).getAllByRole("button")[0]);
    expect(current(await screen.findByTestId("step-viewer")).dataset.stepId).toBe(N[9]);
  });
  it("on the phone has Comment, Copy, Download and Save, and the file's own name on its tab", async () => {
    const item = itemIn(await open(ENGINE_NOW, { px: 390 }));
    expect(labels(item)).toEqual(["Comment", "Copy", "Download", "Save"]);
    expect(within(item).getAllByRole("tab")[0].textContent).toBe("iht.ts");
  });
});
