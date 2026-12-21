import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AddManualStepDialog, MANUAL_DIALOG_COPY, type AddManualStepDialogProps } from "./AddManualStepDialog";
import { next, openQuestion, questionTitle, saveProgression } from "./progressionKit";

let phone = false;
beforeEach(() => {
  phone = false;
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: phone && /max-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function open(over: Partial<AddManualStepDialogProps> = {}) {
  const props: AddManualStepDialogProps = { open: true, onOpenChange: vi.fn(), after: "3 · Fix the mobile layout", available: true, onAdd: vi.fn(), ...over };
  render(<AddManualStepDialog {...props} />);
  return props;
}

const toolButton = () => screen.getByRole("button", { name: /(^|, )App$/ });
const pickApp = (name: string) => {
  fireEvent.click(toolButton());
  fireEvent.change(screen.getByRole("combobox", { name: "Find a tool" }), { target: { value: name } });
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Find a tool" }), { key: "Enter" });
};
const where = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const nextButton = () => screen.getByTestId("progression-next") as HTMLButtonElement;
const line = (n = 1) => screen.getByLabelText(`Line ${n}`) as HTMLInputElement;
const save = () => fireEvent.click(screen.getByTestId("progression-save"));
const picture = (type: string, size = 100, name = "hero.png") => {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  fireEvent.change(screen.getByTestId("manual-picture"), { target: { files: [file] } });
  return file;
};

/** From question 1 to the review, answering where and what. */
function walk(place: () => void, lines: string[]) {
  next();
  place();
  next();
  lines.forEach((text, at) => {
    if (at > 0) fireEvent.click(screen.getByRole("button", { name: MANUAL_DIALOG_COPY.addLine }));
    fireEvent.change(line(at + 1), { target: { value: text } });
  });
  next();
  next();
}

describe("Add › Manual step, the Manual step progression (SW-08 P2)", () => {
  it("asks four questions, one a screen, and says where the step will go", () => {
    open();
    expect(screen.getByTestId("progression-eyebrow").textContent).toBe("Add a manual step · Question 1 of 4");
    expect(questionTitle()).toBe("Who did it?");
    expect(screen.getByText("Goes after 3 · Fix the mobile layout")).toBeTruthy();
    const titles = [questionTitle()];
    next();
    titles.push(questionTitle());
    where("Terminal");
    next();
    titles.push(questionTitle());
    fireEvent.change(line(), { target: { value: "npm test" } });
    next();
    titles.push(questionTitle());
    expect(titles).toEqual(["Who did it?", "Where?", "What was done?", "What came of it?"]);
    next();
    expect(screen.getAllByTestId("review-row")).toHaveLength(4);
  });

  it("Where and What were done are required: Next waits for them", () => {
    open({ start: "where" });
    expect(screen.queryByTestId("progression-skip")).toBeNull();
    expect(nextButton().disabled).toBe(true);
    pickApp("Figma");
    expect(nextButton().disabled).toBe(false);
    next();
    expect(nextButton().disabled).toBe(true);
    fireEvent.change(line(), { target: { value: "Laid out the hero" } });
    expect(nextButton().disabled).toBe(false);
  });

  it("RT-02: an app comes from every tool, the build's first, and no default", () => {
    open({ inBuild: ["GitHub"], start: "where" });
    expect(toolButton().textContent).toBe("Select an app");
    fireEvent.click(toolButton());
    fireEvent.click(screen.getByRole("option", { name: /^Show all/ }));
    const names = screen.getAllByRole("option").map((o) => o.textContent ?? "");
    expect(names[0].startsWith("GitHub")).toBe(true);
    expect(names.some((name) => name.startsWith("Claude"))).toBe(true);
  });

  it("saves today's payload for today's answers, with nothing new when the new questions are skipped", () => {
    const props = open();
    walk(() => pickApp("Figma"), ["  Laid out the hero "]);
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ where: { kind: "app", name: "Figma", url: null }, lines: ["Laid out the hero"], file: null });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("a terminal, a phone and in person need no app; another website asks for a link", () => {
    for (const [name, kind] of [["Terminal", "terminal"], ["Phone", "phone"], ["In person", "offline"]] as const) {
      const props = open();
      walk(() => where(name), ["Did it"]);
      save();
      expect(props.onAdd).toHaveBeenCalledWith({ where: { kind, name: null, url: null }, lines: ["Did it"], file: null });
      cleanup();
    }
    const props = open();
    walk(() => {
      where("Other website");
      expect(nextButton().disabled).toBe(true);
      fireEvent.change(screen.getByLabelText("Website link"), { target: { value: "https://example.org/x" } });
    }, ["Signed up"]);
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ where: { kind: "site", name: null, url: "https://example.org/x" }, lines: ["Signed up"], file: null });
  });

  it("writes who did it and what came of it, the new keys", () => {
    const props = open();
    fireEvent.click(screen.getByRole("radio", { name: "Someone else" }));
    fireEvent.change(screen.getByLabelText(MANUAL_DIALOG_COPY.whoName), { target: { value: "Sam, the designer" } });
    next();
    where("Phone");
    next();
    fireEvent.change(line(), { target: { value: "Took the photos" } });
    next();
    fireEvent.click(screen.getByRole("radio", { name: "Needed changes" }));
    fireEvent.change(screen.getByLabelText(MANUAL_DIALOG_COPY.changed), { target: { value: "Reshot two in daylight" } });
    next();
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent);
    expect(rows[0]).toContain("Sam, the designer");
    expect(rows[3]).toContain("Needed changes · Reshot two in daylight");
    save();
    expect(props.onAdd).toHaveBeenCalledWith({ where: { kind: "phone", name: null, url: null }, lines: ["Took the photos"], file: null, who: { by: "other", name: "Sam, the designer" }, outcome: { how: "changed", detail: "Reshot two in daylight" } });
  });

  it("What was done is numbered lines on the notepad layer: Enter adds the next, up to 12, each up to 140", () => {
    open({ start: "what" });
    expect(screen.getByTestId("manual-lines").getAttribute("style")).toContain("notepad");
    fireEvent.change(line(1), { target: { value: "cd app" } });
    fireEvent.keyDown(line(1), { key: "Enter" });
    expect(questionTitle()).toBe("What was done?");
    expect(line(2)).toBeTruthy();
    expect(line(1).maxLength).toBe(140);
    expect(screen.getByTestId("manual-counter").textContent).toBe("2 / 12 lines");
    for (let at = 2; at < 12; at += 1) {
      fireEvent.change(line(at), { target: { value: `line ${at}` } });
      fireEvent.keyDown(line(at), { key: "Enter" });
    }
    expect(screen.getByLabelText("Line 12")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Add a line" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("takes one picture, refuses what is not a picture or too big, and lets it go again", () => {
    const props = open();
    walk(() => where("Phone"), ["Laid out the hero"]);
    openQuestion("What came of it?");
    picture("application/pdf", 100, "spec.pdf");
    expect(screen.getByRole("alert").textContent).toBe("spec.pdf: image only");
    picture("image/png", 26 * 1024 * 1024);
    expect(screen.getByRole("alert").textContent).toMatch(/25 MB max/);
    const file = picture("image/png");
    expect(screen.queryByRole("alert")).toBeNull();
    saveProgression();
    expect(props.onAdd).toHaveBeenCalledWith({ where: { kind: "phone", name: null, url: null }, lines: ["Laid out the hero"], file });
  });

  it("saves nothing, with its reason, while the node type is not live", () => {
    const props = open({ available: false });
    expect(screen.getByText(MANUAL_DIALOG_COPY.missing)).toBeTruthy();
    walk(() => where("Terminal"), ["Did it"]);
    save();
    expect(props.onAdd).not.toHaveBeenCalled();
  });

  it("an old step opens on its review with every answer filled", () => {
    open({ edit: { title: "Manual step 4", onSave: vi.fn() }, seed: { where: { kind: "app", name: "Figma", url: null }, lines: ["Opened the file", "Exported the logo"], picture: "logo.png" } });
    expect(questionTitle()).toBe("Review");
    const rows = screen.getAllByTestId("review-row").map((row) => row.textContent);
    expect(rows[1]).toContain("App or website · Figma");
    expect(rows[2]).toContain("Opened the file · 2 lines");
    expect(rows[3]).toContain("logo.png");
    expect(rows[0]).toContain("Not recorded");
  });

  it("closes from the close square without adding (WD-01: no Cancel), and is the step sheet on a phone", () => {
    const props = open();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Close/ }));
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    cleanup();
    phone = true;
    open();
    expect(screen.getByTestId("add-manual-dialog").getAttribute("data-motion")).toBe("sheet");
  });
});
