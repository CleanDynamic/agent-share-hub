// LP-09 Part 5: a loop whose file gets a version 3: what its window says, the lines read again beside the ones it has, and what is saved.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../../e2e/fixtures/map-visualiser/loops";
import { BuildLinksProvider, UsedVersion } from "@/components/build/DefinedLinks";
import { GroupWindow } from "@/components/build/GroupWindow";
import type { BuildLink } from "@/lib/build/buildLinks";
import type { LinkBuild } from "@/lib/build/linkGroups";
import type { LinkAsk, MadeLink } from "@/lib/build/linkMaking";
import { nestNodes } from "@/lib/build/nodes";
import { builtBySession } from "@/lib/build/placement";
import { readerViewOf } from "@/pages/site/build/readerView";

import { LinkMaking } from "./LinkMaking";

type Raw = Record<string, unknown>;
const { build, nodes } = MAP_VISUALISER_BUILDS.cli;
const rows = nodes as unknown as (Raw & { id: string; title: string; payload: Raw })[];
const stored = (build.making.links as unknown as Raw[]).find((link) => link.id === CLI_LINKS.reviews) as Raw & { definition: { node: string } };
const [two, one] = [stored.definition.node, rows.find((row) => row.id === stored.definition.node)!.payload.based_on as string];
const HOOK = '{ "hooks": { "SubagentStop": [{ "hooks": [{ "type": "agent", "agent": "reviewer" }] }] } }';

function wholeOf(list: readonly Raw[], making: Raw): LinkBuild {
  const tree = nestNodes(list as never);
  const view = readerViewOf({ making: making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  return { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat() };
}
const plain = wholeOf(rows, build.making as unknown as Raw);
const idOf = (number: string) => plain.steps.find((step) => step.number === number)!.id;
/** The build with this much of its loop changed, and a version 3 of the file with these lines. */
function having(change: Raw = {}, source: string | null = HOOK) {
  const loop = Object.fromEntries(Object.entries({ ...stored, ...change }).filter(([, value]) => value !== undefined));
  const making = { ...(build.making as unknown as Raw), links: [loop] };
  const third = { ...rows.find((row) => row.id === two)!, id: "settings-3", position: 9_000, payload: { ...rows.find((row) => row.id === two)!.payload, source, based_on: two, made_by: idOf("19") } };
  return { making, whole: wholeOf(source === null ? rows : [...rows, third], making) };
}

const ask = vi.fn<(asked: LinkAsk) => void>();
const [save, onSave, onClose] = [vi.fn<(link: BuildLink) => void>(), vi.fn<(made: MadeLink) => void>(), vi.fn()];
const drawn = ({ making, whole }: ReturnType<typeof having>, what: ReactElement, builder = true) =>
  render(<BuildLinksProvider making={making} build={whole} edits={builder ? { save, remove: vi.fn(), ask } : undefined}>{what}</BuildLinksProvider>);
const window_ = (of: ReturnType<typeof having>, builder = true) => drawn(of, <GroupWindow id={CLI_LINKS.reviews} onClose={onClose} onGo={vi.fn()} />, builder);
const again = (of: ReturnType<typeof having>) => {
  drawn(of, <LinkMaking ask={{ kind: "edit", id: CLI_LINKS.reviews, again: true }} onSave={onSave} onClose={onClose} />);
  return screen.getByTestId("link-making");
};
const lines = () => screen.getAllByTestId("read-again-line").map((line) => [within(line).getByTestId("line-now").textContent, within(line).getByRole<HTMLTextAreaElement>("textbox").value]);

describe("LP-09: a loop's window", () => {
  beforeEach(() => [ask, save, onSave, onClose].forEach((fn) => fn.mockClear()));
  afterEach(cleanup);

  it("with no newer version, the builder and a reader see which version the lines are from, and that older turns used another", () => {
    for (const builder of [true, false]) {
      window_(having({}, null), builder);
      expect(screen.getByTestId("group-window-lines-from").textContent).toBe("From settings.json, version 2");
      expect(screen.getByTestId("group-window-older").textContent).toBe("Older turns used version 1");
      expect(within(screen.getByTestId("group-window-definition")).getByText("version 2")).toBeTruthy();
      expect(screen.queryByTestId("group-window-newer")).toBeNull();
      cleanup();
    }
  });

  it("with a version 3, the builder is told and can read the lines again; a reader is not told", () => {
    window_(having());
    expect(screen.getByTestId("group-window-newer").textContent).toBe("settings.json has a version 3. These lines are from version 2. Read the lines again");
    expect(screen.queryByTestId("group-window-lines-from")).toBeNull();
    // The lines are the ones it had.
    expect(within(screen.getByTestId("group-window-members")).getByText("Claude Code stops after a change")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Read the lines again" }));
    expect(ask).toHaveBeenCalledWith({ kind: "edit", id: CLI_LINKS.reviews, again: true });
    cleanup();
    window_(having(), false);
    expect(screen.getByTestId("group-window-lines-from").textContent).toBe("From settings.json, version 2");
    expect(screen.queryByTestId("group-window-newer")).toBeNull();
    expect(screen.queryByText("Read the lines again")).toBeNull();
  });

  it("a loop with no rule_from says neither, as before LP-09", () => {
    for (const builder of [true, false]) {
      window_(having({ rule_from: undefined }), builder);
      expect(screen.queryByTestId("group-window-newer")).toBeNull();
      expect(screen.queryByTestId("group-window-lines-from")).toBeNull();
      cleanup();
    }
  });

  it("each turn's window says which version it used", () => {
    drawn(having(), <>{["15", "16", "17", "18", "19"].map((n) => <div key={n} data-testid={`w${n}`}><UsedVersion id={idOf(n)} /></div>)}</>, false);
    expect(["15", "16", "17", "18", "19"].map((n) => screen.getByTestId(`w${n}`).textContent)).toEqual([...Array(3).fill("Used version 1 of settings.json"), "Used version 2 of settings.json", ""]);
  });
});

describe("LP-09: Read the lines again", () => {
  beforeEach(() => [ask, save, onSave, onClose].forEach((fn) => fn.mockClear()));
  afterEach(cleanup);

  it("puts the new lines beside the ones the loop has, keeps the ones it can't read, and closing stores nothing", () => {
    const flow = again(having());
    expect(screen.getByTestId("progression-title").textContent).toBe("When did it go round again, and when did it stop?");
    expect(within(flow).getAllByText("Now")).toHaveLength(4);
    expect(within(flow).getAllByText("Version 3")).toHaveLength(4);
    expect(lines()).toEqual([
      ["NowClaude Code stops after a change", "A subagent stops"],
      ["NowA review agent reads the diff", "The reviewer agent starts"],
      ["NowWhen the review asks for changes", "When the review asks for changes"],
      ["NowAfter 3 reviews, or when the builder stops it", "After 3 reviews, or when the builder stops it"],
    ]);
    expect(screen.getAllByTestId("line-kept").map((line) => line.textContent)).toEqual(Array(2).fill("Version 3 doesn't give this line. It stays as it is now."));
    fireEvent.click(within(flow).getByRole("button", { name: /^Close/ }));
    expect(onClose).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("confirming saves the lines and where they are from, and neither the definition nor any turn's version", () => {
    again(having());
    fireEvent.click(screen.getByRole("button", { name: "Save these lines" }));
    const { link } = onSave.mock.calls[0][0];
    expect(link.rule).toEqual({ when: "a subagent stops", then: "the reviewer agent starts", continue: "the review asks for changes", stop: "after 3 reviews, or when the builder stops it" });
    expect(link).toMatchObject({ ruleFrom: { node: "settings-3", version: "3" }, definition: { node: two, version: "2" }, limit: { n: 3, of: "cycles" }, source: "file", intent: "set_up" });
    expect(link.parts.map((part) => "node" in part && part.node)).toEqual(["15", "16", "17", "18"].map(idOf));
  });

  it("a line the builder edited is still there after version 3, beside the new one", () => {
    const mine = { when: "Claude Code stops", then: "I read the diff myself" };
    window_(having({ rule: mine }));
    expect(within(screen.getByTestId("group-window-members")).getByText("I read the diff myself")).toBeTruthy();
    cleanup();
    again(having({ rule: mine }));
    expect(lines()[1]).toEqual(["NowI read the diff myself", "The reviewer agent starts"]);
    // The fields are the builder's: what they put back is what is saved.
    fireEvent.change(screen.getByRole("textbox", { name: "Then, version 3" }), { target: { value: "I read the diff myself" } });
    fireEvent.click(screen.getByRole("button", { name: "Save these lines" }));
    expect(onSave.mock.calls[0][0].link).toMatchObject({ rule: { when: "a subagent stops", then: "I read the diff myself" }, ruleFrom: { version: "3" } });
  });

  it("when no line can be read it says so and offers nothing to save", () => {
    again(having({}, "not json"));
    expect(screen.getByTestId("progression-help").textContent).toBe("No line could be read from settings.json, version 3. The lines stay as they are.");
    expect(screen.queryByTestId("read-again-line")).toBeNull();
    expect(screen.queryByText("Save these lines")).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>("When").value).toBe("Claude Code stops after a change");
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(onSave.mock.calls[0][0].link).toMatchObject({ ruleFrom: { node: two, version: "2" }, definition: { node: two, version: "2" } });
  });

  it("Edit on its own reads nothing from the file it names: a cleared line stays cleared, and an older version still has its name", () => {
    const of = having({ definition: { node: one, version: "1" }, rule: { when: "Claude Code stops" } });
    drawn(of, <LinkMaking ask={{ kind: "edit", id: CLI_LINKS.reviews }} onSave={onSave} onClose={onClose} start="made" />);
    expect(within(screen.getByTestId("link-made")).getByText(/settings\.json/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("progression-next"));
    expect(screen.getByLabelText<HTMLInputElement>("Then").value).toBe("");
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.click(screen.getByTestId("progression-next"));
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(onSave.mock.calls[0][0].link).toMatchObject({ rule: { when: "Claude Code stops" }, definition: { node: one, version: "1" }, ruleFrom: { node: two, version: "2" } });
  });
});
