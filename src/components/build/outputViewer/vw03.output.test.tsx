// VW-03: the output viewer on the example build. Its way in from the List, each kind on its stage, what an artifact is let do and what
// happens where it can't run, the panel, and a comment's output.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OutputView } from "@/components/social/CommentWork";
import { ARTIFACT_MESSAGE } from "@/lib/build/artifactFrame";
import type { BuildComment } from "@/lib/social/types";
import { emptyCounts } from "@/lib/social/work";
import { N } from "../../../../e2e/build-page/build";
import { OUTPUTS, type OutputKey } from "../../../../e2e/viewers/fixture-viewers";

import { actionsIn, cardOf, current, itemIn, keys, mediaRows, openList, openSessions, treeOf, viewOf } from "../pieceViewer/testing";
import { Providers, source, width } from "../stepViewer/testing";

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
const files = vi.hoisted(() => ({ words: vi.fn(), sign: vi.fn(), wave: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/build/outputSource", async (original) => ({ ...(await original<typeof import("@/lib/build/outputSource")>()), readOutputWords: files.words, signOutput: files.sign, readWave: files.wave, downloadOutput: files.download }));
vi.mock("@/lib/openbuilds/media", async (original) => ({ ...(await original<typeof import("@/lib/openbuilds/media")>()), signEntryMedia: async (rows: { path: string }[]) => new Map(rows.map((row) => [row.path, `https://storage.example/${row.path}`])) }));
const reading = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("@/components/build/useBuildReader", () => ({ useBuildReader: () => reading.value }));
const PAGE = "https://frame.example/";

beforeEach(() => {
  Element.prototype.scrollIntoView = () => undefined;
  vi.clearAllMocks();
  reading.value = { state: "loading" };
  files.words.mockImplementation(async (at: { path: string }) => ({ text: at.path.endsWith(".md") ? "# The rules\n\n| Rule | Figure |\n| --- | --- |\n| Nil-rate band | 325,000 |\n\n<script>alert(1)</script>" : "<h1>The desk</h1>", secret: false }));
  files.sign.mockImplementation(async (at: { path: string }) => `https://storage.example/${at.path}`);
  files.wave.mockImplementation(async () => Array.from({ length: 180 }, (_, i) => (i % 10) / 10));
  files.download.mockResolvedValue(undefined);
});
afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  await new Promise((done) => setTimeout(done, 0));
  delete (window as { matchMedia?: unknown }).matchMedia;
});

async function open(key: OutputKey | string, how: Parameters<typeof openList>[0] = {}) {
  openList(how);
  openSessions();
  const id = key in OUTPUTS ? OUTPUTS[key as OutputKey].node : key;
  fireEvent.click(cardOf(id));
  const viewer = await screen.findByTestId("output-viewer");
  expect(current(viewer).dataset.itemId).toBe(id);
  return viewer;
}
const panel = (viewer: HTMLElement) => viewer.querySelector<HTMLElement>("[data-viewer-panel]")!;
const frameIn = (viewer: HTMLElement) => itemIn(viewer).querySelector("iframe");

describe("the way in", () => {
  it("opens on the file pressed, moves through the rest in step order and gives focus back", async () => {
    const viewer = await open("text");
    expect(within(viewer).getByText("1 / 7")).toBeTruthy();
    keys(viewer, "ArrowRight");
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(N[7]));
    keys(viewer, "ArrowRight");
    await waitFor(() => expect(current(viewer).dataset.itemId).toBe(OUTPUTS.html.node));
    fireEvent.keyDown(viewer, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("output-viewer")).toBeNull());
    await waitFor(() => expect(cardOf(OUTPUTS.text.node).contains(document.activeElement)).toBe(true));
  });
});

describe("the stages", () => {
  it("draws a markdown file's blocks, and its HTML as words", async () => {
    const item = itemIn(await open("text"));
    expect(await within(item).findByRole("heading", { name: "The rules" })).toBeTruthy();
    expect(within(item).getByRole("cell", { name: "325,000" })).toBeTruthy();
    expect(item.textContent).toContain("<script>alert(1)</script>");
    expect(item.querySelector("script")).toBeNull();
  });
  it("shows a picture, and a document's page with its number", async () => {
    const viewer = await open("picture");
    await waitFor(() => expect(itemIn(viewer).querySelector("img")?.getAttribute("src")).toContain("waterfall-style-3.png"));
    keys(viewer, "ArrowRight");
    await waitFor(() => expect(itemIn(viewer).querySelector("img")?.getAttribute("src")).toContain("letter/page-1.png"));
    expect(within(itemIn(viewer)).getByText("Page 1")).toBeTruthy();
  });
  it("plays a sound from its own button, moves in it, and stops it when the item goes", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
      fireEvent.play(this);
      return Promise.resolve();
    });
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    const viewer = await open("audio");
    const item = itemIn(viewer);
    const audio = await waitFor(() => item.querySelector("audio")!);
    await waitFor(() => expect(item.querySelector("[data-wave=read]")).toBeTruthy());
    fireEvent.click(within(item).getByRole("button", { name: "Play" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(within(item).getByRole("button", { name: "Pause" })).toBeTruthy();
    fireEvent.change(within(item).getByRole("slider", { name: "Position" }), { target: { value: "0.5" } });
    expect(audio.currentTime).toBe(0.5);
    // The arrow is the range's while it has the focus.
    fireEvent.keyDown(within(item).getByRole("slider"), { key: "ArrowRight" });
    expect(current(viewer).dataset.itemId).toBe(OUTPUTS.audio.node);
    play.mockRestore();
    pause.mockRestore();
  });
  it("plays a video in the page", async () => {
    const item = itemIn(await open("video"));
    const video = await waitFor(() => {
      const found = item.querySelector("video");
      expect(found).toBeTruthy();
      return found!;
    });
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.hasAttribute("controls")).toBe(false);
    expect(within(item).getByRole("button", { name: "Play" })).toBeTruthy();
  });
  it("gives a file it can't draw its card, and no Download where nothing was kept", async () => {
    const viewer = await open(N[7]);
    expect(itemIn(viewer).textContent).toContain("Only the name and size of this file were added.");
    expect(actionsIn(panel(viewer))).not.toContain("Download");
  });
});

describe("an artifact", () => {
  it("runs in the other site's page, with scripts and nothing else, and is sent its words once", async () => {
    vi.stubEnv("VITE_ARTIFACT_FRAME_URL", PAGE);
    const viewer = await open("html");
    const frame = await waitFor(() => {
      expect(frameIn(viewer)).toBeTruthy();
      return frameIn(viewer)!;
    });
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("src")).toBe(PAGE);
    const post = vi.fn();
    Object.defineProperty(frame, "contentWindow", { value: { postMessage: post } });
    fireEvent.load(frame);
    fireEvent.load(frame);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toMatchObject({ type: ARTIFACT_MESSAGE, html: "<h1>The desk</h1>" });
    expect(panel(viewer).textContent).toContain("works here");
  });
  it("is not run, and not handed on, when it holds what looks like a key", async () => {
    vi.stubEnv("VITE_ARTIFACT_FRAME_URL", PAGE);
    files.words.mockResolvedValue({ text: "sk-", secret: true });
    const viewer = await open("html");
    await waitFor(() => expect(itemIn(viewer).textContent).toContain("looks like a key"));
    expect(frameIn(viewer)).toBeNull();
    expect(actionsIn(panel(viewer))).not.toContain("Download");
    expect(panel(viewer).textContent).not.toContain("works here");
  });
  it("with no page to run in is its card with Download, never a new tab, and a key still stops the Download", async () => {
    vi.stubEnv("VITE_ARTIFACT_FRAME_URL", "");
    const viewer = await open("html");
    await waitFor(() => expect(itemIn(viewer).textContent).toContain("can't be shown here"));
    expect(frameIn(viewer)).toBeNull();
    expect(files.words).not.toHaveBeenCalled();
    expect(viewer.textContent).not.toMatch(/new tab/i);
    files.words.mockResolvedValue({ text: "sk-", secret: true });
    fireEvent.click(within(panel(viewer)).getByRole("button", { name: "Download" }));
    await waitFor(() => expect(toast).toHaveBeenCalled());
    expect(files.download).not.toHaveBeenCalled();
  });
});

describe("the panel and the phone's block", () => {
  it("say what made it, its kind and size, and what can be done with it", async () => {
    const viewer = await open("text");
    const at = viewOf(treeOf()).steps.find((entry) => entry.step.id === N[2])!.step.number;
    const text = panel(viewer).textContent!;
    expect(text).toContain(`Step ${at}.1 · made by Step ${at}`);
    expect(text).toContain("iht-rules-2026-27.md");
    expect(panel(viewer).querySelector("[data-viewer-meta]")!.textContent).toMatch(/^Markdown · /);
    const actions = [...panel(viewer).querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label"));
    expect(actions).toEqual(["Download", "Save", "Share", "Copy link"]);
    fireEvent.click(within(panel(viewer)).getByRole("button", { name: "Save" }));
    expect(saves.toggle).toHaveBeenCalledWith("step", OUTPUTS.text.node);
    fireEvent.click(within(panel(viewer)).getByRole("button", { name: "Download" }));
    await waitFor(() => expect(files.download).toHaveBeenCalledWith(expect.objectContaining({ bucket: "build-media" }), "iht-rules-2026-27.md"));
  });
  it("goes to the step that made it", async () => {
    const viewer = await open("text");
    fireEvent.click(panel(viewer).querySelector("[data-viewer-context]")!.closest("a") ?? panel(viewer).querySelector("a")!);
    const step = await screen.findByTestId("step-viewer");
    expect(current(step).dataset.stepId).toBe(N[2]);
    expect(screen.queryByTestId("output-viewer")).toBeNull();
  });
  it("on the phone has its pills and the step's comment box", async () => {
    const item = itemIn(await open("text", { px: 390 }));
    const pills = [...item.querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label")!.split(",")[0]);
    expect(pills).toEqual(["Comment", "Download", "Share", "Save"]);
  });
  it("on a draft only downloads", async () => {
    const viewer = await open("text", { over: { published: false } });
    expect([...panel(viewer).querySelectorAll("[data-viewer-actions] button")].map((button) => button.getAttribute("aria-label"))).toEqual(["Download"]);
  });
});

describe("a comment's output", () => {
  it("opens beside its step's own, with no Save", async () => {
    width(1440);
    const build = source().build;
    reading.value = { state: "found", published: true, build: { id: build.id, slug: build.slug, title: build.title, builderId: build.builderId }, tree: treeOf(), making: null };
    const comment = { id: "c1", buildId: build.id, nodeId: N[17], workKind: "output", mediaPath: "a/b.pdf", mediaKind: "file", isHidden: false, deletedAt: null } as unknown as BuildComment;
    render(<Providers><OutputView comment={comment} directory={null} slug={build.slug} /></Providers>);
    fireEvent.click(await screen.findByTestId("comment-output-file"));
    const viewer = await screen.findByTestId("output-viewer");
    expect(current(viewer).dataset.itemId).toBe("c1");
    expect(within(viewer).getByText("4 / 8")).toBeTruthy();
    expect(panel(viewer).textContent).toContain("From a comment · Step ");
    expect(actionsIn(panel(viewer))).not.toContain("Save");
  });
});
