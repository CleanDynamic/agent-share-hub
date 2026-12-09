// SW-05a Part 1: a tile let go on a step asks first: Send with Step n, Add to Session n setup (setup kinds only), Its own step.

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DROP_MENU_COPY, dropChoicesOf, setupChoiceOf, writeDropChoice, type DropWrite } from "@/lib/build/dropChoices";
import type { Step } from "@/lib/build/graph";
import type { NodeTree } from "@/lib/build/types";

import { done, mountList, pickUp, press, said, stubLayout, stubMedia } from "./ca21Harness";
import type { DropChoiceWrite } from "./BuildList";

beforeEach(stubMedia);
afterEach(() => {
  vi.useRealTimers();
  done();
});

const tileIds = () => [...document.querySelectorAll('[data-skel-kind="tile"]')].map((el) => el.getAttribute("data-skel-id") as string);
const tile = (id: string) => document.querySelector(`[data-skel-kind="tile"][data-skel-id="${id}"]`) as HTMLElement;
const grip = (id: string) => within(tile(id)).getAllByTestId("drag-handle")[0];
const step = (kind: string, filename: string | null = null) => ({ kind, filename, title: filename, defaultTitle: filename ?? kind }) as unknown as Step;

describe("which choices a drop offers (SW-05a Part 1)", () => {
  it("has no setup choice for a dataset, a prompt or a plain file: it is missing, not greyed", () => {
    for (const one of [step("dataset"), step("prompt"), step("file", "tickets.csv")]) {
      expect(setupChoiceOf(one)).toBeNull();
      expect(dropChoicesOf(setupChoiceOf(one))).toEqual(["send", "own"]);
    }
  });

  it("offers it for a skill, an instructions file and an MCP server, by its setup kind", () => {
    expect(setupChoiceOf(step("file", "SKILL.md"))).toEqual({ kind: "skill" });
    expect(setupChoiceOf(step("file", "CLAUDE.md"))).toEqual({ kind: "instructions" });
    expect(setupChoiceOf(step("tool"))).toEqual({ kind: "server" });
    expect(dropChoicesOf({ kind: "skill" })).toEqual(["send", "setup", "own"]);
  });

  it.each([
    [["dependency"], true],
    [["tool"], true],
    [["docs"], true],
    [["copied"], true],
    [["fork"], true],
    [["context"], false],
    [["dependency", "context"], false],
    [[], false],
  ])("a repository used as %j can be setup: %s", (usage, can) => {
    expect(setupChoiceOf(step("repo"), { usage })).toEqual(can ? { repo: true } : null);
  });
});

describe("writing a choice (SW-05a Part 1)", () => {
  const node = (id: string, type: string, payload: Record<string, unknown>, position: number, parent: string | null = null, children: NodeTree[] = []): NodeTree =>
    ({ id, build_id: "b", parent_id: parent, position, type, title: id, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: "", children }) as NodeTree;
  const tree = [node("p1", "prompt", { text: "a" }, 1), node("p2", "prompt", { text: "b" }, 2, null, [node("in", "dataset", { step: true }, 1, "p2")]), node("p3", "prompt", { text: "c" }, 3), node("d", "dataset", { step: true }, 4)];
  const session = { key: "s2", number: 2 };
  const drop = (over: Partial<DropWrite>): DropWrite => ({ id: "d", parentId: "p2", index: 1, topId: "p2", choice: "send", setup: null, session, ...over });
  const writers = () => ({ nest: vi.fn(() => Promise.resolve(true)), makeSetup: vi.fn(() => Promise.resolve()) });

  it("Send with Step 2 puts it inside the step where it was let go", async () => {
    const w = writers();
    await writeDropChoice(drop({}), tree, w);
    expect(w.nest).toHaveBeenCalledWith("d", "p2", 1);
    expect(w.makeSetup).not.toHaveBeenCalled();
  });

  it("Its own step puts it at the top just after the step it was let go on", async () => {
    const w = writers();
    await writeDropChoice(drop({ choice: "own" }), tree, w);
    expect(w.nest).toHaveBeenCalledWith("d", null, 2);
  });

  it("Add to Session 2 setup writes a skill through payload.setup, and a repository by its session; a nested one comes to the top first", async () => {
    const skill = writers();
    await writeDropChoice(drop({ choice: "setup", setup: { kind: "skill" } }), tree, skill);
    expect(skill.nest).not.toHaveBeenCalled();
    expect(skill.makeSetup).toHaveBeenCalledWith("d", "s2", "skill");
    const repo = writers();
    await writeDropChoice(drop({ id: "in", choice: "setup", setup: { repo: true } }), tree, repo);
    expect(repo.nest).toHaveBeenCalledWith("in", null, Number.MAX_SAFE_INTEGER);
    expect(repo.makeSetup).toHaveBeenCalledWith("in", "s2", "repo");
  });
});

describe("the drop menu on the List (SW-05a Part 1)", () => {
  const move = (x: number, y: number) =>
    act(() => {
      fireEvent(window, new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true }));
      vi.advanceTimersToNextFrame();
    });

  /** Picks the first tile up and lets it go in the middle of the third, held there long enough to be its target. */
  async function dropOnThird(setup: boolean) {
    stubLayout();
    const onDropChoice = vi.fn((_drop: DropChoiceWrite) => Promise.resolve());
    const { props } = mountList({ onDropChoice, setupChoiceOf: () => (setup ? { kind: "skill" } : null) });
    const ids = tileIds();
    await pickUp(grip(ids[0]));
    vi.useFakeTimers();
    const box = tile(ids[2]).getBoundingClientRect();
    move(150, box.y + box.height / 2);
    act(() => void vi.advanceTimersByTime(600));
    vi.useRealTimers();
    await press("Space");
    const menu = await screen.findByTestId("drop-menu");
    return { props, onDropChoice, ids, menu };
  }

  it("opens with three choices for a setup kind, and sends nothing until one is picked", async () => {
    const { props, menu } = await dropOnThird(true);
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([expect.stringMatching(/^Send with Step /), expect.stringMatching(/^Add to Session \d setup$/), "Its own step"]);
    expect(props.onNest).not.toHaveBeenCalled();
  });

  it("has no setup choice for a kind that cannot be setup", async () => {
    const { menu } = await dropOnThird(false);
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([expect.stringMatching(/^Send with Step /), "Its own step"]);
  });

  it.each([
    [0, "send", /^Sent with Step /],
    [1, "setup", /^Added to Session \d setup$/],
    [2, "own", /^Made its own step$/],
  ] as const)("picking choice %i writes %s once and says so", async (at, choice, line) => {
    const { onDropChoice, ids, menu } = await dropOnThird(true);
    fireEvent.click(within(menu).getAllByRole("menuitem")[at]);
    await waitFor(() => expect(onDropChoice).toHaveBeenCalledTimes(1));
    expect(onDropChoice.mock.calls[0][0]).toMatchObject({ id: ids[0], parentId: ids[2], choice });
    expect(onDropChoice.mock.calls[0][0].sentence).toMatch(line);
    expect(said()).toMatch(line);
    expect(screen.queryByTestId("drop-menu")).toBeNull();
  });

  it("Enter picks the focused choice", async () => {
    const { onDropChoice, menu } = await dropOnThird(true);
    const first = within(menu).getAllByRole("menuitem")[0];
    first.focus();
    fireEvent.keyDown(first, { key: "Enter", code: "Enter" });
    await waitFor(() => expect(onDropChoice).toHaveBeenCalledWith(expect.objectContaining({ choice: "send" })));
  });

  it("Escape puts the tile back: nothing is written", async () => {
    const { props, onDropChoice, ids, menu } = await dropOnThird(true);
    fireEvent.keyDown(menu, { key: "Escape", code: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("drop-menu")).toBeNull());
    expect(onDropChoice).not.toHaveBeenCalled();
    expect(props.onNest).not.toHaveBeenCalled();
    expect(said()).toBe(DROP_MENU_COPY.putBack(said()?.replace(" is back where it was.", "") ?? ""));
    expect(tileIds()[0]).toBe(ids[0]);
  });
});
