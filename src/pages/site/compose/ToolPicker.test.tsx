import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { JobNumber } from "@/lib/tools/jobs";

import { ToolPicker } from "./ToolPicker";
import { PICKER_JOBS } from "./toolPickerModel";

afterEach(cleanup);

function Harness({ initial = null, onChange = () => undefined, allowNone = false, jobs = PICKER_JOBS.session }: { initial?: string | null; onChange?: (value: string | null) => void; allowNone?: boolean; jobs?: readonly JobNumber[] }) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <ToolPicker
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      inBuild={["Midjourney"]}
      allowNone={allowNone}
      label="Tool"
      phone={false}
      jobs={jobs}
    />
  );
}

const trigger = () => screen.getByRole("button", { name: /(^|, )Tool$/ });
const find = () => screen.getByRole("combobox", { name: "Find a tool" });

describe("ToolPicker", () => {
  it('shows "Select a tool" and then the chosen tool\'s name', () => {
    render(<Harness />);
    expect(trigger().textContent).toBe("Select a tool");
    cleanup();
    render(<Harness initial="lovable" />);
    expect(trigger().textContent).toBe("Lovable");
    expect(trigger().querySelector("img[data-mark='lovable-color']")).toBeTruthy();
  });

  it("picks by keyboard alone and puts focus in the field first", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(trigger());
    expect(document.activeElement).toBe(find());
    expect(screen.getByRole("option", { name: /Midjourney/ })).toBeTruthy();
    fireEvent.keyDown(find(), { key: "ArrowDown" });
    fireEvent.keyDown(find(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("chatgpt");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("types to find and hands back a typed name trimmed", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.change(find(), { target: { value: " Photoshop " } });
    fireEvent.keyDown(find(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("Photoshop");
    expect(trigger().textContent).toBe("Photoshop");
  });

  it("offers No tool only with allowNone, and hands back null", () => {
    const onChange = vi.fn();
    render(<Harness initial="resend" allowNone onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.keyDown(find(), { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith(null);
    cleanup();
    render(<Harness />);
    fireEvent.click(trigger());
    expect(screen.queryByRole("option", { name: "No tool" })).toBeNull();
  });

  it("G18: Home and End go to the first and the last option", () => {
    render(<Harness />);
    fireEvent.click(trigger());
    const options = () => screen.getAllByRole("option");
    fireEvent.keyDown(find(), { key: "End" });
    expect(find().getAttribute("aria-activedescendant")).toBe(options()[options().length - 1].id);
    fireEvent.keyDown(find(), { key: "Home" });
    expect(find().getAttribute("aria-activedescendant")).toBe(options()[0].id);
  });

  it("closes on Esc and gives focus back to the trigger", async () => {
    render(<Harness />);
    fireEvent.click(trigger());
    fireEvent.keyDown(find(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger()));
  });

  it("RT-02: offers any tool in any picker, with no refusal, and its jobs under its name", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} jobs={PICKER_JOBS.addTool} />);
    fireEvent.click(trigger());
    fireEvent.change(find(), { target: { value: "higgsfield" } });
    const higgsfield = screen.getByRole("option", { name: /Higgsfield/ });
    expect(higgsfield.getAttribute("aria-disabled")).toBeNull();
    expect(higgsfield.querySelector('[data-testid="picker-row-jobs"]')?.textContent).toBe("Video and image · MCP, API, CLI");
    expect(screen.queryByRole("note")).toBeNull();
    expect(document.body.textContent).not.toMatch(/is an AI tool|is an app/);
    fireEvent.click(higgsfield);
    expect(onChange).toHaveBeenCalledWith("higgsfield");
  });

  it("RT-02: lets Claude Code be picked as a tool, and Hermes Agent on a prompt, with no line saying where they go", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} jobs={PICKER_JOBS.addTool} />);
    fireEvent.click(trigger());
    fireEvent.change(find(), { target: { value: "claude code" } });
    fireEvent.click(screen.getByRole("option", { name: /Claude Code/ }));
    expect(onChange).toHaveBeenCalledWith("claude-code");
    cleanup();
    render(<Harness onChange={onChange} jobs={PICKER_JOBS.prompt} />);
    fireEvent.click(trigger());
    fireEvent.change(find(), { target: { value: "hermes" } });
    const hermes = screen.getByRole("option", { name: /Hermes Agent/ });
    expect(hermes.textContent).not.toContain("Add it as an agent");
    fireEvent.click(hermes);
    expect(onChange).toHaveBeenCalledWith("hermes-agent");
  });
  it("RT-02: Higgsfield's line leads with the job the picker asks for", () => {
    render(<Harness jobs={PICKER_JOBS.session} />);
    fireEvent.click(trigger());
    fireEvent.change(find(), { target: { value: "higgsfield" } });
    expect(screen.getByRole("option", { name: "Higgsfield" }).querySelector('[data-testid="picker-row-jobs"]')?.textContent).toBe("Sessions · Video and image · MCP, API, CLI");
  });

  it("RT-02: typing Sora in Add a tool finds it, marked retired, and picks it", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} jobs={PICKER_JOBS.addTool} />);
    fireEvent.click(trigger());
    expect(screen.queryByRole("option", { name: "Sora" })).toBeNull();
    fireEvent.change(find(), { target: { value: "Sora" } });
    const sora = screen.getByRole("option", { name: "Sora" });
    expect(sora.getAttribute("aria-disabled")).toBeNull();
    expect(sora.querySelector('[data-testid="picker-row-jobs"]')?.textContent).toBe("Retired 2026");
    fireEvent.click(sora);
    expect(onChange).toHaveBeenCalledWith("sora");
    expect(trigger().textContent).toBe("Sora");
  });
});
