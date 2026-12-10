// SW-10: the list windows. Each opens on its main input with focus in it; every optional detail is a closed row, filled rows first,
// one open at a time; over six rows "Add a detail" filters them and Escape clears it; a value worked out from a file, text or link is
// marked so until the builder changes it, and nothing is saved before Add.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddCodeDialog } from "./AddCodeDialog";
import { AddDatasetDialog } from "./AddDatasetDialog";
import { AddDecisionDialog } from "./AddDecisionDialog";
import { AddRepoDialog } from "./AddRepoDialog";
import { AddResultDialog } from "./AddResultDialog";
import { AddRetrievalDialog } from "./AddRetrievalDialog";
import { AddSystemPromptDialog } from "./AddSystemPromptDialog";
import { OptionalField, WORKED_OUT_COPY } from "./OptionalSection";
import { DetailRows } from "./OptionalRows";
import { fieldNames, openRow } from "./optionalKit";

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = (element: ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);
const base = { open: true, onOpenChange: () => {} };
const head = (name: string) => openRow(name).querySelector(":scope > button[aria-expanded]") as HTMLButtonElement;
const headOf = (name: string) => screen.getAllByTestId("optional-field").find((row) => row.querySelector("[data-testid=optional-title]")?.textContent === name)?.querySelector(":scope > button[aria-expanded]") as HTMLButtonElement;
const markOf = (name: string) => headOf(name).closest("[data-testid=optional-field]")?.querySelector("[data-testid=worked-out]")?.textContent ?? null;
const kind = (label: string) => within(screen.getByRole("group", { name: "Output type" })).getByRole("button", { name: label });
const add = () => screen.getByRole("button", { name: "Add" }) as HTMLButtonElement;

describe("each list window opens on its main input, with focus in it (SW-10 P1)", () => {
  const windows: [string, () => ReactElement][] = [
    ["Code", () => <AddCodeDialog {...base} />],
    ["System prompt", () => <AddSystemPromptDialog {...base} prompts={[]} session={null} />],
    ["Dataset", () => <AddDatasetDialog {...base} />],
    ["Retrieval", () => <AddRetrievalDialog {...base} />],
    ["Repository", () => <AddRepoDialog {...base} fetchRepo={() => Promise.resolve(null)} />],
    ["Result", () => <AddResultDialog {...base} />],
    ["Decision", () => <AddDecisionDialog {...base} codeTiles={[]} stepChoices={[]} />],
  ];
  for (const [label, element] of windows) {
    it(label, async () => {
      mount(element());
      const main = document.querySelector("[data-main-input]");
      expect(main, label).toBeTruthy();
      await waitFor(() => expect(main?.contains(document.activeElement), label).toBe(true));
      expect(screen.queryByTestId("optional-toggle")).toBeNull();
      expect(screen.getByTestId("detail-rows")).toBeTruthy();
      // Every row starts closed.
      for (const row of screen.getAllByTestId("optional-field")) expect(row.querySelector(":scope > button")?.getAttribute("aria-expanded")).toBe("false");
    });
  }
});

describe("closed rows (SW-10 P1)", () => {
  const rows = (names: string[], filled: Record<string, string> = {}, forced?: string) => (
    <DetailRows>
      {names.map((name) => (
        <OptionalField key={name} name={name} summary={filled[name] ?? null} forceOpen={forced === name}>
          <input aria-label={`${name} box`} />
        </OptionalField>
      ))}
    </DetailRows>
  );

  it("puts rows that hold a value first, counts them in the heading, and shows the value on one line", () => {
    render(rows(["Alpha", "Beta", "Gamma"], { Gamma: "Set" }));
    expect(fieldNames()).toEqual(["Gamma", "Alpha", "Beta"]);
    expect(screen.getByTestId("optional-count").textContent).toBe("3 optional details · 1 filled");
    expect(headOf("Gamma").textContent).toContain("Set");
    expect(screen.queryByLabelText("Gamma box")).toBeNull();
  });

  it("opens one row at a time, with a click, Enter or Space, and closes it again", () => {
    render(rows(["Alpha", "Beta"]));
    fireEvent.click(headOf("Alpha"), { detail: 1 });
    expect(screen.getByLabelText("Alpha box")).toBeTruthy();
    fireEvent.click(headOf("Beta"), { detail: 1 });
    expect(screen.getByLabelText("Beta box")).toBeTruthy();
    expect(screen.queryByLabelText("Alpha box")).toBeNull();
    expect(headOf("Alpha").getAttribute("aria-expanded")).toBe("false");
    // A button opens with Enter and Space natively; the browser sends a click with no pointer detail.
    fireEvent.click(headOf("Beta"), { detail: 0 });
    expect(screen.queryByLabelText("Beta box")).toBeNull();
    expect(head("Alpha").getAttribute("aria-expanded")).toBe("true");
  });

  it("has no search box at six rows or fewer", () => {
    render(rows(["A", "B", "C", "D", "E", "F"]));
    expect(screen.queryByTestId("detail-search")).toBeNull();
  });

  it("over six rows, Add a detail filters them by label, says when none match, and Escape clears it", () => {
    render(rows(["Model", "Version", "Licence", "Columns", "Sample records", "Chunking", "Record count"]));
    const search = screen.getByRole("searchbox", { name: "Add a detail" }) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "re" } });
    expect(fieldNames()).toEqual(["Sample records", "Record count"]);
    fireEvent.change(search, { target: { value: "zebra" } });
    expect(fieldNames()).toEqual([]);
    expect(screen.getByRole("status").textContent).toContain("zebra");
    fireEvent.keyDown(search, { key: "Escape" });
    expect(search.value).toBe("");
    expect(fieldNames()).toHaveLength(7);
  });

  it("a row an error points into opens on its own, clearing the search", () => {
    const { rerender } = render(rows(["A", "B", "C", "D", "E", "F", "G"]));
    fireEvent.change(screen.getByTestId("detail-search"), { target: { value: "B" } });
    rerender(rows(["A", "B", "C", "D", "E", "F", "G"], {}, "G"));
    expect((screen.getByTestId("detail-search") as HTMLInputElement).value).toBe("");
    expect(screen.getByLabelText("G box")).toBeTruthy();
  });
});

describe("worked-out values (SW-10 P2): marked until changed, saved only with Add", () => {
  it("Code: the language is worked out from the text, until one is chosen", () => {
    const onAdd = vi.fn();
    mount(<AddCodeDialog {...base} onAdd={onAdd} seed={"def main():\n    print('hi')\n"} />);
    expect(markOf("Language")).toBe(WORKED_OUT_COPY.text);
    expect(onAdd).not.toHaveBeenCalled();
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].steps[0].language).toBe("python");
  });

  it("System prompt: the variables are worked out from the text", () => {
    const onAdd = vi.fn();
    mount(<AddSystemPromptDialog {...base} onAdd={onAdd} prompts={[]} session={null} />);
    expect(markOf("Variables")).toBeNull();
    fireEvent.change(screen.getByLabelText("Text"), { target: { value: "You write for {shop} in {tone}." } });
    expect(markOf("Variables")).toBe(WORKED_OUT_COPY.text);
    expect(headOf("Variables").textContent).toContain("{shop}");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("Repository: the description and default branch are worked out from the link; a changed description is the builder's, and the description is not kept with the facts", async () => {
    const onAdd = vi.fn();
    const facts = { stars: 1, defaultBranch: "trunk", language: "Go", licenceSpdx: "MIT", licenceName: "MIT License", pushedAt: "2026-09-01T00:00:00Z", fetchedAt: "2026-10-07T09:00:00Z", description: "A tiny shop" };
    mount(<AddRepoDialog {...base} onAdd={onAdd} fetchRepo={() => Promise.resolve(facts)} />);
    fireEvent.change(screen.getByLabelText("Repository URL"), { target: { value: "github.com/acme/shop" } });
    await waitFor(() => expect(screen.getByTestId("repo-branch").textContent).toBe("trunk"));
    expect(within(document.querySelector("[data-testid=modal-body]") as HTMLElement).getAllByTestId("worked-out")[0].textContent).toBe(WORKED_OUT_COPY.link);
    await waitFor(() => expect(markOf("Description")).toBe(WORKED_OUT_COPY.link));
    expect(headOf("Description").textContent).toContain("A tiny shop");
    expect(onAdd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("radio", { name: "Created in this build" }));
    fireEvent.click(add());
    const input = onAdd.mock.calls[0][0];
    expect(input.description).toBe("A tiny shop");
    expect(input.fetched.defaultBranch).toBe("trunk");
    expect("description" in input.fetched).toBe(false);
    cleanup();
    mount(<AddRepoDialog {...base} fetchRepo={() => Promise.resolve(facts)} />);
    fireEvent.change(screen.getByLabelText("Repository URL"), { target: { value: "github.com/acme/shop" } });
    await waitFor(() => expect(markOf("Description")).toBe(WORKED_OUT_COPY.link));
    openRow("Description");
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "My own words" } });
    expect(markOf("Description")).toBeNull();
  });

  it("Result: a file sets its kind, worked out from the file; a link typed in another kind is a link; a pick is the builder's", () => {
    const onAdd = vi.fn();
    mount(<AddResultDialog {...base} onAdd={onAdd} />);
    fireEvent.change(screen.getByTestId("result-any-file"), { target: { files: [new File(["x"], "shot.png", { type: "image/png" })] } });
    expect(kind("Image or video").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("worked-out").textContent).toBe(WORKED_OUT_COPY.file);
    expect(onAdd).not.toHaveBeenCalled();
    fireEvent.click(add());
    expect(onAdd.mock.calls[0][0].kind).toBe("pictures");
    cleanup();
    mount(<AddResultDialog {...base} />);
    fireEvent.change(screen.getByTestId("result-any-file"), { target: { files: [new File(["a,b\n1,2"], "rows.csv", { type: "text/csv" })] } });
    expect(kind("Data table").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(kind("Text"));
    expect(screen.queryByTestId("worked-out")).toBeNull();
    fireEvent.change(document.querySelector("[data-main-input] input[inputmode=url]") as HTMLInputElement, { target: { value: "https://shop.example" } });
    expect(kind("Link").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("worked-out").textContent).toBe(WORKED_OUT_COPY.link);
  });

  it("Dataset: a chosen file gives its format and, for a CSV, its row count; a value typed by hand stays and loses the mark", async () => {
    const onAdd = vi.fn();
    mount(<AddDatasetDialog {...base} onAdd={onAdd} />);
    const csv = new File(['name,note\nAda,"two\nlines"\nBo,x\n'], "people.csv", { type: "text/csv" });
    fireEvent.change(screen.getByTestId("dataset-file"), { target: { files: [csv] } });
    await waitFor(() => expect(markOf("Format")).toBe(WORKED_OUT_COPY.file));
    expect(headOf("Format").textContent).toContain("CSV");
    expect(markOf("Record count")).toBe(WORKED_OUT_COPY.file);
    expect(headOf("Record count").textContent).toContain("2");
    expect(onAdd).not.toHaveBeenCalled();
    openRow("Format");
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "CSV, UTF-8" } });
    expect(markOf("Format")).toBeNull();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "People" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Who came" } });
    fireEvent.click(add());
    const input = onAdd.mock.calls[0][0];
    expect(input.format).toBe("CSV, UTF-8");
    expect(input.recordCount).toBe("2");
  });
});
