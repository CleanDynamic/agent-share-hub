// LP-04 Part 2: the build's links in AG-08's sentence editor, with steps and sessions as chips.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { buildLinksOf, type BuildLink } from "@/lib/build/buildLinks";
import { withLink, withoutLink } from "@/lib/build/buildLinkWrites";
import { groupKey } from "@/lib/build/graph";
import type { Making } from "@/lib/build/making";
import { nestNodes } from "@/lib/build/nodes";
import { linkPiecesOf } from "@/lib/build/linkPieces";
import { builtBySession } from "@/lib/build/placement";
import type { BuildNode } from "@/lib/build/types";
import { readerViewOf } from "@/pages/site/build/readerView";
import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";

import { BuildSentences, ReadSentence, type SentencePieces } from "./BuildSentences";

const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const tree = nestNodes(nodes as unknown as BuildNode[]);
const view = readerViewOf({ making: build.making as unknown as Making as never }, tree, new Map())!;
const steps = view.steps.map((entry) => entry.step);
const sessions = view.map.groups ?? [];
const from: SentencePieces = { pieces: linkPiecesOf({ steps, groups: sessions, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() }), sessions, steps };
const links = buildLinksOf(build.making);
const of = (kind: string) => links.find((link) => link.kind === kind) as BuildLink;

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false, onchange: null }));
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The editor over `making` as the writer leaves it, so what it shows is what was stored. */
function edit(start: Record<string, unknown>, shows: (link: BuildLink) => boolean = () => true) {
  let making = start;
  function Page() {
    const [now, setNow] = useState(start);
    making = now;
    return <BuildSentences links={buildLinksOf(now).filter(shows)} from={from} about={of("parallel").parts} phone={false} onChange={(link) => setNow((was) => withLink(was, link))} onRemove={(id) => setNow((was) => withoutLink(was, id))} />;
  }
  render(<Page />);
  return () => buildLinksOf(making);
}
const sentences = () => screen.getAllByTestId("sentence").map((row) => row.querySelector("p")?.textContent);
const press = (element: HTMLElement) => {
  fireEvent.pointerDown(element, { button: 0, ctrlKey: false, pointerType: "mouse" });
  fireEvent.keyDown(element, { key: "Enter" });
};
const choose = async (chip: HTMLElement, name: string | RegExp) => {
  press(chip);
  fireEvent.click(await screen.findByRole("menuitem", { name }));
};

describe("LP-04: a build's sentences", () => {
  it("reads every group of the sample build, with its pieces by name", () => {
    const text = (link: BuildLink) => {
      const { container, unmount } = render(<ReadSentence link={link} pieces={from.pieces} />);
      const said = container.textContent;
      unmount();
      return said;
    };
    expect(text(of("combines"))).toBe("1.2, 1.3 and 1.4 were combined in config-audit.md.");
    expect(text(of("each"))).toBe("Step 3 started one Issue reader v1 or Repro writer v1 for each task. Their replies were combined in config-issues.md.");
    expect(text(of("parallel"))).toBe("Session 4, Session 5 and Session 6 ran beside each other. Their work came together in Step 14.");
    expect(text(of("repeats"))).toBe("Reviews repeat in Step 15, Step 16, Step 17 and Step 18 and stop after 3 review cycles.");
  });

  it("a chip goes to its piece for a reader", () => {
    const onOpen = vi.fn();
    render(<ReadSentence link={of("parallel")} pieces={from.pieces} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Which one: Session 5" }));
    expect(onOpen).toHaveBeenCalledWith(of("parallel").parts[1]);
    fireEvent.click(screen.getByRole("button", { name: "Which one: Step 14" }));
    expect(onOpen).toHaveBeenLastCalledWith({ type: "step", node: (of("parallel").joinedIn as { node: string }).node });
  });

  it("changes a session, and where the work came together", async () => {
    const stored = edit(build.making as Record<string, unknown>, (link) => link.kind === "parallel");
    await choose(screen.getByRole("button", { name: "Which one: Session 6" }), /^Session 7/);
    expect(sentences()[0]).toContain("Session 4, Session 5 and Session 7");
    expect(stored().find((link) => link.kind === "parallel")?.parts[2]).toEqual({ type: "session", key: groupKey(sessions[6]) });
    await choose(screen.getByRole("button", { name: "Where it came together: Step 14" }), "Not recorded");
    expect(stored().find((link) => link.kind === "parallel")).not.toHaveProperty("joinedIn");
  });

  it("offers the new starts, and stores a sentence once it says enough", async () => {
    const stored = edit({});
    press(screen.getByRole("button", { name: "+ Add a sentence" }));
    expect((await screen.findAllByRole("menuitem")).map((row) => row.textContent)).toEqual(["These steps repeat…", "These sessions ran beside each other…", "This step started one for each…", "Someone waits for…", "The work is combined in…", "Something else, in your words"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "These steps repeat…" }));
    expect(stored()).toEqual([]);
    expect(sentences()[0]).toContain("Choose steps");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await choose(screen.getByRole("button", { name: "Which one: Choose steps" }), /^Step 15/);
    await choose(screen.getByRole("button", { name: "Which one: Add" }), /^Step 16/);
    expect(stored()).toMatchObject([{ kind: "repeats", parts: [{ type: "step", node: steps[14].id }, { type: "step", node: steps[15].id }], source: "you_said", intent: "recorded" }]);
  });

  it("keeps the builder's own words as text, and takes a sentence out", async () => {
    const stored = edit({});
    await choose(screen.getByRole("button", { name: "+ Add a sentence" }), "Something else, in your words");
    const box = within(screen.getByTestId("sentence-editor")).getByLabelText("What happened");
    fireEvent.change(box, { target: { value: "Run <b>it</b> twice" } });
    fireEvent.blur(box);
    await waitFor(() => expect(stored()).toHaveLength(1));
    expect(sentences()[0]).toBe("Run <b>it</b> twice.");
    expect(document.querySelector("b")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove this sentence" }));
    expect(stored()).toEqual([]);
  });

  it("writes what repeats, when it stops and its limit", () => {
    const stored = edit(build.making as Record<string, unknown>, (link) => link.kind === "repeats");
    fireEvent.click(screen.getByRole("button", { name: /^Edit: Reviews repeat/ }));
    const type = (label: string, value: string) => {
      const box = within(screen.getByTestId("sentence-editor")).getByLabelText(label);
      fireEvent.change(box, { target: { value } });
      fireEvent.blur(box);
    };
    type("What repeats?", "");
    type("Stop", "when I stop it");
    type("Limit: number", "5");
    const loop = stored().find((link) => link.kind === "repeats");
    expect(loop).toMatchObject({ limit: { n: 5, of: "cycles" }, rule: { when: "Claude Code stops after a change", stop: "when I stop it" } });
    expect(loop?.what).toBeUndefined();
  });
});
