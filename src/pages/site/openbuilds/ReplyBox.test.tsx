// UX-06 Part 2: the reply box. Someone else's work cannot be attached and Mention instead puts their handle in the box; the reply is
// in the thread at once; a refusal from the authorship rule shows its words unchanged and keeps the content; a reply about a step
// says so and saves the step.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PostThread } from "@/lib/openbuilds/types";

const createReply = vi.fn();
const listAttachableWork = vi.fn();

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  createReply: (input: unknown) => createReply(input),
  resolveMentionIds: async () => [],
  listAttachableWork: (options: unknown) => listAttachableWork(options),
  labelAttachable: async (works: { title: string; buildTitle: string; origin: string }[]) =>
    works.map((work) => ({ ...work, label: work.origin === "others" ? `@kit · ${work.title}` : work.title, context: work.buildTitle, handle: work.origin === "others" ? "kit" : null })),
  readNamedWork: async () => ({ builds: new Map(), nodes: new Map() }),
}));
const makeReplyDraft = vi.fn();
vi.mock("@/lib/openbuilds/replyDraft", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds/replyDraft")>()),
  makeReplyDraft: (title: string, tile: unknown) => makeReplyDraft(title, tile),
}));
// RP-05: the box reads each piece as it will be posted.
vi.mock("@/lib/reposts/readOwnWork", () => ({
  readOwnWork: async (input: { kind: string; buildId: string; nodeId?: string }) => ({
    key: "k", of: input.kind, ref: input.nodeId ?? null, buildId: input.buildId, slug: null, title: "Booking widget", day: "16 Dec",
    copy: { type: "prompt", title: input.nodeId === "n4" ? "Deploy to Vercel" : "Add Supabase", number: "4", note: null, payload: { text: "Run it." } },
  }),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, profile: { username: "me", display_name: "Me", avatar_url: null }, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/library/savedItems", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/library/savedItems")>()), listSavedItems: async () => ({ items: [], next: null }) }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));

import { PostCheckError, PostError } from "@/lib/openbuilds";
import { DM_MONO } from "@/lib/theme/type";

import { entry } from "./postModel.fixtures";
import { postPageKey } from "./postModel";
import { ReplyBox } from "./ReplyBox";
import { resetReplyStepsLive } from "@/lib/openbuilds/replySteps";

const work = (origin: string, title: string, size = "build", extra: Record<string, unknown> = {}) => ({ size, origin, buildId: `b-${title}`, buildTitle: "Resume screener", nodeId: null, partKey: null, sessionKey: null, title, makerId: origin === "others" ? "kit" : "me", ...extra });
const draftStep = (title: string, nodeId: string) => work("draft", title, "step", { buildId: "d-booking", buildTitle: "Booking widget", nodeId, number: "4" });

let client: QueryClient;

function draw(extra: Partial<Parameters<typeof ReplyBox>[0]> = {}) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(postPageKey("p1"), entry("p1", 100, { parentId: null, replies: [] }));
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ReplyBox pageId="p1" rootId="p1" parentId="p1" about={null} onRemoveAbout={vi.fn()} signInTo="/login" draftTitle="Reply: Post number 1" {...extra} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const box = () => screen.getByPlaceholderText("Explain your idea, ask a question or share work that may help.") as HTMLTextAreaElement;

beforeEach(() => {
  resetReplyStepsLive();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  createReply.mockReset().mockResolvedValue("r-new");
  makeReplyDraft.mockReset().mockResolvedValue({ buildId: "d-new", nodeId: "tile-1" });
  listAttachableWork.mockReset().mockResolvedValue([work("draft", "Scorer draft"), work("others", "Cover letter checker")]);
});

describe("the reply box", () => {
  it("CM-06 Part 1: says what a reply is for, with Attach work, Add a file and Add a step, Build a reply and Reply", () => {
    draw({ buildReplyTo: "/compose/new?reply=p1" });
    expect(box()).toBeInTheDocument();
    for (const name of ["Attach work", "Add a file", "Add a step", "Reply"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Build a reply" })).toHaveAttribute("href", "/compose/new?reply=p1");
    expect(screen.queryByRole("button", { name: "Make a step tile" })).toBeNull();
    expect(screen.queryByText("Add image or file")).toBeNull();
  });

  it("CM-06 Part 2: Attach work's menu has the four ways in; a draft opens into its pieces as checkboxes", async () => {
    listAttachableWork.mockImplementation(async (options: { size: string }) => (options.size === "step" ? [draftStep("Deploy to Vercel", "n4"), draftStep("Add Supabase", "n3")] : []));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    const menu = await screen.findByTestId("attach-work-menu");
    for (const label of ["Your posted work", "Your drafts", "Saved work", "Paste a work link"]) expect(within(menu).getByText(label)).toBeInTheDocument();
    expect(await within(menu).findByText("Booking widget")).toBeInTheDocument();
    fireEvent.click(within(menu).getByText("Your drafts"));
    const choose = await within(menu).findByRole("region", { name: "Booking widget · choose what to share" });
    expect(within(choose).getAllByRole("checkbox")).toHaveLength(2);
    fireEvent.click(within(choose).getByRole("checkbox", { name: /Deploy to Vercel/ }));
    // RP-05: the piece is in the box as readers will see it, a dated copy of the draft over it, and once under everything what stays private.
    const well = await screen.findByTestId("own-in-box");
    expect(await within(well).findByTestId("own-step")).toHaveTextContent("Deploy to Vercel");
    expect(well).toHaveTextContent(/From your draft Booking widget · Snapshot of \d{1,2} [A-Z][a-z]{2}/);
    expect(within(well).getByRole("button", { name: "Remove Step 4 · Deploy to Vercel" })).toBeInTheDocument();
    expect(screen.getByTestId("draft-stays-private")).toHaveTextContent("Readers get a copy. The rest of your draft stays private.");
    // Ticking it again takes it out; a second piece can go with the first.
    fireEvent.click(within(choose).getByRole("checkbox", { name: /Add Supabase/ }));
    expect(screen.getAllByTestId("own-in-box")).toHaveLength(2);
    expect(screen.getAllByTestId("draft-stays-private")).toHaveLength(1);
    fireEvent.click(within(choose).getByRole("checkbox", { name: /Add Supabase/ }));
    expect(screen.getAllByTestId("own-in-box")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(createReply).toHaveBeenCalledWith(expect.objectContaining({ attachments: [{ kind: "step", buildId: "d-booking", nodeId: "n4" }] })));
  });

  it("RP-05: a draft's piece is in the thread at once as the copy, not as a link into the draft", async () => {
    listAttachableWork.mockImplementation(async (options: { size: string }) => (options.size === "step" ? [draftStep("Deploy to Vercel", "n4")] : []));
    createReply.mockReturnValue(new Promise(() => undefined));
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(within(await screen.findByTestId("attach-work-menu")).getByText("Your drafts"));
    fireEvent.click(await screen.findByRole("checkbox", { name: /Deploy to Vercel/ }));
    await screen.findByTestId("own-step");
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect((client.getQueryData(postPageKey("p1")) as PostThread).replies[0]?.attachments).toEqual([expect.objectContaining({ kind: "step", nodeId: "n4", snapshot: expect.objectContaining({ title: "Deploy to Vercel", number: "4" }) })]));
  });

  it("puts the reply in the thread at once, then asks the database", async () => {
    let answer: (value: string) => void = () => undefined;
    createReply.mockReturnValue(new Promise<string>((resolve) => (answer = resolve)));
    draw();
    fireEvent.change(box(), { target: { value: "Same here, it halves the time." } });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect((client.getQueryData(postPageKey("p1")) as PostThread).replies.map((reply) => reply.body)).toEqual(["Same here, it halves the time."]));
    expect(box().value).toBe("");
    answer("r-new");
    await waitFor(() => expect(createReply).toHaveBeenCalledWith(expect.objectContaining({ parentId: "p1", body: "Same here, it halves the time." })));
  });

  it("shows the authorship rule's words unchanged under the box, keeps the content, and takes the reply back out", async () => {
    createReply.mockRejectedValue(new PostError("createReply", "A reply can attach only your own work.", "P0001", 400));
    draw();
    fireEvent.change(box(), { target: { value: "Look at this one" } });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A reply can attach only your own work.");
    expect(box().value).toBe("Look at this one");
    expect((client.getQueryData(postPageKey("p1")) as PostThread).replies).toHaveLength(0);
  });

  it("CM-02: a reply the check stops comes back with its words and the kinds found under the box, and is taken out of the thread", async () => {
    const key = ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");
    createReply.mockRejectedValue(new PostCheckError("createReply", ["Your reply hasn't been shared. We found:", "An Anthropic API key in your reply."], false));
    draw();
    fireEvent.change(box(), { target: { value: `Use ${key}` } });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    const notice = await screen.findByRole("alert");
    expect(notice).toHaveTextContent("Your reply hasn't been shared. We found: An Anthropic API key in your reply.");
    expect(notice.textContent).not.toContain(key.slice(0, 12));
    expect(box().value).toBe(`Use ${key}`);
    expect((client.getQueryData(postPageKey("p1")) as PostThread).replies).toHaveLength(0);
  });

  it("RP-04: is named for the request when the reply goes there, and sends it there", async () => {
    draw({ label: "Reply to Maya's question", rootId: "help", parentId: "help" });
    const field = screen.getByRole("textbox", { name: "Reply to Maya's question" });
    expect(field).toHaveAttribute("placeholder", "Reply to Maya's question");
    fireEvent.change(field, { target: { value: "Change the Site URL first." } });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(createReply).toHaveBeenCalledWith(expect.objectContaining({ parentId: "help" })));
  });

  it("CM-02: says the one reminder line under the reply box", () => {
    draw();
    expect(screen.getByText("Check for private data and material you don't have permission to share. Scanning can't find everything.")).toBeInTheDocument();
  });

  it("says a reply is about a step, with Remove, and saves the step", async () => {
    const onRemoveAbout = vi.fn();
    draw({ about: { buildId: "b-post", nodeId: "n4", label: "Step 4 · Prompt" }, onRemoveAbout });
    expect(screen.getByText("On Step 4 · Prompt")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Step 4 · Prompt" }));
    expect(onRemoveAbout).toHaveBeenCalled();
    fireEvent.change(box(), { target: { value: "Prompt 4 needs the rubric" } });
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    await waitFor(() => expect(createReply).toHaveBeenCalledWith(expect.objectContaining({ aboutNodeId: "n4", aboutBuildId: "b-post" })));
  });

  it("asks for words or work before sending", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Write something or attach work.");
    expect(createReply).not.toHaveBeenCalled();
  });

  it("Add a step writes a step into the box: Prompt or Code, Harness and Model, owned by the reply", async () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "Add a step" }));
    const editor = screen.getByRole("region", { name: "Step tile" });
    expect(within(editor).queryByText("Saved to Drafts")).toBeNull();
    expect(within(within(editor).getByRole("group", { name: "Step tile kind" })).getAllByRole("button").map((button) => button.textContent)).toEqual(["Prompt", "Code"]);
    expect(within(editor).getByRole("button", { name: "Harness: No harness chosen" })).toBeInTheDocument();
    expect(within(editor).getByRole("button", { name: "Model: Not named" })).toBeInTheDocument();
    fireEvent.click(within(editor).getByRole("button", { name: "Code" }));
    expect((within(editor).getByLabelText("Code") as HTMLTextAreaElement).style.fontFamily).toBe(DM_MONO);
  });

  const writeStep = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add a step" }));
    const editor = screen.getByRole("region", { name: "Step tile" });
    fireEvent.change(within(editor).getByLabelText("Prompt"), { target: { value: "Score each CV against the rubric" } });
    fireEvent.keyDown(within(editor).getByRole("button", { name: "Harness: No harness chosen" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Claude Code" }));
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
  };

  it("CM-06 Part 3: on Reply the step is the reply's own snapshot, and no draft is made", async () => {
    draw();
    await writeStep();
    await waitFor(() => expect((client.getQueryData(postPageKey("p1")) as PostThread).replies[0]?.attachments[0]).toMatchObject({ kind: "step", buildId: null, snapshot: { type: "prompt", payload: { text: "Score each CV against the rubric" }, reply_step: true } }));
    await waitFor(() => expect(createReply).toHaveBeenCalled());
    expect(makeReplyDraft).not.toHaveBeenCalled();
    expect(createReply).toHaveBeenCalledWith(expect.objectContaining({ attachments: [{ kind: "reply_step", snapshot: expect.objectContaining({ type: "prompt", payload: { text: "Score each CV against the rubric", tool: "claude-code" }, reply_step: true }) }] }));
  });

  it("CM-06 Part 3: before the migration, the refused step goes in a draft named after the post, as before, once", async () => {
    createReply.mockRejectedValueOnce(new PostError("createReply", "createReply failed (23514)", "23514", 400));
    draw();
    await writeStep();
    await waitFor(() => expect(createReply).toHaveBeenCalledTimes(2));
    expect(makeReplyDraft).toHaveBeenCalledTimes(1);
    expect(makeReplyDraft).toHaveBeenCalledWith("Reply: Post number 1", { kind: "prompt", text: "Score each CV against the rubric", tool: "claude-code", model: null });
    expect(createReply).toHaveBeenLastCalledWith(expect.objectContaining({ attachments: [{ kind: "step", buildId: "d-new", nodeId: "tile-1" }] }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  describe("CS-10: suggesting an edit to the step the reply is about", () => {
    const suggest = { buildId: "b-post", nodeId: "n4", badge: "4", place: "Step 4 · Prompt", snapshot: { type: "prompt", title: "Score the CVs", payload: { text: "Score each CV from 1 to 5." } } };

    it("is not offered when the reply is about no step the database can keep a suggestion for", () => {
      draw();
      expect(screen.queryByRole("button", { name: /Suggest an edit/ })).toBeNull();
    });

    it("opens the composer's tile with the step's words to edit, marked Suggestion", () => {
      draw({ suggest });
      fireEvent.click(screen.getByRole("button", { name: "Suggest an edit to Step 4 · Prompt" }));
      const tile = screen.getByTestId("work-suggestion");
      expect(within(tile).getByTestId("piece-tile-kind")).toHaveTextContent("Prompt · Suggestion");
      expect((within(tile).getByLabelText("Text, Step 4 · Prompt") as HTMLTextAreaElement).value).toBe("Score each CV from 1 to 5.");
      expect(screen.getByRole("button", { name: "Drop the suggestion" })).toHaveAttribute("aria-pressed", "true");
    });

    it("sends the edited copy as the reply's attachment, keeping the step as it was", async () => {
      draw({ suggest });
      fireEvent.click(screen.getByRole("button", { name: "Suggest an edit to Step 4 · Prompt" }));
      fireEvent.change(screen.getByLabelText("Text, Step 4 · Prompt"), { target: { value: "Score each CV from 1 to 10." } });
      fireEvent.click(screen.getByRole("button", { name: "Reply" }));
      await waitFor(() => expect(createReply).toHaveBeenCalled());
      const attachment = (createReply.mock.calls[0][0] as { attachments: { kind: string; buildId: string; nodeId: string; snapshot: Record<string, unknown> }[] }).attachments[0];
      expect(attachment).toMatchObject({ kind: "suggestion", buildId: "b-post", nodeId: "n4", snapshot: { payload: { text: "Score each CV from 1 to 10." }, was: { payload: { text: "Score each CV from 1 to 5." } } } });
      // Drawn in the thread at once, as a suggestion.
      expect((client.getQueryData(postPageKey("p1")) as PostThread).replies[0]?.attachments[0]).toMatchObject({ kind: "step", nodeId: "n4", snapshot: { suggestion: true } });
    });

    it("SW-11a: a grouped step's tiles can be taken out in a reply, as in a comment, and the reply posts the group with Removed", async () => {
      const grouped = { ...suggest, snapshot: { ...suggest.snapshot, role: "instruction" as const, at: 1 as const, number: "4", children: [{ id: "t1", type: "dataset", title: "tickets.csv", payload: {}, role: "sent" as const, at: 2, number: "4.2" }] } };
      draw({ suggest: grouped });
      fireEvent.click(screen.getByRole("button", { name: "Suggest an edit to Step 4 · Prompt" }));
      expect(screen.getByRole("button", { name: "Add a tile" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Take out" }));
      fireEvent.click(screen.getByRole("button", { name: "Reply" }));
      await waitFor(() => expect(createReply).toHaveBeenCalled());
      const attachment = (createReply.mock.calls[0][0] as { attachments: { snapshot: { children?: unknown[]; was: { children?: unknown[] } } }[] }).attachments[0];
      expect(attachment.snapshot.was.children).toHaveLength(1);
      expect(attachment.snapshot.children ?? []).toHaveLength(0);
    });

    it("does not send a suggestion that changes nothing", () => {
      draw({ suggest });
      fireEvent.click(screen.getByRole("button", { name: "Suggest an edit to Step 4 · Prompt" }));
      fireEvent.click(screen.getByRole("button", { name: "Reply" }));
      expect(screen.getByRole("alert")).toHaveTextContent("Change the step's words first.");
      expect(createReply).not.toHaveBeenCalled();
    });
  });
});
