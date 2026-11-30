// MS-14 Part 7 — the map file in the editor: the drop hook, Copy for chat, Open file, paste, and the check window.

import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mapSandboxFixture } from "@/dev/fixtures/mapSandbox";
import { MAP_FILE_COPY, MAP_FILE_MAX_BYTES, type MapFileParse } from "@/lib/build/mapFile";
import { boxes, type MapLayout } from "@/lib/build/mapLayout";

import { MAP_FILE_UI_COPY } from "./MapFile";
import { MapEditor, useMapEditorFor } from "./MapEditor";
import { MAP_FILE_DROP_COPY, useMapFileDrop } from "./useMapFileDrop";

const MAP = readFileSync(join(process.cwd(), "design", "reference", "sandbox", "examples", "support-inbox-triage.map.md"), "utf8");

function width(px: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    return { matches: min ? px >= Number(min[1]) : max ? px <= Number(max[1]) : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined };
  });
}
beforeEach(() => width(1280));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A drop event as a browser sends it to `window`, carrying files. */
function dropEvent(files: File[]) {
  const event = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { types: ["Files"], files, items: [] } });
  return event;
}
const mapFile = (text = MAP, name = "support-inbox-triage.map.md") => new File([text], name, { type: "text/markdown" });

/* ── the hook ── */

describe("useMapFileDrop", () => {
  const parse = vi.fn((text: string): MapFileParse => ({ ok: false, reason: `read ${text.length}` }));
  const mount = (enabled = true) => renderHook(() => useMapFileDrop({ enabled, parse }));

  it("a .md dropped on the window is read and checked", async () => {
    const { result } = mount();
    await act(async () => {
      window.dispatchEvent(dropEvent([mapFile("abc")]));
    });
    await waitFor(() => expect(result.current.state.name).toBe("checked"));
    expect(result.current.state).toEqual({ name: "checked", fileName: "support-inbox-triage.map.md", parse: { ok: false, reason: "read 3" } });
  });

  it("anything but one .md or .txt is refused", async () => {
    const { result } = mount();
    await act(async () => {
      window.dispatchEvent(dropEvent([new File(["x"], "map.png")]));
    });
    expect(result.current.state).toEqual({ name: "checked", fileName: "map.png", parse: { ok: false, reason: MAP_FILE_DROP_COPY.wrongKind } });
    await act(async () => {
      window.dispatchEvent(dropEvent([mapFile(), mapFile()]));
    });
    expect(result.current.state.name === "checked" && result.current.state.parse).toEqual({ ok: false, reason: MAP_FILE_DROP_COPY.wrongKind });
  });

  it("a file over the limit is refused before it is read", async () => {
    const { result } = mount();
    const big = mapFile();
    Object.defineProperty(big, "size", { value: MAP_FILE_MAX_BYTES + 1 });
    const read = vi.spyOn(big, "text");
    await act(async () => {
      window.dispatchEvent(dropEvent([big]));
    });
    expect(read).not.toHaveBeenCalled();
    expect(result.current.state.name === "checked" && result.current.state.parse).toEqual({ ok: false, reason: MAP_FILE_COPY.tooLarge });
  });

  it("a nearer handler wins: a drop it claimed is left alone", async () => {
    const { result } = mount();
    const near = (event: Event) => event.preventDefault();
    document.body.addEventListener("drop", near);
    await act(async () => {
      document.body.dispatchEvent(dropEvent([mapFile()]));
    });
    document.body.removeEventListener("drop", near);
    expect(result.current.state).toEqual({ name: "idle" });
  });

  it("listens only while enabled", async () => {
    const { result } = mount(false);
    await act(async () => {
      window.dispatchEvent(dropEvent([mapFile()]));
    });
    expect(result.current.state).toEqual({ name: "idle" });
  });
});

/* ── in the editor ── */

const fixture = mapSandboxFixture("supportInbox");
const build = { steps: [...fixture.steps], groups: [...fixture.groups], files: [...fixture.files], making: fixture.making, results: fixture.results };
const identity = { title: "Support inbox triage", slug: "support-inbox-triage", maker: "neoscaleai" };

function Harness({ save, notify }: { save: (layout: MapLayout) => Promise<unknown>; notify: (sentence: string) => void }) {
  const editor = useMapEditorFor({ ...build, stored: null, save });
  return <MapEditor editor={editor} {...build} identity={identity} notify={notify} />;
}

function draw() {
  const save = vi.fn((_layout: MapLayout) => Promise.resolve({}));
  const notify = vi.fn();
  render(<Harness save={save} notify={notify} />);
  return { save, notify };
}

const openCopyMenu = () => fireEvent.keyDown(screen.getByTestId("map-copy-for-chat"), { key: "Enter" });
const openFile = async (file: File) => {
  await act(async () => {
    fireEvent.change(screen.getByTestId("map-open-file-input"), { target: { files: [file] } });
  });
  await waitFor(() => expect(screen.getByTestId("map-file-check")).toBeTruthy());
  await waitFor(() => expect(within(screen.getByTestId("map-file-check")).queryByText(MAP_FILE_UI_COPY.reading)).toBeNull());
};

describe("the toolbar", () => {
  it("Copy to clipboard writes the file for a chat, and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { notify } = draw();
    openCopyMenu();
    await act(async () => {
      fireEvent.click(screen.getByTestId("map-copy-clipboard"));
    });
    await waitFor(() => expect(notify).toHaveBeenCalledWith(MAP_FILE_UI_COPY.copied));
    const written = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(written.startsWith("# Support inbox triage: build for a map")).toBe(true);
    expect(written).toContain("- Build: support-inbox-triage");
  });

  it("Download .md names the file after the slug", () => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn(() => "blob:map"), revokeObjectURL: vi.fn() }));
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    draw();
    openCopyMenu();
    fireEvent.click(screen.getByTestId("map-copy-download"));
    expect(name).toBe("support-inbox-triage.for-chat.md");
  });
});

describe("paste", () => {
  it("map file text pasted on the canvas is checked; other text is left alone, without a word", () => {
    draw();
    const column = screen.getByTestId("map-canvas-column");
    fireEvent.paste(column, { clipboardData: { getData: () => "just some words" } });
    expect(screen.queryByTestId("map-file-check")).toBeNull();
    fireEvent.paste(column, { clipboardData: { getData: () => MAP } });
    const check = screen.getByTestId("map-file-check");
    expect(within(check).getByText(MAP_FILE_DROP_COPY.pasted)).toBeTruthy();
  });
});

describe("the check window", () => {
  it("names the file, draws the map small, ticks what is fine and lists every change in its group", async () => {
    draw();
    const sloppy = `Here it is.\n\n\`\`\`\n${MAP.replace("- 1 <-> 4", "- 4 <-> 5").replace("tiles 4 5 6", "tiles 4 5").replace(" · indent 6", "").replace("  Note 6: Indented one level: it tests Code 5.\n", "")}\`\`\`\n`;
    await openFile(mapFile(sloppy, "inbox.map.md"));
    const check = screen.getByTestId("map-file-check");
    expect(within(check).getByText("inbox.map.md")).toBeTruthy();
    expect(within(check).getByTestId("map-file-preview")).toBeTruthy();
    expect(within(check).getByTestId("map-file-ticks").textContent).toContain("8 of 9 tiles placed");
    expect(within(within(check).getByTestId("map-file-fixed")).getByText(MAP_FILE_COPY.twoWayRemoved("4 and 5", "These happen one after the other."))).toBeTruthy();
    expect(within(within(check).getByTestId("map-file-left-out")).getByText(MAP_FILE_COPY.unplaced(1))).toBeTruthy();
    expect(within(within(check).getByTestId("map-file-repaired")).getByText(MAP_FILE_COPY.repaired.fence)).toBeTruthy();
    expect(within(within(check).getByTestId("map-file-ignored")).getByText(MAP_FILE_COPY.outside)).toBeTruthy();
  });

  it("Cancel leaves the map alone", async () => {
    const { save } = draw();
    await openFile(mapFile());
    fireEvent.click(screen.getByTestId("map-file-cancel"));
    await waitFor(() => expect(screen.queryByTestId("map-file-check")).toBeNull());
    expect(save).not.toHaveBeenCalled();
  });

  it("Replace map applies the file as one step and saves it; undo brings the old map back", async () => {
    const { save } = draw();
    const before = screen.getAllByTestId("map-box").length;
    await openFile(mapFile());
    fireEvent.click(screen.getByTestId("map-file-replace"));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const written = save.mock.calls[0][0] as MapLayout;
    expect(written.twoWay).toHaveLength(1);
    expect(boxes(written).some((box) => box.title === "Classify")).toBe(true);
    // The text box joins the canvas: one more box than the plain arrangement.
    await waitFor(() => expect(screen.getAllByTestId("map-box").length).toBe(before + 1));
    fireEvent.keyDown(screen.getByTestId("map-canvas-column"), { key: "z", ctrlKey: true });
    await waitFor(() => expect(screen.getAllByTestId("map-box").length).toBe(before));
  });

  it("a refused file shows its reason, with only Close", async () => {
    draw();
    await openFile(mapFile(MAP.replace("build: support-inbox-triage", "build: release-notes")));
    const check = screen.getByTestId("map-file-check");
    expect(within(check).getByTestId("map-file-refused").textContent).toBe(MAP_FILE_COPY.otherBuild);
    expect(within(check).queryByTestId("map-file-replace")).toBeNull();
    fireEvent.click(within(check).getByTestId("map-file-close"));
    await waitFor(() => expect(screen.queryByTestId("map-file-check")).toBeNull());
  });

  it("shows the drop overlay while a file is dragged over the Map view", () => {
    draw();
    const enter = new Event("dragenter", { bubbles: true });
    Object.defineProperty(enter, "dataTransfer", { value: { types: ["Files"], items: [] } });
    act(() => {
      window.dispatchEvent(enter);
    });
    expect(screen.getByTestId("map-drop-overlay").textContent).toBe(MAP_FILE_UI_COPY.dropOverlay);
  });
});
