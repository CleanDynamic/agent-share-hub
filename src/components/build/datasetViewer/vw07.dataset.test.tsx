// VW-07: the dataset viewer on the example build. Its way in, the table, the panel, Download and Copy, and the phone.
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emptyCounts } from "@/lib/social/work";
import { N } from "../../../../e2e/build-page/build";

import { cardOf, current, itemIn, openList, openSessions } from "../pieceViewer/testing";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isLoggedIn: true, user: { id: "a-reader" } }) }));
vi.mock("@/lib/theme/motion", async (original) => ({ ...(await original<typeof import("@/lib/theme/motion")>()), prefersReducedMotion: () => true }));
vi.mock("@/hooks/useSavedPieces", () => ({ useSavedPieces: () => ({ isSaved: () => false, toggle: () => undefined }) }));
vi.mock("@/hooks/useBuildComments", async (original) => ({
  ...(await original<typeof import("@/hooks/useBuildComments")>()),
  useCommentPages: () => ({ data: { pages: [{ rows: [], workAvailable: true }] }, isPending: false, isLoading: false, isError: false, hasNextPage: false }),
  usePartCommentCounts: () => ({ data: emptyCounts() }),
}));
const clip = vi.hoisted(() => ({ copyText: vi.fn(async (_: string) => true), saveText: vi.fn() }));
vi.mock("@/lib/connect/copyText", () => ({ copyText: clip.copyText }));
vi.mock("@/lib/saveText", async (original) => ({ ...(await original<typeof import("@/lib/saveText")>()), saveText: clip.saveText }));

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  vi.clearAllMocks();
});
afterEach(async () => {
  cleanup();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

async function open(how: Parameters<typeof openList>[0] = {}) {
  openList(how);
  openSessions();
  fireEvent.click(cardOf(N[4]));
  const viewer = await screen.findByTestId("dataset-viewer");
  expect(current(viewer).dataset.itemId).toBe(N[4]);
  return viewer;
}
const panelOf = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const labels = (el: HTMLElement) => [...el.querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label"));

describe("the table", () => {
  it("has the columns as headers, the rows numbered, and numbers aligned with separators", async () => {
    const item = within(itemIn(await open()));
    const header = item.getByRole("columnheader", { name: "residence_gbp" });
    expect(header.style.textAlign).toBe("right");
    expect(item.getByRole("columnheader", { name: "client_ref" }).style.textAlign).toBe("left");
    const cell = item.getByRole("cell", { name: "2,850,000" });
    expect([cell.style.textAlign, cell.style.whiteSpace]).toEqual(["right", "pre"]);
    expect(item.getAllByRole("rowheader")[0].textContent).toBe("1");
  });
});

describe("the ways in", () => {
  it("closing gives focus back to the dataset", async () => {
    const viewer = await open();
    fireEvent.keyDown(viewer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("dataset-viewer")).toBeNull());
    expect(cardOf(N[4]).contains(document.activeElement)).toBe(true);
  });
  it("Enter opens it too", async () => {
    openList();
    openSessions();
    fireEvent.keyDown(cardOf(N[4]), { key: "Enter" });
    expect(await screen.findByTestId("dataset-viewer")).toBeTruthy();
  });
  it("a dataset whose rows were kept back opens nothing", async () => {
    openList({ change: { [N[4]]: { sample_public: false } } });
    openSessions();
    fireEvent.click(cardOf(N[4]));
    await new Promise((done) => setTimeout(done, 300));
    expect(screen.queryByTestId("dataset-viewer")).toBeNull();
  });
});

describe("the panel", () => {
  it("says where it was used, what it is, and its source, terms and use", async () => {
    const panel = panelOf(await open());
    expect(panel.textContent).toMatch(/\d+\.\dSent with Step \d+/);
    expect(within(panel).getAllByText("Client estates (hypothetical)")).toHaveLength(1);
    expect(panel.textContent).toContain("CSV · 240 rows · 12 columns");
    expect([...panel.querySelectorAll("dl > div")].map((row) => row.textContent)).toEqual(["SourceSynthetic, written for this build", "TermsInternal", "UseTesting"]);
    expect(labels(panel)).toEqual(["Download", "Copy", "Save", "Share"]);
    expect(within(panel).getByRole("textbox", { name: /^Comment on Step [\d.]+$/ })).toBeTruthy();
  });
  it("leaves out a fact it does not have", async () => {
    const panel = panelOf(await open({ change: { [N[4]]: { licence: null, terms: null, format: null } } }));
    expect([...panel.querySelectorAll("dl > div")].map((row) => row.textContent)).toEqual(["SourceSynthetic, written for this build", "UseTesting"]);
    expect(panel.textContent).toContain("240 rows · 12 columns");
  });
  it("Download and Copy give the sample as it is stored", async () => {
    const panel = panelOf(await open());
    fireEvent.click(within(panel).getByRole("button", { name: "Download" }));
    const [text, name] = clip.saveText.mock.calls[0];
    expect(name).toBe("client-estates-hypothetical-sample.csv");
    expect(text).toMatch(/^client_ref,age,.*\nC-0147,78,widowed,2850000,/);
    fireEvent.click(within(panel).getByRole("button", { name: "Copy" }));
    expect(clip.copyText).toHaveBeenCalledWith(text);
  });
});

describe("the phone", () => {
  it("has the four pills, and names the step in the box", async () => {
    const viewer = await open({ px: 390 });
    expect(labels(itemIn(viewer))).toEqual(["Comment", "Download", "Copy", "Save"]);
    expect(within(itemIn(viewer)).getByRole("textbox", { name: /^Comment on Step/ })).toBeTruthy();
  });
});
