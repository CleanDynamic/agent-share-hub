// LP-06: each group made by hand, through its questions, draws what the sample build draws. `bare` is the CLI build with its links and the
// facts that say the same taken out, and `plain` the build that never had the pieces.

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { MAP_VISUALISER_BUILDS } from "../../../../e2e/fixtures/map-visualiser";
import { CLI_LINKS } from "../../../../e2e/fixtures/map-visualiser/loops";
import { BuildLinksProvider } from "@/components/build/DefinedLinks";
import { buildLinksOf, type BuildLink } from "@/lib/build/buildLinks";
import { withLink } from "@/lib/build/buildLinkWrites";
import { linkGroupsOf, type BesideGroup, type LinkBuild, type LoopGroup, type StartedGroup } from "@/lib/build/linkGroups";
import type { LinkAsk, MadeLink } from "@/lib/build/linkMaking";
import { nestNodes } from "@/lib/build/nodes";
import { builtBySession } from "@/lib/build/placement";
import { partNamesOf } from "@/lib/build/workstreams";
import { readerViewOf } from "@/pages/site/build/readerView";

import { LinkMaking, type LinkMakingAdds } from "./LinkMaking";

type Raw = Record<string, unknown>;
function buildOf(name: "cli" | "cli-plain", bare = false): { making: Raw; whole: LinkBuild; links: BuildLink[] } {
  const { build, nodes } = MAP_VISUALISER_BUILDS[name];
  const { links: _links, ...rest } = build.making as unknown as Raw;
  const meta = Object.fromEntries(Object.entries(rest.sessions_meta as Record<string, Raw>).map(([key, { parallelWith: _beside, ...entry }]) => [key, entry]));
  const making = bare ? { ...rest, sessions_meta: meta } : (build.making as unknown as Raw);
  const rows = bare ? nodes.map((node) => ({ ...node, payload: Object.fromEntries(Object.entries((node.payload ?? {}) as Raw).filter(([key]) => key !== "defines")) })) : nodes;
  const tree = nestNodes(rows as never);
  const view = readerViewOf({ making: making as never }, tree, new Map())!;
  const steps = view.steps.map((entry) => entry.step);
  return { making, links: buildLinksOf(making), whole: { steps, groups: view.map.groups, outputs: view.map.outputs, built: [...builtBySession(tree, steps).values()].flat(), partOf: partNamesOf(making as never, view.map.groups) } };
}
const cli = buildOf("cli");
const bare = buildOf("cli", true);
const plain = buildOf("cli-plain", true);
const fixture = linkGroupsOf(cli.links, cli.whole, { builder: true });

const id = (of: typeof bare, number: string) => of.whole.steps.find((step) => step.number === number)!.id;
const key = (of: typeof bare, number: number) => of.whole.groups!.find((group) => group.number === number)!.key!;

let onSave = vi.fn<(made: MadeLink) => void>();
let onClose = vi.fn();
const open = (of: typeof bare, ask: LinkAsk, adds?: LinkMakingAdds) => {
  render(<BuildLinksProvider making={of.making} build={of.whole} edits={{ save: vi.fn(), remove: vi.fn(), ask: vi.fn() }}><LinkMaking ask={ask} onSave={onSave} onClose={onClose} adds={adds} /></BuildLinksProvider>);
  return screen.getByTestId("link-making");
};
const next = () => fireEvent.click(screen.getByTestId("progression-next"));
const done = () => fireEvent.click(screen.getByTestId("progression-primary"));
const radio = (name: RegExp) => fireEvent.click(screen.getByRole("radio", { name }));
const tick = (name: RegExp) => fireEvent.click(screen.getByRole("checkbox", { name }));
const type = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const eyebrow = () => screen.getByTestId("progression-eyebrow").textContent;
const pick = async (name: string, option: RegExp) => {
  fireEvent.keyDown(screen.getByRole("button", { name }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitemradio", { name: option }));
};
/** The group the build draws once the link is saved, as the page works it out. */
const drawn = (of: typeof bare) => {
  const [made] = onSave.mock.calls[0];
  const links = buildLinksOf(withLink(of.making, made.link));
  return { made, groups: linkGroupsOf(links, of.whole, { builder: true }), group: linkGroupsOf(links, of.whole, { builder: true }).byId.get(made.link.id)! };
};

beforeEach(() => {
  onSave = vi.fn();
  onClose = vi.fn();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LP-06 Part 2: Ran beside other sessions", () => {
  it("in two questions, makes the group the sample build draws", () => {
    const dialog = open(bare, { kind: "beside", session: key(bare, 4) });
    expect(dialog.textContent).toContain("Session 4 · Codex · Wire the commands");
    expect(eyebrow()).toBe("Ran beside other sessions · Question 1 of 2");
    // The ones with a branch of their own first, then the nearest: each with its branch, and its part or its date.
    expect(within(dialog).getAllByTestId("check-row").slice(0, 4).map((row) => row.textContent)).toEqual([expect.stringMatching(/^Session 5 · Cursor · Teststest\/v1-fixtures · \d+ Nov$/), "Session 6 · Claude Code · Errors people can readfix/error-messages · in Part 3", expect.stringMatching(/^Session 3 · Claude Code · The schema\d+ Nov$/), expect.stringMatching(/^Session 2 · Cursor · Old issues\d+ Nov · in Part 1$/)]);
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(true);
    tick(/^Session 6/);
    tick(/^Session 5/);
    next();
    // Step 14 takes in all three branches, so it is there to say yes to.
    expect((screen.getByRole("radio", { name: /^Step 14 · Merge the three branches/ }) as HTMLInputElement).checked).toBe(true);
    done();
    const { group, made, groups } = drawn(bare);
    const wanted = fixture.byId.get(CLI_LINKS.beside) as BesideGroup;
    const facts = ({ name, source, joined, members }: BesideGroup) => ({ name, source, joined, members: members.map(({ session: _session, ...member }) => member) });
    expect(facts(group as BesideGroup)).toEqual(facts(wanted));
    expect([...groups.aboveSession.keys()]).toEqual([key(bare, 4)]);
    expect(made.link).toMatchObject({ kind: "parallel", intent: "recorded", source: "you_said" });
    expect(made.addStep).toBeUndefined();
    // Each member's own facts say it too.
    const meta = withLink(bare.making, made.link).sessions_meta as Record<string, { parallelWith?: string[] }>;
    expect([4, 5, 6].map((n) => [...(meta[key(bare, n)].parallelWith ?? [])].sort())).toEqual([[5, 6], [4, 6], [4, 5]].map((others) => others.map((n) => key(bare, n)).sort()));
  });

  it("adds a manual step with the sessions' branches as its inputs, after the last of them", () => {
    open(bare, { kind: "beside", session: key(bare, 4) });
    tick(/^Session 5/);
    next();
    radio(/^Add a step for it/);
    expect(screen.getByText("A manual step with the two sessions as inputs")).toBeTruthy();
    done();
    expect(onSave.mock.calls[0][0].addStep).toEqual({ uses: [{ kind: "branch", node_id: key(bare, 4) }, { kind: "branch", node_id: key(bare, 5) }], afterId: id(bare, "14"), session: key(bare, 5), sessions: 2 });
  });

  it.each([[/^It didn't/, "not_applicable", "separate"], [/^Not recorded/, "not_recorded", "not_recorded"]] as const)("%s", (name, stored, joined) => {
    open(plain, { kind: "beside", session: key(plain, 4) });
    // A build with no branches: a row says its date alone, and nothing is made up for the rest.
    tick(/^Session 5/);
    next();
    expect(screen.getByText("A manual step. No branch was recorded to be its input")).toBeTruthy();
    radio(name);
    done();
    const { made, group } = drawn(plain);
    expect(made.link.joinedIn).toBe(stored);
    expect(group).toMatchObject({ kind: "beside", name: "2 sessions ran beside each other", joined });
  });

  it("opens again on the answers a session's group holds, and keeps its id", () => {
    open(cli, { kind: "beside", session: key(cli, 5) });
    expect(eyebrow()).toBe("Ran beside other sessions · Review");
    expect(screen.getAllByTestId("review-row").map((row) => row.textContent)).toEqual([expect.stringContaining("Session 4, Session 6"), expect.stringContaining("Step 14 · Merge the three branches")]);
    fireEvent.click(screen.getByTestId("progression-save"));
    const { fromFacts: _facts, ...was } = cli.links.find((link) => link.id === CLI_LINKS.beside)!;
    expect(onSave.mock.calls[0][0].link).toEqual(was);
  });
});

describe("LP-06 Part 3: Repeats", () => {
  const turns = ["15", "16", "17", "18"];
  const repeats = (of: typeof bare, numbers = turns): LinkAsk => ({ kind: "repeats", steps: numbers.map((number) => id(of, number)) });

  it("in three questions, from a file read as text, makes the loop the sample build draws", async () => {
    const dialog = open(bare, repeats(bare));
    expect(dialog.textContent).toContain("4 steps selected · Session 6");
    expect(eyebrow()).toBe("Repeats · Question 1 of 3");
    radio(/^A file in the project/);
    expect((screen.getByTestId("progression-next") as HTMLButtonElement).disabled).toBe(true);
    await pick("File", /^\.claude\/settings\.json/);
    next();
    expect(screen.getByTestId("progression-help").textContent).toBe("Filled from .claude/settings.json where it could be read.");
    expect(["When", "Then", "Continue", "Stop", "What repeats?"].map((label) => (screen.getByLabelText(label) as HTMLInputElement).value)).toEqual(["Claude Code stops", "The review agent starts", "", "", ""]);
    type("When", "Claude Code stops after a change");
    type("Then", "A review agent reads the diff");
    type("Continue", "When the review asks for changes");
    type("Stop", "After 3 reviews, or when the builder stops it");
    type("What repeats?", "reviews");
    next();
    // The file it was read from is ticked; the agent the hook starts is a second one, picked here.
    expect((screen.getByRole("checkbox", { name: /^\.claude\/settings\.json/ }) as HTMLInputElement).checked).toBe(true);
    tick(/^\.claude\/agents\/review\.md/);
    done();
    const { made, group, groups } = drawn(bare);
    const wanted = fixture.byId.get(CLI_LINKS.reviews) as LoopGroup;
    const facts = ({ name, source, lines, turns: drawnTurns, joined, link }: LoopGroup) => ({ name, source, lines, turns: drawnTurns.map(({ id: turn, n }) => [turn, n]), joined, definition: link.definition, limit: link.limit, rule: link.rule });
    expect(facts(group as LoopGroup)).toEqual(facts(wanted));
    expect([...groups.aboveStep.keys()]).toEqual([id(bare, "15")]);
    expect(made.defines).toHaveLength(2);
    expect(made.defines?.[0]).toBe(wanted.link.definition?.node);
  });

  it("I asked each time stops there: one question, and nothing is made", () => {
    open(plain, repeats(plain, ["9", "10"]));
    radio(/^I asked each time/);
    expect(eyebrow()).toBe("Repeats · Question 1 of 1");
    expect(screen.queryByTestId("progression-next")).toBeNull();
    done();
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("Describe it instead fills the lines from the words, and is said by the builder", () => {
    open(plain, repeats(plain, ["9", "10"]));
    radio(/^Describe it instead/);
    type("What happened", "When a review came back, I fixed it. Repeat until there were no changes.");
    next();
    expect(screen.getByTestId("progression-help").textContent).toBe("Filled from your description where it could be read.");
    expect(["When", "Then", "Stop"].map((label) => (screen.getByLabelText(label) as HTMLInputElement).value)).toEqual(["A review came back", "I fixed it", "Until there were no changes"]);
    next();
    done();
    const { made, group } = drawn(plain);
    expect(made.link).toMatchObject({ kind: "repeats", source: "you_said", intent: "recorded", rule: { when: "a review came back", then: "I fixed it", stop: "until there were no changes" } });
    expect(made.link).not.toHaveProperty("what");
    expect(made.link).not.toHaveProperty("definition");
    expect(group).toMatchObject({ name: "These steps repeat", source: "Recorded · You said" });
    expect(made.defines).toEqual([]);
  });

  it("the harness's own loop is built in, and a stop in figures is its limit", () => {
    open(plain, repeats(plain, ["9", "10"]));
    radio(/^The harness's own loop/);
    next();
    type("Stop", "After 5 times");
    next();
    done();
    expect(onSave.mock.calls[0][0].link).toMatchObject({ source: "built_in", intent: "set_up", rule: { stop: "after 5 times" }, limit: { n: 5, of: "times" } });
  });

  it("Edit opens its answers, never asks whether it is a loop, and saves what was there unchanged", () => {
    open(cli, { kind: "edit", id: CLI_LINKS.reviews });
    expect(screen.getByTestId("link-making").textContent).toContain("4 turns · Session 6");
    fireEvent.click(screen.getByRole("button", { name: /^Edit: What made it repeat\?|What made it repeat/ }));
    expect(screen.queryByRole("radio", { name: /^I asked each time/ })).toBeNull();
    next();
    fireEvent.click(screen.getByTestId("progression-save"));
    const [made] = onSave.mock.calls[0];
    expect(made.link).toEqual(cli.links.find((link) => link.id === CLI_LINKS.reviews));
    // The file's first version, which two turns used, still says that it defined them.
    const said = MAP_VISUALISER_BUILDS.cli.nodes.filter((node) => ((node.payload as Raw).defines as string[] | undefined)?.includes(CLI_LINKS.reviews)).map((node) => node.id);
    expect(said).toHaveLength(3);
    expect([...(made.defines ?? [])].sort()).toEqual([...said].sort());
  });

  it("a line the builder cleared stays cleared: Edit never reads the file again by itself", () => {
    const { when: _cleared, ...rule } = cli.links.find((link) => link.id === CLI_LINKS.reviews)!.rule!;
    const stored = (cli.making.links as Raw[]).map((link) => (link.id === CLI_LINKS.reviews ? { ...link, rule } : link));
    open({ ...cli, making: { ...cli.making, links: stored } }, { kind: "edit", id: CLI_LINKS.reviews });
    expect(screen.getByTestId("link-making").textContent).not.toContain("When: ");
    fireEvent.click(screen.getByTestId("progression-save"));
    expect(onSave.mock.calls[0][0].link.rule).toEqual(rule);
  });

  it("a file added over the window is the one picked", () => {
    const file = vi.fn();
    const ask = repeats(plain, ["9", "10"]);
    const at = (of: typeof bare) => <BuildLinksProvider making={of.making} build={of.whole}><LinkMaking ask={ask} onSave={onSave} onClose={onClose} adds={{ file }} /></BuildLinksProvider>;
    const { rerender } = render(at(plain));
    radio(/^A file in the project/);
    fireEvent.click(screen.getByRole("button", { name: "Add the file" }));
    expect(file).toHaveBeenCalled();
    const added = { ...plain.whole.steps[0], id: "added", number: "18", kind: "code" as const, title: null, filename: "loop.sh", text: "for i in {1..3}; do claude -p fix; done", codeView: undefined };
    rerender(at({ ...plain, whole: { ...plain.whole, steps: [...plain.whole.steps, added] } }));
    expect(screen.getByRole("button", { name: "File" }).textContent).toContain("loop.sh");
    next();
    expect((screen.getByLabelText("Stop") as HTMLInputElement).value).toBe("After 3 times");
  });
});

describe("LP-06 Part 4: Agents this step started", () => {
  it("in three questions, makes the fan-out the sample build draws", () => {
    const dialog = open(bare, { kind: "started", step: id(bare, "3") });
    expect(dialog.textContent).toContain("Step 3 · Find every open issue about config");
    expect(eyebrow()).toBe("Agents this step started · Question 1 of 3");
    type("Agents: number", "20");
    next();
    tick(/^Issue reader · v1/);
    tick(/^Repro writer · v1/);
    type("How many started from Issue reader", "14");
    type("How many started from Repro writer", "6");
    radio(/^Chosen during the work/);
    next();
    radio(/^config-issues\.md/);
    done();
    const { group, groups } = drawn(bare);
    const wanted = fixture.byId.get(CLI_LINKS.fanOut) as StartedGroup;
    // Only where it was read is its own: the sample was read from its session, and this is what the builder said.
    const facts = ({ name, step, setups, shares, about, reported, joined, tasks, conversations }: StartedGroup) => ({ name, step: step?.id, setups, shares, about, reported, joined, tasks, conversations: conversations.length });
    expect(facts(group as StartedGroup)).toEqual(facts(wanted));
    expect((group as StartedGroup).coverage).toBe(wanted.coverage.replace(wanted.source, "Recorded · You said"));
    expect([...groups.inStep.keys()]).toEqual([id(bare, "3")]);
  });

  it("needs no conversation and no setup, and says what was not recorded", () => {
    open(plain, { kind: "started", step: id(plain, "3") });
    fireEvent.click(screen.getByRole("button", { name: "Chosen during the work" }));
    next();
    radio(/^Paste the list/);
    type("Paste the list", "1. Read issue 212\n- Read issue 230\n\n");
    next();
    radio(/^Not recorded/);
    done();
    const { made, group } = drawn(plain);
    expect(made.link).toMatchObject({ kind: "each", intent: "recorded", source: "you_said", counts: { reported: "chosen_during", atOnce: "not_recorded" }, tasks: ["Read issue 212", "Read issue 230"], joinedIn: "not_recorded" });
    expect(group).toMatchObject({ name: "Starts one for each", about: "2 tasks · How many agents: Chosen during the work", joined: "not_recorded" });
  });

  it("a setup added over the window is ticked", async () => {
    const setup = vi.fn();
    const ask: LinkAsk = { kind: "started", step: id(plain, "3") };
    const at = (of: typeof bare) => <BuildLinksProvider making={of.making} build={of.whole}><LinkMaking ask={ask} onSave={onSave} onClose={onClose} adds={{ setup }} /></BuildLinksProvider>;
    const { rerender } = render(at(plain));
    next();
    fireEvent.click(screen.getByRole("button", { name: "+ Add a setup" }));
    expect(setup).toHaveBeenCalled();
    const agent = { ...bare.whole.steps[0], id: "agent", number: "18", kind: "agent" as const, title: "Issue reader" };
    rerender(at({ ...plain, whole: { ...plain.whole, steps: [...plain.whole.steps, agent] } }));
    await waitFor(() => expect((screen.getByRole("checkbox", { name: /^Issue reader/ }) as HTMLInputElement).checked).toBe(true));
  });
});
