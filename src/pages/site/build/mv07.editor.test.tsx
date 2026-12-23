// MV-07: the Map's editor in the composer's Map tab: selection, the box and step bars, refusals, Escape's order, focus after an
// inline edit, and a disabled Later that never changes the stored moments.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { MapEdit } from "@/lib/build/mapEdits";
import { mapMomentsOf, setMapBox } from "@/lib/build/mapMoments";
import { nestNodes } from "@/lib/build/nodes";

import { MAP_VISUALISER_BUILDS, type MapVisualiserName } from "../../../../e2e/fixtures/map-visualiser";
import type { BuildStepsView } from "./buildModel";
import { MomentMap } from "./MomentMap";
import { stepsViewOf } from "./stepsViewOf";

vi.mock("@/lib/build/media", async (original) => ({
  ...(await original<typeof import("@/lib/build/media")>()),
  signedMediaUrl: async (media: { path: string }) => `https://pictures.test/${media.path}`,
}));

afterEach(cleanup);

const viewOf = (name: MapVisualiserName, making: unknown = MAP_VISUALISER_BUILDS[name].build.making): BuildStepsView => {
  const view = stepsViewOf(nestNodes(MAP_VISUALISER_BUILDS[name].nodes as never), making);
  if (!view) throw new Error(`no view for ${name}`);
  return view;
};

function edit(name: MapVisualiserName, making?: unknown) {
  const onEdit = vi.fn<(edit: MapEdit) => void>();
  const view = viewOf(name, making);
  const drawn = render(<MomentMap view={view} phone={false} onRead={() => undefined} editing onEdit={onEdit} />);
  return { ...drawn, onEdit, view };
}

const tileId = (container: HTMLElement, title: string) => {
  const wrap = [...container.querySelectorAll<HTMLElement>("[data-tile-wrap]")].find((el) => el.textContent?.includes(title));
  if (!wrap) throw new Error(`no tile ${title}`);
  return wrap.dataset.tileWrap as string;
};
const clickTile = (container: HTMLElement, title: string) => {
  const id = tileId(container, title);
  fireEvent.click(container.querySelector(`[data-tile-wrap="${id}"] [data-node-id="${id}"]`) as HTMLElement);
  return id;
};
const sessionKey = (name: MapVisualiserName, n: number) => (MAP_VISUALISER_BUILDS[name].build.making.session_order as string[])[n - 1];
const bar = () => screen.getByTestId("moment-floating-bar");

describe("MV-07 the Map editor", () => {
  it("CN-11: shares the composer's selection: a step picked elsewhere has the ring and its bar, a click selects it everywhere, Escape lets go", () => {
    const view = viewOf("iht");
    const select = vi.fn();
    const [first, second] = view.steps.map((entry) => entry.step.id);
    const at = (selectedId: string | null) => <MomentMap view={view} phone={false} onRead={() => undefined} editing selection={{ selectedId, select }} />;
    const { container, rerender } = render(at(first));
    expect(bar()).toBeTruthy();
    expect(select).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector(`[data-tile-wrap="${second}"] [data-node-id="${second}"]`) as HTMLElement);
    expect(select).toHaveBeenLastCalledWith(second);
    rerender(at(second));
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(select).toHaveBeenLastCalledWith(null);
  });

  it("draws the toolbar in place of the bar, at 90%, with the hint while nothing is selected", () => {
    const { container } = edit("iht");
    expect(screen.getByTestId("moment-toolbar")).toBeTruthy();
    expect(screen.queryByTestId("moment-bar")).toBeNull();
    expect(screen.getByTestId("moment-zoom").textContent).toBe("90%");
    expect((container.querySelector("[data-map-inner]") as HTMLElement).dataset.zoom).toBe("0.9");
    expect(screen.getByTestId("moment-hint").textContent).toContain("Select a box: its tools float above it");
    fireEvent.click(screen.getByTestId("moment-zoom-in"));
    expect(screen.getByTestId("moment-zoom").textContent).toBe("100%");
    // No Lines group.
    expect(screen.queryByText("Lines")).toBeNull();
  });

  it("selects a box from its head: the ring, its bar named for it, and alignment saved as one edit", () => {
    const { container, onEdit } = edit("newsletter");
    const key = sessionKey("newsletter", 3);
    fireEvent.click(container.querySelector(`[data-box-head="${key}"]`) as HTMLElement);
    expect(container.querySelector(`[data-map-box="${key}"]`)?.getAttribute("data-selected")).toBe("true");
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Session 3");
    expect(screen.queryByTestId("moment-hint")).toBeNull();
    fireEvent.click(within(bar()).getByRole("button", { name: "Steps on the right" }));
    expect(onEdit).toHaveBeenCalledWith({ kind: "box", sentence: "Changed how Session 3's steps sit", session: key, patch: { align: "right" } });
    // Drawn at once: the tiles sit on the right.
    expect(within(bar()).getByRole("button", { name: "Steps on the right" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("offers Left, Right and None for a picture, and draws it on the side chosen", () => {
    const key = sessionKey("newsletter", 3);
    const making = setMapBox(MAP_VISUALISER_BUILDS.newsletter.build.making, key, { picture: "https://pictures.test/a.jpg", layout: "picture" });
    const { container, onEdit } = edit("newsletter", making);
    expect(container.querySelector(`[data-box-aside="${key}"]`)?.getAttribute("data-side")).toBe("right");
    fireEvent.click(container.querySelector(`[data-box-head="${key}"]`) as HTMLElement);
    expect(within(bar()).getByRole("button", { name: "Replace picture" })).toBeTruthy();
    fireEvent.click(within(bar()).getByRole("button", { name: "Left" }));
    expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ kind: "box", session: key, patch: { layout: "picture-left" } }));
    expect(container.querySelector(`[data-box-aside="${key}"]`)?.getAttribute("data-side")).toBe("left");
    fireEvent.click(within(bar()).getByRole("button", { name: "L" }));
    expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ patch: { pictureSize: "l" } }));
    fireEvent.click(within(bar()).getByRole("button", { name: "None" }));
    expect(onEdit).toHaveBeenLastCalledWith(expect.objectContaining({ patch: { layout: "plain" } }));
    expect(container.querySelector(`[data-box-aside="${key}"] [data-box-picture]`)).toBeNull();
    // With the picture off, no size.
    expect(within(bar()).queryByRole("button", { name: "L" })).toBeNull();
  });

  it("edits a title where it is drawn; Enter ends it and gives focus back to the box", () => {
    const { container, onEdit } = edit("newsletter");
    const key = sessionKey("newsletter", 3);
    fireEvent.click(container.querySelector(`[data-box-head="${key}"]`) as HTMLElement);
    fireEvent.click(container.querySelector(`[data-box-head="${key}"] [data-box-title]`) as HTMLElement);
    const field = container.querySelector<HTMLInputElement>('[data-edit-field="title"]') as HTMLInputElement;
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "Transcript, both voices" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onEdit).toHaveBeenCalledWith({ kind: "title", session: key, title: "Transcript, both voices" });
    expect(document.activeElement).toBe(container.querySelector(`[data-map-box="${key}"]`));
    expect(container.querySelector(`[data-box-head="${key}"]`)?.textContent).toContain("Transcript, both voices");
    // The box stays selected.
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Session 3");
  });

  it("Escape first leaves an inline field, then the step, then the box", () => {
    const { container, onEdit } = edit("newsletter");
    const key = sessionKey("newsletter", 3);
    fireEvent.click(container.querySelector(`[data-box-head="${key}"]`) as HTMLElement);
    fireEvent.click(container.querySelector(`[data-box-aside="${key}"] [data-box-description]`) as HTMLElement);
    const field = container.querySelector('[data-edit-field="description"]') as HTMLTextAreaElement;
    fireEvent.change(field, { target: { value: "Both speakers, timestamped." } });
    fireEvent.keyDown(field, { key: "Escape" });
    expect(container.querySelector("[data-edit-field]")).toBeNull();
    expect(onEdit).toHaveBeenCalledWith({ kind: "box", sentence: "Changed Session 3's description", session: key, patch: { description: "Both speakers, timestamped." } });
    expect(document.activeElement).toBe(container.querySelector(`[data-map-box="${key}"]`));
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Session 3");

    clickTile(container, "Transcribe with both speakers named");
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Step 3");
    fireEvent.keyDown(container.querySelector("[data-moment-map]") as HTMLElement, { key: "Escape" });
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Session 3");
    fireEvent.keyDown(container.querySelector("[data-moment-map]") as HTMLElement, { key: "Escape" });
    expect(screen.queryByTestId("moment-floating-bar")).toBeNull();
  });

  it("a click on the Map's empty space lets go; a click in a box, a tile or the bar never does", () => {
    const { container } = edit("newsletter");
    const key = sessionKey("newsletter", 3);
    fireEvent.click(container.querySelector(`[data-box-head="${key}"]`) as HTMLElement);
    fireEvent.click(bar());
    expect(screen.getByTestId("moment-floating-bar")).toBeTruthy();
    clickTile(container, "Transcribe with both speakers named");
    expect(screen.getByTestId("moment-floating-bar")).toBeTruthy();
    fireEvent.click(container.querySelector("[data-moment-map]") as HTMLElement);
    expect(screen.queryByTestId("moment-floating-bar")).toBeNull();
    expect(screen.getByTestId("moment-hint")).toBeTruthy();
  });

  it("Later on the last step in Session 1 is off and says why; pressing it changes nothing", () => {
    const { container, onEdit } = edit("newsletter");
    const before = mapMomentsOf(MAP_VISUALISER_BUILDS.newsletter.build.making);
    clickTile(container, "Pull the new episode");
    const later = screen.getByTestId("moment-later") as HTMLButtonElement;
    expect(later.disabled).toBe(true);
    expect(container.querySelector("[data-move-note]")?.textContent).toBe("Already the last step in Session 1");
    // Earlier is held by the step before it in its session: a refusal, in the refusal style.
    expect((screen.getByTestId("moment-earlier") as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector("[data-move-refusal]")?.textContent).toBe("Can't be earlier: it comes after Step 1 in its session.");
    fireEvent.click(later);
    expect(onEdit).not.toHaveBeenCalled();
    expect(mapMomentsOf(MAP_VISUALISER_BUILDS.newsletter.build.making)).toEqual(before);
  });

  it("moves a step later and back as one edit each, and says where it sits", () => {
    const { container, onEdit } = edit("newsletter");
    const id = clickTile(container, "Podcast RSS feed");
    expect(container.querySelector("[data-move-note]")?.textContent).toBe("At the same time as Session 2");
    fireEvent.click(screen.getByTestId("moment-later"));
    const moved = onEdit.mock.calls[0][0];
    expect(moved).toMatchObject({ kind: "moments", sentence: "Moved Step 1 later" });
    // Drawn at once: on a row of its own, and the bar follows it.
    expect(container.querySelector("[data-move-note]")?.textContent).toBe("On its own row");
    expect(within(bar()).getByTestId("moment-floating-name").textContent).toBe("Step 2");
    expect((container.querySelector(`[data-tile-wrap="${id}"]`) as HTMLElement).dataset.moment).toBe("2");
    fireEvent.click(screen.getByTestId("moment-earlier"));
    expect(onEdit.mock.calls[1][0]).toMatchObject({ kind: "moments", sentence: "Moved Step 2 earlier" });
  });

  it("a step held by the steps whose files it takes in is refused Earlier, with the reason", () => {
    const { container } = edit("cli-plain");
    clickTile(container, "Write the schema from the audit");
    // Not on the top row: earlier is held by the audit's steps.
    expect((screen.getByTestId("moment-earlier") as HTMLButtonElement).disabled).toBe(true);
    expect(container.querySelector("[data-move-refusal]")?.textContent).toMatch(/^Can't be earlier: /);
  });

  it("the background's presets are one edit each", async () => {
    const { onEdit, container } = edit("newsletter");
    fireEvent.click(screen.getByTestId("moment-background"));
    const menu = await screen.findByTestId("moment-background-menu");
    fireEvent.click(within(menu).getByRole("radio", { name: "Dusk" }));
    expect(onEdit).toHaveBeenCalledWith({ kind: "canvas", sentence: "Changed the Map's background", canvas: "dusk" });
    fireEvent.change(within(menu).getByTestId("moment-background-hex"), { target: { value: "#zz" } });
    await act(async () => {
      fireEvent.click(within(menu).getByTestId("moment-background-use"));
    });
    expect(within(menu).getByRole("alert").textContent).toBe("Enter a colour as #RRGGBB.");
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(container.querySelector("[data-moment-map]")).toBeTruthy();
  });

  it("the build page's Map never edits", () => {
    const { container } = render(<MomentMap view={viewOf("iht")} phone={false} onRead={() => undefined} />);
    expect(screen.queryByTestId("moment-toolbar")).toBeNull();
    fireEvent.click(container.querySelector("[data-box-head]") as HTMLElement);
    expect(screen.queryByTestId("moment-floating-bar")).toBeNull();
    expect(container.querySelector("[data-map-box][tabindex]")).toBeNull();
  });
});
