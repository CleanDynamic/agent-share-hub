// CA-18 P2: every tile's window, opened on a tile that is there.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tileView } from "@/dev/fixtures/detailsKinds";

import type { DetailsHandlers, DetailsView } from "./DetailsPanel";
import { TileEditDialog, opensEditDialog } from "./TileEditDialog";
import { editEyebrow, editName } from "./tileEdits";
import { openOptional, placeNamed } from "./optionalKit";
import { next, openQuestion, saveProgression } from "./progressionKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const HANDLER_NAMES = [
  "onExtras", "onDecision", "onRunsWhen", "onRuntime", "onReadHelpers", "onRename", "onOpenPrompt", "onModel", "onAddUse", "onAttach", "onRemoveUse", "onAddMade", "onRemoveMade", "onRuns", "onManual", "onManualPicture", "onInstructions", "onAgentSetup", "onRemoveInside", "onToggleSessionPrompt", "onSessionTool", "onSessionMeta", "onSessionGoal", "onSessionExtras", "onTrainedOn", "onAgentNotes", "onModelRun", "onCheckRuns", "onCheckCases", "onCheckText", "onCodeSource", "onSessionTogether", "onToolConnection", "onAddToSetup", "onNotShared", "onDownload", "onFields", "onAddPicture", "onUseAsCover", "onSelect",
] as const;

function handlers(): DetailsHandlers & Record<(typeof HANDLER_NAMES)[number], ReturnType<typeof vi.fn>> {
  return Object.fromEntries(HANDLER_NAMES.map((name) => [name, vi.fn()])) as never;
}

function open(view: DetailsView, h = handlers()) {
  const onClose = vi.fn();
  render(<TileEditDialog view={view} handlers={h} inBuild={[]} onClose={onClose} />);
  return { h, onClose };
}

const KINDS = ["manual", "code", "check", "decision", "tool", "agent", "team", "result", "system_prompt", "dataset", "repo"] as const;
/** SW-07, SW-08: the kinds whose window is a progression: they open on their review. */
const PROGRESSIONS: readonly string[] = ["tool", "agent", "team", "manual", "check"];

describe("every kind opens in edit mode, filled in", () => {
  // WD-07: the dataset window saves as you type and ends in Done (AddDatasetDialog.test.tsx).
  it.each(KINDS.filter((kind) => !PROGRESSIONS.includes(kind) && kind !== "dataset"))("%s: its number and kind above its name (WD-01), Save unfilled, no Cancel", (kind) => {
    const view = tileView(kind, "full");
    open(view);
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe(editEyebrow(view));
    expect(screen.getByTestId("modal-title").textContent).toBe(editName(view));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Save" }).getAttribute("data-variant")).toBe("secondary");
    expect(within(dialog).queryByRole("button", { name: "Add" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Cancel" })).toBeNull();
    expect(dialog.querySelector('[role="dialog"], h2')?.textContent ?? dialog.textContent).toBeTruthy();
  });

  it.each(PROGRESSIONS)("%s (SW-07): opens on its review, named by its own line, Save as its primary", (kind) => {
    open(tileView(kind as (typeof KINDS)[number], "full"));
    expect(screen.getByTestId("progression-review")).toBeTruthy();
    const eyebrow = screen.getByTestId("progression-eyebrow").textContent ?? "";
    // WD-01: "Review" on line 1, the tile's name as the title.
    if (kind === "tool") {
      expect(eyebrow).toBe("Tool · Review");
      expect(screen.getByTestId("progression-title").textContent).toBe("Gmail");
    } else expect(eyebrow).toMatch(/ · Review$/);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("takes a prompt and a file out: a prompt has its own window and a file has none", () => {
    expect(opensEditDialog(tileView("prompt"))).toBe(false);
    expect(opensEditDialog(tileView("file"))).toBe(false);
    for (const kind of [...KINDS, "session"] as const) expect(opensEditDialog(tileView(kind)), kind).toBe(true);
  });
});

const dialog = () => screen.getByRole("dialog");
const save = () => fireEvent.click(within(dialog()).getByRole("button", { name: "Save" }));
const optional = (name: string) => placeNamed(name);
const openRow = (name: string) => void placeNamed(name);
const callsOf = (h: ReturnType<typeof handlers>) => HANDLER_NAMES.flatMap((name) => h[name].mock.calls.map((args) => [name, ...args]));

describe("Save writes through the same handlers with the same arguments", () => {
  it("a tool: Actions performed is onFields, what it could do is onExtras, the connection is onToolConnection", () => {
    const { h } = open(tileView("tool", "full"));
    openQuestion("What did it do?");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Actions performed" }), { target: { value: "read, send" } });
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Read only" }));
    saveProgression();
    expect(callsOf(h)).toHaveLength(2);
    expect(callsOf(h)).toEqual(expect.arrayContaining([["onFields", "t1", { scopes: "read, send" }], ["onExtras", "t1", { permissions: "read" }]]));
  });

  it("a tool: choosing a connection other than MCP drops where it ran", () => {
    const { h } = open(tileView("tool", "full"));
    openQuestion("How was it connected?");
    fireEvent.click(within(dialog()).getByRole("button", { name: "API key" }));
    saveProgression();
    expect(h.onToolConnection).toHaveBeenCalledWith("t1", "api_key", null);
  });

  it("a tool: where an MCP server ran is written with the connection", () => {
    const { h } = open(tileView("tool", "full"));
    openQuestion("How was it connected?");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Local (stdio)" }));
    saveProgression();
    expect(h.onToolConnection).toHaveBeenCalledWith("t1", "mcp", "local");
  });

  it("a tool (SW-07): whose account is onExtras, beside the permission", () => {
    const { h } = open(tileView("tool", "full"));
    openQuestion("Whose account did it use?");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "A shared or team account" }));
    saveProgression();
    expect(callsOf(h)).toEqual([["onExtras", "t1", { account: "shared" }]]);
  });

  it("writes nothing when nothing changed", () => {
    for (const kind of KINDS) {
      cleanup();
      const view = tileView(kind, "full");
      if (kind === "decision" || kind === "dataset") continue;
      const { h } = open(view);
      const button = within(dialog()).getByRole("button", { name: "Save" }) as HTMLButtonElement;
      if (button.disabled) continue;
      fireEvent.click(button);
      expect(JSON.stringify(callsOf(h)), kind).toBe("[]");
    }
  });

  it("the close square and Escape write nothing, and close (WD-01: no Cancel)", () => {
    const { h, onClose } = open(tileView("code", "full"));
    fireEvent.change(within(dialog()).getByRole("textbox", { name: /code/i }), { target: { value: "changed" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: /^Close/ }));
    expect(callsOf(h)).toEqual([]);
    expect(onClose).toHaveBeenCalled();
  });

  it("Escape discards too, and on a progression asks first (SW-07)", () => {
    const { h, onClose } = open(tileView("tool", "full"));
    openQuestion("What did it do?");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Actions performed" }), { target: { value: "changed" } });
    fireEvent.keyDown(dialog(), { key: "Escape" });
    expect(screen.getByTestId("progression-discard")).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole("button", { name: "Discard" }));
    expect(callsOf(h)).toEqual([]);
    expect(onClose).toHaveBeenCalled();
  });

  it("a manual step: its title, its lines, its picture and its inputs", () => {
    const view = tileView("manual", "full");
    const { h } = open(view);
    // SW-08 P2: its title and inputs are under More detail on the review; its lines and picture are questions 3 and 4.
    openOptional();
    fireEvent.blur(within(dialog()).getByRole("textbox", { name: "Title" }), { target: { value: "Export the logo" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Remove menu.pdf" }));
    openQuestion("What was done?");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Line 2" }), { target: { value: "Exported the mark" } });
    next();
    openQuestion("What came of it?");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Remove the picture" }));
    next();
    save();
    expect(callsOf(h)).toEqual(
      expect.arrayContaining([
        ["onRename", "m1", "Export the logo"],
        ["onManual", "m1", { text: "Opened the file\nExported the mark" }],
        ["onManual", "m1", { media_id: null }],
        ["onRemoveUse", "m1", { kind: "file", node_id: "f1" }],
      ]),
    );
  });

  it("a code tile: its file path is onExtras, as Details wrote it", () => {
    const { h } = open(tileView("code", "full"));
    openRow("File path");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "File path" }), { target: { value: "src/other.ts" } });
    save();
    expect(callsOf(h)).toEqual([["onExtras", "c1", { filename: "src/other.ts" }]]);
  });

  it("a check: its method is onExtras", () => {
    const { h } = open(tileView("check", "full"));
    openQuestion("How was it tested?");
    fireEvent.click(within(dialog()).getByRole("radio", { name: "Manual" }));
    saveProgression();
    expect(callsOf(h)).toEqual([["onExtras", "k1", { method: "manual" }]]);
  });

  it("an agent: its name is onRename and its instructions onInstructions", () => {
    const { h } = open(tileView("agent", "full"));
    openQuestion("What is it called, and what is it for?");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Name" }), { target: { value: "Price checker" } });
    fireEvent.change(within(dialog()).getAllByLabelText("System instructions").find((entry) => entry.tagName === "TEXTAREA") as HTMLElement, { target: { value: "Check prices." } });
    saveProgression();
    expect(callsOf(h)).toEqual(expect.arrayContaining([["onRename", "a5", "Price checker"], ["onInstructions", "a5", "Check prices."]]));
  });

  it("an agent (SW-07 P2): when it starts is written as its starts, finishes and at_once", () => {
    const { h } = open(tileView("agent", "full"));
    openQuestion("When does it start?");
    fireEvent.click(within(dialog()).getByRole("checkbox", { name: "On a schedule" }));
    saveProgression();
    expect(h.onExtras).toHaveBeenCalledWith("a5", expect.objectContaining({ starts: expect.arrayContaining([{ on: "schedule" }]) }));
  });

  it("an agent's inside rows and a team's: Remove is onRemoveInside", () => {
    const { h } = open(tileView("agent", "full"));
    fireEvent.click(within(dialog()).getByTestId("optional-toggle"));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Remove 5.2 · Prompt 5.2" }));
    save();
    expect(h.onRemoveInside).toHaveBeenCalledWith("a5:p");
  });

  it("a result: its summary is onFields, its caption onExtras, a picture can be the cover", () => {
    const { h } = open(tileView("result", "full"));
    fireEvent.blur(within(dialog()).getByRole("textbox", { name: "Summary" }), { target: { value: "The new homepage" } });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Use as cover: home.png" }));
    openRow("Caption");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Caption" }), { target: { value: "Shipped" } });
    save();
    expect(callsOf(h)).toEqual(expect.arrayContaining([["onFields", "r1", { summary: "The new homepage" }], ["onUseAsCover", "pic"], ["onExtras", "r1", { caption: "Shipped" }]]));
  });

  it("a system prompt: its text and its name", () => {
    const { h } = open(tileView("system_prompt", "full"));
    fireEvent.change(within(dialog()).getByRole("textbox", { name: "Name" }), { target: { value: "House voice" } });
    save();
    expect(callsOf(h)).toEqual([["onRename", "sp1", "House voice"]]);
  });

  it("a dataset: it saves as you type, its description through onExtras and no Save", async () => {
    const { h } = open(tileView("dataset", "full"));
    expect(within(dialog()).queryByRole("button", { name: "Save" })).toBeNull();
    fireEvent.change(within(dialog()).getByRole("textbox", { name: /^What is this data/ }), { target: { value: "2,000 tickets" } });
    // The fixture is a dataset saved before WD-06: its first change also records its source kind, which marks it as recorded.
    await waitFor(() => expect(callsOf(h)).toEqual([["onExtras", "ds1", expect.objectContaining({ description: "2,000 tickets", source_kind: expect.any(String) })]]));
  });

  it("a dataset: Escape loses nothing, and nothing changed writes nothing", () => {
    const { h, onClose } = open(tileView("dataset", "full"));
    fireEvent.click(within(dialog()).getByRole("button", { name: "Done" }));
    expect(callsOf(h)).toEqual([]);
    expect(onClose).toHaveBeenCalled();
  });

  it("a repository: its description is onExtras", () => {
    const { h } = open(tileView("repo", "full"));
    openRow("Description");
    fireEvent.change(within(dialog()).getByRole("textbox", { name: /^Description/ }), { target: { value: "A rich text editor" } });
    save();
    expect(callsOf(h)).toEqual([["onExtras", "rp1", { description: "A rich text editor" }]]);
  });

  it("an input put in and taken out again is never written", () => {
    const view = tileView("code", "full");
    const { h } = open(view);
    fireEvent.click(within(dialog()).getByRole("button", { name: "Remove menu.pdf" }));
    // Put back from the menu of what it may take.
    fireEvent.keyDown(within(dialog()).getByRole("button", { name: "Add an input" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitemradio", { name: /menu\.pdf/ }));
    save();
    expect(callsOf(h)).toEqual([]);
  });
});

describe("CA-18: the fields that were shown and locked are editable", () => {
  const field = (name: string) => within(dialog()).getByRole("textbox", { name }) as HTMLTextAreaElement | HTMLInputElement;

  // SW-08 P3: a check's window is the Check progression: it opens on its review; each field is on its question.
  it("a check opens with its test description, pass criteria, failure notes and date filled in, and none read only", () => {
    open(tileView("check", "full"));
    openQuestion("What did it test?");
    expect(field("Test description").value).toBe("Places a test order");
    expect(field("Pass criteria").value).toBe("The total shows £9.00");
    for (const name of ["Test description", "Pass criteria"]) expect(field(name).hasAttribute("readonly"), name).toBe(false);
    next();
    openQuestion("What happened?");
    expect((field("Failure notes") as HTMLTextAreaElement).value).toBe("The total showed 0.00");
    expect(field("Date tested").value).toBe("2026-10-12");
    for (const name of ["Failure notes", "Date tested"]) expect(field(name).hasAttribute("readonly"), name).toBe(false);
  });

  it("a check: Save writes each changed field through onCheckText, and only those", () => {
    const { h } = open(tileView("check", "full"));
    openQuestion("What did it test?");
    fireEvent.change(field("Test description"), { target: { value: "Places a delivery order" } });
    fireEvent.change(field("Pass criteria"), { target: { value: "The total shows £12.00" } });
    next();
    openQuestion("What happened?");
    fireEvent.change(field("Failure notes"), { target: { value: "Showed £0" } });
    fireEvent.change(field("Date tested"), { target: { value: "2026-10-20" } });
    saveProgression();
    expect(callsOf(h)).toEqual([["onCheckText", "k1", { tested: "Places a delivery order", passing: "The total shows £12.00", onFail: "Showed £0", runAt: "2026-10-20" }]]);
  });

  it("a check: one changed field writes one key", () => {
    const { h } = open(tileView("check", "full"));
    openQuestion("What did it test?");
    fireEvent.change(field("Pass criteria"), { target: { value: "Shows £10.00" } });
    saveProgression();
    expect(callsOf(h)).toEqual([["onCheckText", "k1", { passing: "Shows £10.00" }]]);
  });

  it("a check: an emptied failure note is written as empty, so the key comes off", () => {
    const { h } = open(tileView("check", "full"));
    openQuestion("What happened?");
    fireEvent.change(field("Failure notes"), { target: { value: "" } });
    saveProgression();
    expect(callsOf(h)).toEqual([["onCheckText", "k1", { onFail: "" }]]);
  });

  it("a check: a blank test description or a date that is not a day is refused and nothing is written", () => {
    const { h } = open(tileView("check", "full"));
    openQuestion("What did it test?");
    fireEvent.change(field("Test description"), { target: { value: "  " } });
    expect(within(dialog()).getByRole("alert").textContent).toContain("Test description");
    saveProgression();
    expect(callsOf(h)).toEqual([]);
    openQuestion("What did it test?");
    fireEvent.change(field("Test description"), { target: { value: "Places a test order" } });
    next();
    openQuestion("What happened?");
    fireEvent.change(field("Date tested"), { target: { value: "2026-13-45" } });
    expect(within(dialog()).getByRole("alert").textContent).toContain("Format: 2026-10-12");
    saveProgression();
    expect(callsOf(h)).toEqual([]);
  });

  it("a check: Escape and Discard write nothing", () => {
    const { h, onClose } = open(tileView("check", "full"));
    openQuestion("What did it test?");
    fireEvent.change(field("Test description"), { target: { value: "Changed" } });
    fireEvent.keyDown(dialog(), { key: "Escape" });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Discard" }));
    expect(callsOf(h)).toEqual([]);
    expect(onClose).toHaveBeenCalled();
  });

  it("a code tile opens with its code and language filled in, in a field that can be typed in", () => {
    open(tileView("code", "full"));
    const code = screen.getByTestId("edit-code") as HTMLTextAreaElement;
    expect(code.value).toBe("export const menu = [];\nexport const price = 4;");
    expect(code.hasAttribute("readonly")).toBe(false);
    expect(screen.getByTestId("edit-code-dialog")).toBeTruthy();
  });

  it("a code tile: Save writes the new lines through onCodeSource, and only them", () => {
    const { h } = open(tileView("code", "full"));
    fireEvent.change(screen.getByTestId("edit-code"), { target: { value: "export const menu = [1];" } });
    save();
    expect(callsOf(h)).toEqual([["onCodeSource", "c1", { source: "export const menu = [1];" }]]);
  });

  it("a code tile: the language can be changed and is written with Save", () => {
    const { h } = open(tileView("code", "full"));
    openRow("Language");
    fireEvent.keyDown(within(dialog()).getByRole("button", { name: "Language" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Python" }));
    save();
    expect(callsOf(h)).toEqual([["onCodeSource", "c1", { language: "python" }]]);
  });

  it("a code tile: emptied code cannot be saved, and closing writes nothing", () => {
    const { h, onClose } = open(tileView("code", "full"));
    fireEvent.change(screen.getByTestId("edit-code"), { target: { value: "" } });
    const button = within(dialog()).getByRole("button", { name: "Save" }) as HTMLButtonElement;
    fireEvent.click(button);
    expect(callsOf(h)).toEqual([]);
    fireEvent.click(within(dialog()).getByRole("button", { name: /^Close/ }));
    expect(callsOf(h)).toEqual([]);
    expect(onClose).toHaveBeenCalled();
  });
});
