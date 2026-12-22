// CN-08 H32: the header's search groups what it finds: Builds, Steps, Posts, People, under Search and before Jump to.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { FoundGroup } from "@/lib/search/headerResults";

import { HeaderJumpSearch } from "./HeaderJumpSearch";

const GROUPS: FoundGroup[] = [
  { heading: "Builds", rows: [{ label: "Ticket router", line: "@kit", href: "/b2/ticket-router" }] },
  { heading: "Steps", rows: [{ label: "Plan the ticket router", line: "Step 1 · Ticket router", href: "/b2/ticket-router#node-plan" }] },
  { heading: "People", rows: [{ label: "Rowan Router", line: "@rowan", href: "/profile/rowan" }] },
];

let address = "";
function Where() {
  const { pathname, hash } = useLocation();
  address = `${pathname}${hash}`;
  return null;
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const open = (find: (query: string) => Promise<FoundGroup[]>, onSubmit = vi.fn()) => {
  render(<MemoryRouter><Where /><HeaderJumpSearch signedIn={false} onSubmit={onSubmit} find={find} /></MemoryRouter>);
  const field = screen.getByRole("combobox");
  fireEvent.focus(field);
  return { field, onSubmit };
};
const type = async (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  await act(async () => void (await vi.advanceTimersByTimeAsync(300)));
};
const headings = () => screen.getAllByRole("presentation").map((heading) => heading.textContent);

it("groups the results, a step as its title, its number and its build", async () => {
  const { field } = open(async () => GROUPS);
  await type(field, "router");
  expect(headings()).toEqual(["Search", "Builds", "Steps", "People"]);
  expect(screen.getByRole("option", { name: /Plan the ticket router/ }).textContent).toBe("Plan the ticket routerStep 1 · Ticket router");
});

it("reaches a step by the arrow keys and opens it with Enter", async () => {
  const { field } = open(async () => GROUPS);
  await type(field, "router");
  for (let i = 0; i < 3; i += 1) fireEvent.keyDown(field, { key: "ArrowDown" });
  expect(field.getAttribute("aria-activedescendant")).toBe(screen.getByRole("option", { selected: true }).id);
  expect(screen.getByRole("option", { selected: true }).textContent).toContain("Plan the ticket router");
  fireEvent.submit(screen.getByRole("search"));
  expect(address).toBe("/b2/ticket-router#node-plan");
});

it("asks once typing stops, not for a single letter, and never shows an older search's results", async () => {
  const find = vi.fn(async (query: string) => (query === "router" ? GROUPS : []));
  const { field } = open(find);
  await type(field, "r");
  expect(find).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "rout" } });
  await type(field, "router");
  expect(find).toHaveBeenCalledTimes(1);
  fireEvent.change(field, { target: { value: "routers" } });
  expect(headings()).toEqual(["Search"]);
});

it("still searches all builds on Enter, and stands when nothing answers", async () => {
  const { field, onSubmit } = open(async () => Promise.reject(new Error("down")));
  await type(field, "router");
  expect(headings()).toEqual(["Search"]);
  fireEvent.submit(screen.getByRole("search"));
  expect(onSubmit).toHaveBeenCalledWith("router");
});
