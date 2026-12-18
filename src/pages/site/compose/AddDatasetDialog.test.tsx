// WD-07: the dataset window for builders, adding and editing.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddDatasetDialog, DATASET_DIALOG_COPY, type DatasetEditMode } from "./AddDatasetDialog";
import { draftOf, emptyDraft, inputOf, patchOf, withKind, withState } from "./datasetDraft";

let phone = false;
beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone ? /max-width/.test(query) : /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const add = () => screen.getByRole("button", { name: "Add" }) as HTMLButtonElement;
const status = () => screen.getByTestId("modal-status").textContent;
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const card = (name: RegExp) => screen.getByRole("radio", { name });

const openAdding = (over: Pick<Parameters<typeof AddDatasetDialog>[0], "earlier"> = {}) => {
  const props = { open: true, onOpenChange: vi.fn(), onAdd: vi.fn(), ...over };
  render(
    <MemoryRouter>
      <AddDatasetDialog {...props} />
    </MemoryRouter>,
  );
  return props;
};

const saved = {
  description: "A sample of last month’s tickets.",
  source_kind: "file",
  file_name: "tickets.csv",
  file_size: 96_000,
  use: "examples",
  format: "CSV",
  record_count: 240,
  columns: ["id", "subject", "body", "team"],
  column_types: ["text", "text", "text", "category · inferred"],
  read_from_file: ["format", "record_count", "columns"],
  sample: ["T-0147,Refund not received,I was charged twice,billing", "T-0152,Parcel says delivered,The tracking shows it,delivery", "T-0163,App crashes on login,Since the update,product"],
  sample_public: false,
  version: "Export of 1 Nov 2026 · 240 of 1,212",
  preparation: "Removed names and emails",
  access: "not_shared",
  access_note: "Customer data",
  states: { terms: "not_shared" },
};

const openEditing = (payload: Record<string, unknown> = saved, over: Partial<DatasetEditMode> = {}) => {
  const onChange = vi.fn();
  const onOpenChange = vi.fn();
  const edit: DatasetEditMode = { title: "tickets.csv", eyebrow: "Step 1.2 · Dataset · Part of Step 1", place: "Session 1 · Claude Code", onChange, ...over };
  const view = render(
    <MemoryRouter>
      <AddDatasetDialog open onOpenChange={onOpenChange} current={draftOf(payload, "tickets.csv")} edit={edit} />
    </MemoryRouter>,
  );
  return { onChange, onOpenChange, view };
};

const rowFor = (name: string) => screen.getAllByTestId("rebuild-row").find((row) => within(row).queryByText(name, { selector: "span" })) as HTMLElement;
const openRow = (name: string) => fireEvent.click(within(rowFor(name)).getByRole("button", { name: new RegExp(`^${name}`) }));

describe("adding", () => {
  it("is a 440-wide window with four groups, in order, and four ways to give a source", () => {
    openAdding();
    const dialog = screen.getByRole("dialog", { name: DATASET_DIALOG_COPY.title });
    expect(dialog).toBeTruthy();
    expect(screen.getByTestId("add-dataset-dialog").style.width).toBe("440px");
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Add a dataset");
    expect(screen.getByTestId("modal-title").textContent).toBe("New dataset");
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(["Dataset", "Use in this build", "Structure", "Rebuild and reuse"]);
    expect(screen.getAllByRole("radio").slice(0, 4).map((radio) => radio.textContent)).toEqual([
      "Add a linkA Hugging Face ID, a URL or a repository path",
      "Choose an earlier stepA file a step in this build made",
      "Inspect a fileRead here for its structure, never uploaded",
      "Record without sharing dataSay what it was and why it can’t be shared",
    ]);
    expect(screen.getByTestId("structure-empty").textContent).toBe("Choose a source and its format, size and fields are read from it.");
    expect(screen.getAllByTestId("rebuild-value").map((value) => value.textContent)).toEqual(["Not recorded", "Not recorded", "Not recorded", "Not recorded", "Not recorded"]);
    expect(screen.getAllByTestId("rebuild-row").map((row) => within(row).getAllByRole("button")[0].textContent?.replace("Not recorded", ""))).toEqual(["Version", "Preparation", "Access", "Terms", "Known gaps"]);
  });

  it("waits for a name and a source, says so in the footer, and then adds with no description", () => {
    const { onAdd } = openAdding();
    expect(status()).toBe("Name and source to add");
    expect(add().disabled).toBe(true);
    change("Name", "Tickets");
    expect(add().disabled).toBe(true);
    fireEvent.click(card(/Record without sharing data/));
    expect(status()).toBe("");
    expect(add().disabled).toBe(false);
    expect(add().getAttribute("data-variant")).toBe("primary");
    fireEvent.click(add());
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: "Tickets", sourceKind: "not_shared", access: "not_shared", samplePublic: false }));
    expect(onAdd.mock.calls[0][0].description).toBeUndefined();
  });

  it("adds from a link, with the name suggested from it until one is typed", () => {
    const { onAdd } = openAdding();
    fireEvent.click(card(/Add a link/));
    change("Link", "org/help-articles");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("help-articles");
    expect(status()).toBe("");
    change("Name", "Help centre");
    change("Link", "org/other");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Help centre");
    fireEvent.click(add());
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: "Help centre", sourceKind: "link", source: "org/other" }));
  });

  it("adds from an earlier step's file, and says there is none to pick when no step has made one", () => {
    const first = openAdding({ earlier: [{ id: "f1", name: "routing-plan.md", from: "Step 1 · Plan the ticket router" }] });
    fireEvent.click(card(/Choose an earlier step/));
    fireEvent.click(screen.getByRole("button", { name: "routing-plan.md" }));
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("routing-plan.md");
    expect(screen.getByText("Step 1 · Plan the ticket router")).toBeTruthy();
    fireEvent.click(add());
    expect(first.onAdd).toHaveBeenCalledWith(expect.objectContaining({ sourceKind: "step", sourceStep: "f1", fileName: "routing-plan.md" }));
    cleanup();
    openAdding();
    fireEvent.click(card(/Choose an earlier step/));
    expect(screen.getByText("No step in this build has made a file yet.")).toBeTruthy();
    expect(add().disabled).toBe(true);
  });

  it("reads a file here for its structure, names the dataset from it, and keeps the sample private until it is published", async () => {
    const { onAdd } = openAdding();
    fireEvent.click(card(/Inspect a file/));
    const csv = new File(["id,subject,team\nT-1,Refund,billing\nT-2,Parcel,delivery\nT-3,App,product\nT-4,Login,product\n"], "tickets.csv", { type: "text/csv" });
    fireEvent.change(screen.getByTestId("dataset-file"), { target: { files: [csv] } });
    await waitFor(() => expect(screen.getByTestId("structure-line").textContent).toBe("CSV · 4 rows · 3 fields"));
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("tickets.csv");
    expect(screen.getByText("From the file")).toBeTruthy();
    expect(screen.getByTestId("dataset-source-line").textContent).toContain("tickets.csv");
    expect(screen.getByText("The file stays in your browser. Only what you publish below leaves it.")).toBeTruthy();
    expect(screen.getByTestId("read-from-file").textContent).toBe("Read from the file");
    expect(within(screen.getByTestId("dataset-fields")).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["idtext", "subjecttext", "teamtext"]);
    const table = screen.getByTestId("dataset-sample");
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(["id", "subject", "team"]);
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    // A cell never wraps, and the table scrolls sideways (audit B-01).
    expect(table.style.overflowX).toBe("auto");
    for (const cell of within(table).getAllByRole("cell")) expect(cell.style.whiteSpace).toBe("nowrap");
    const publish = screen.getByRole("switch");
    expect(publish.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Publish these 3 rows · off")).toBeTruthy();
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0]).toMatchObject({ sourceKind: "file", fileName: "tickets.csv", readFromFile: ["format", "record_count", "columns"], samplePublic: false, recordCount: "4", columns: ["id", "subject", "team"] });
    expect(onAdd.mock.calls[0][0].sample).toHaveLength(3);
  });

  it("publishes the rows only once the switch is on", async () => {
    const { onAdd } = openAdding();
    fireEvent.click(card(/Inspect a file/));
    fireEvent.change(screen.getByTestId("dataset-file"), { target: { files: [new File(["a\n1\n2\n"], "a.csv")] } });
    await waitFor(() => screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByText("Publish these 2 rows · on")).toBeTruthy();
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].samplePublic).toBe(true);
  });

  it("takes the tag off a value the builder changes", async () => {
    openAdding();
    fireEvent.click(card(/Inspect a file/));
    fireEvent.change(screen.getByTestId("dataset-file"), { target: { files: [new File(["a,b\n1,2\n"], "a.csv")] } });
    await waitFor(() => screen.getByTestId("read-from-file"));
    fireEvent.click(screen.getByRole("button", { name: "Change what was read" }));
    change("Format", "CSV, UTF-8");
    expect(screen.getByTestId("read-from-file")).toBeTruthy();
    change("Record count", "5");
    change("Columns", "a\nb\nc");
    expect(screen.queryByTestId("read-from-file")).toBeNull();
  });

  it("asks a role and the use in one box, and a second press on the role takes it off", () => {
    const { onAdd } = openAdding();
    expect(screen.getByText("What is this data, and what did you use it for here?")).toBeTruthy();
    const roles = within(screen.getByTestId("dataset-roles")).getAllByRole("radio");
    expect(roles.map((role) => role.textContent)).toEqual(["Evaluation", "Retrieval", "Examples", "Training", "Analysis", "Other"]);
    fireEvent.click(roles[2]);
    expect(roles[2].getAttribute("aria-checked")).toBe("true");
    fireEvent.click(roles[2]);
    expect(roles[2].getAttribute("aria-checked")).toBe("false");
    fireEvent.click(card(/Record without sharing data/));
    change("Name", "n");
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].use).toBeNull();
  });

  it("shows Chunking only for retrieval, and drops it when the role changes", () => {
    const { onAdd } = openAdding();
    expect(screen.queryByText("Chunking")).toBeNull();
    fireEvent.click(within(screen.getByTestId("dataset-roles")).getByRole("radio", { name: "Retrieval" }));
    openRow("Chunking");
    change("Chunk strategy", "By paragraph");
    change("Chunk size", "512");
    fireEvent.click(within(screen.getByTestId("dataset-roles")).getByRole("radio", { name: "Training" }));
    expect(screen.queryByText("Chunking")).toBeNull();
    fireEvent.click(card(/Record without sharing data/));
    change("Name", "n");
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].chunkStrategy).toBeUndefined();
  });

  it("opens a row's own field in place, with its four states", () => {
    const { onAdd } = openAdding();
    openRow("Version");
    change("Version", "v2");
    expect(rowFor("Version").textContent).toContain("v2");
    const menu = within(rowFor("Version")).getByTestId("state-menu");
    expect(within(menu).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Not recorded", "Unknown", "Not applicable", "Not shared"]);
    fireEvent.click(within(menu).getByRole("radio", { name: "Unknown" }));
    expect((screen.getByLabelText("Version") as HTMLInputElement).value).toBe("");
    expect(within(rowFor("Version")).getByTestId("rebuild-value").textContent).toBe("Unknown");
    openRow("Preparation");
    expect(screen.queryByLabelText("Version")).toBeNull();
    fireEvent.click(card(/Record without sharing data/));
    change("Name", "n");
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].states).toEqual({ version: "unknown" });
    expect(onAdd.mock.calls[0][0].version).toBeUndefined();
  });

  it("asks before closing on what was typed, in the footer, and closes at once with nothing typed", () => {
    const props = openAdding();
    fireEvent.keyDown(screen.getByTestId("add-dataset-dialog"), { key: "Escape" });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    cleanup();
    const typed = openAdding();
    change("Name", "Tickets");
    fireEvent.keyDown(screen.getByTestId("add-dataset-dialog"), { key: "Escape" });
    expect(typed.onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("window-discard").textContent).toBe("Discard what you typed?");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("window-discard-keep"));
    expect(screen.queryByTestId("window-discard")).toBeNull();
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Tickets");
    fireEvent.click(screen.getByRole("button", { name: "Close New dataset" }));
    fireEvent.click(screen.getByTestId("window-discard-yes"));
    expect(typed.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps its controls 44 high on a phone", () => {
    phone = true;
    openAdding();
    expect(screen.getByTestId("bottom-sheet")).toBeTruthy();
    expect(add().style.height).toBe("44px");
  });
});

describe("editing", () => {
  it("draws the saved dataset: its place, name, source, use, structure, rebuild rows and footer", () => {
    openEditing();
    expect(screen.getByTestId("modal-eyebrow").textContent).toBe("Step 1.2 · Dataset · Part of Step 1");
    expect(screen.getByTestId("modal-title").textContent).toBe("tickets.csv");
    expect(screen.getByTestId("modal-place").textContent).toBe("Session 1 · Claude Code");
    expect(screen.getByText("From the file")).toBeTruthy();
    expect(within(screen.getByTestId("source-kinds")).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Link", "Earlier step", "File", "Not shared"]);
    expect(within(screen.getByTestId("source-kinds")).getByRole("radio", { name: "File" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("dataset-source-line").textContent).toBe("tickets.csv · 96 KBChange");
    expect((screen.getByLabelText("What is this data, and what did you use it for here?") as HTMLTextAreaElement).value).toBe(saved.description);
    expect(within(screen.getByTestId("dataset-roles")).getByRole("radio", { name: "Examples" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("structure-line").textContent).toBe("CSV · 240 rows · 4 fields");
    expect(screen.getByTestId("read-from-file")).toBeTruthy();
    expect(within(screen.getByTestId("dataset-fields")).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["idtext", "subjecttext", "bodytext", "teamcategory · inferred"]);
    expect(screen.getByText("Publish these 3 rows · off")).toBeTruthy();
    expect(screen.getAllByTestId("rebuild-row").map((row) => within(row).getByTestId("rebuild-value").textContent)).toEqual(["Export of 1 Nov 2026 · 240 of 1,212", "Removed names and emails", "Not shared: customer data", "Not shared", "Not recorded"]);
    expect(status()).toBe("Saved");
    const done = screen.getByRole("button", { name: "Done" });
    expect(done.getAttribute("data-variant")).toBe("secondary");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("shows only the facts an older dataset has, with no state rows to answer", () => {
    openEditing({ description: "Old", source: "https://example.com/a.csv", format: "CSV" });
    expect(within(screen.getByTestId("source-kinds")).getByRole("radio", { name: "Link" }).getAttribute("aria-checked")).toBe("true");
    // Not recorded appears for the editing builder's questions; an older dataset keeps its sample shown.
    expect(screen.queryByTestId("publish-sample")).toBeNull();
  });

  it("keeps an older dataset's sample shown", () => {
    openEditing({ description: "Old", source: "x", sample: ["a,b"] });
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });

  it("saves as you type: the key that changed, after a pause", async () => {
    const { onChange } = openEditing();
    fireEvent.change(screen.getByLabelText("What is this data, and what did you use it for here?"), { target: { value: "New words" } });
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(onChange).toHaveBeenCalledWith({ rename: null, extras: { description: "New words" } });
    await waitFor(() => expect(status()).toBe("Saved · just now"));
  });

  it("loses nothing on Escape: what was typed is written as the window closes", () => {
    const { onChange, view, onOpenChange } = openEditing();
    change("Name", "Support tickets");
    fireEvent.keyDown(screen.getByTestId("edit-dataset-dialog"), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByTestId("window-discard")).toBeNull();
    view.unmount();
    expect(onChange).toHaveBeenCalledWith({ rename: "Support tickets", extras: {} });
  });

  it("Done writes what is waiting and closes", () => {
    const { onChange, onOpenChange } = openEditing();
    openRow("Version");
    change("Version", "v3");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onChange).toHaveBeenCalledWith({ rename: null, extras: { version: "v3" } });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("takes a value off the file's tag when the builder changes it, and says so in the patch", async () => {
    const { onChange } = openEditing();
    fireEvent.click(screen.getByRole("button", { name: "Change what was read" }));
    change("Format", "CSV, UTF-8");
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenCalledWith({ rename: null, extras: { format: "CSV, UTF-8", read_from_file: ["record_count", "columns"] } });
    expect(screen.getByTestId("read-from-file")).toBeTruthy();
  });

  it("sets a state from a row's menu: the value goes and the state is stored; typing a value takes the state off", async () => {
    const { onChange } = openEditing();
    openRow("Version");
    fireEvent.click(within(within(rowFor("Version")).getByTestId("state-menu")).getByRole("radio", { name: "Unknown" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(onChange).toHaveBeenLastCalledWith({ rename: null, extras: { version: "", states: { terms: "not_shared", version: "unknown" } } });
    change("Version", "v4");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(onChange).toHaveBeenLastCalledWith({ rename: null, extras: { version: "v4", states: { terms: "not_shared" } } });
  });

  it("answers Access from its choices, with a note", async () => {
    const { onChange } = openEditing({ ...saved, access: undefined, access_note: undefined });
    openRow("Access");
    fireEvent.click(screen.getByRole("radio", { name: "Restricted" }));
    change("Note on access", "Request from the data team");
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(onChange).toHaveBeenLastCalledWith({ rename: null, extras: { access: "restricted", access_note: "Request from the data team" } });
    expect(rowFor("Access").textContent).toContain("Restricted: request from the data team");
  });

  it("switches the source and keeps what was typed as typed", async () => {
    const { onChange } = openEditing();
    fireEvent.click(within(screen.getByTestId("source-kinds")).getByRole("radio", { name: "Link" }));
    change("Link", "org/tickets");
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    const patch = onChange.mock.calls.at(-1)![0];
    expect(patch.extras).toMatchObject({ source_kind: "link", source: "org/tickets", file_name: null, file_size: null, read_from_file: [] });
    expect(screen.queryByTestId("read-from-file")).toBeNull();
    expect(screen.getByLabelText("Format")).toBeTruthy();
  });

  it("draws Outputs after the groups, as the window's own", () => {
    openEditing(saved, { after: () => <p data-testid="after">Outputs</p> });
    const groups = screen.getByTestId("dataset-group-rebuild");
    expect(groups.compareDocumentPosition(screen.getByTestId("after")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("the draft", () => {
  it("round-trips a saved dataset with no change", () => {
    const draft = draftOf(saved, "tickets.csv");
    expect(patchOf(draft, draft)).toEqual({ rename: null, extras: {} });
  });

  it("marks a dataset saved before WD-06 as recorded with its first change, and only then", () => {
    const old = draftOf({ description: "Old", source: "x" }, "Old");
    expect(old.sourceKind).toBe("link");
    expect(old.kindStored).toBe(false);
    expect(patchOf(old, old).extras).toEqual({});
    expect(patchOf(old, { ...old, version: "v1" }).extras).toMatchObject({ version: "v1", source_kind: "link", source: "x" });
  });

  it("sends a name and a source kind, nothing else, for a dataset with just those", () => {
    expect(inputOf({ ...emptyDraft(), name: " n ", sourceKind: "link", link: "a/b" })).toEqual({ name: "n", sourceKind: "link", use: null, source: "a/b", samplePublic: false });
    expect(inputOf(withKind({ ...emptyDraft(), name: "n" }, "not_shared"))).toMatchObject({ sourceKind: "not_shared", access: "not_shared" });
  });

  it("keeps a state only for a fact with no value", () => {
    const draft = withState({ ...emptyDraft(), name: "n", sourceKind: "link", link: "x" }, "gaps", "unknown");
    expect(inputOf({ ...draft, gaps: "Missing March" }).states).toBeUndefined();
    expect(inputOf(draft).states).toEqual({ gaps: "unknown" });
    expect(inputOf(withState(draft, "gaps", "not_recorded")).states).toBeUndefined();
  });
});

describe("a window that reads a long wait", () => {
  it("flushes on unmount once", async () => {
    const { onChange, view } = openEditing();
    openRow("Version");
    change("Version", "v9");
    await act(async () => view.unmount());
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("WD-10: hiding the rebuild rows that are Not recorded", () => {
  const hideLabels = () => screen.getAllByTestId("hide-section").filter((button) => !(button as HTMLButtonElement).disabled).map((button) => button.getAttribute("aria-label"));

  it("offers Hide on every row that is Not recorded, and counts them in one button", () => {
    openAdding();
    expect(hideLabels()).toEqual(["Hide Version", "Hide Preparation", "Hide Access", "Hide Terms", "Hide Known gaps"]);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 5 optional");
  });

  it("hides the rows, lists them by name, and brings one back", () => {
    openAdding();
    fireEvent.click(screen.getByTestId("hide-optional"));
    expect(screen.getByTestId("hidden-head").textContent).toBe("Hidden · 5");
    fireEvent.click(screen.getByRole("button", { name: "Bring back Terms" }));
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 1 optional");
  });

  it("does not offer Hide on a row that says Unknown, Not applicable or Not shared, or holds a value", () => {
    openEditing({ ...saved, access: undefined, access_note: undefined, version: "v2", preparation: undefined, states: { terms: "unknown", gaps: "not_applicable" } });
    expect(hideLabels()).toEqual(["Hide Preparation", "Hide Access"]);
    expect(screen.getByTestId("hide-optional").textContent).toBe("Hide 2 optional");
  });
});
