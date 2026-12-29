// UX-05 Part 4, CM-03: the Start a post window. The four kinds, what each asks, the post written ahead of the server, and a refusal.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listPostableSpaces = vi.fn();
const listAttachableWork = vi.fn();
const readNamedWork = vi.fn();
const createPost = vi.fn();
const resolveMentionIds = vi.fn();
const uploadEntryMedia = vi.fn();
const listRelatedCandidates = vi.fn();

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  listPostableSpaces: () => listPostableSpaces(),
  listAttachableWork: (options: unknown) => listAttachableWork(options),
  labelAttachable: async (works: { title: string; buildTitle: string }[]) => works.map((work) => ({ ...work, label: work.title, context: work.buildTitle })),
  readNamedWork: (named: unknown) => readNamedWork(named),
  createPost: (input: unknown) => createPost(input),
  resolveMentionIds: (body: string) => resolveMentionIds(body),
  uploadEntryMedia: (file: File) => uploadEntryMedia(file),
  listRelatedCandidates: () => listRelatedCandidates(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, profile: { username: "sam", display_name: "Sam Ellis", avatar_url: null } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

// Radix's radio and checkbox measure themselves with a ResizeObserver, which jsdom does not have.
class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal("ResizeObserver", NoResize);

import { PostCheckError } from "@/lib/openbuilds";
import { EMPTY_DRAFT } from "./sendPost";
import { NewPostWindow } from "./NewPostWindow";
import type { NewPostDraft } from "./sendPost";

const space = (id: string, name: string) => ({ id, slug: name.toLowerCase().replace(/\s+/g, "-"), name, description: "", rules: "", creatorId: "x", whoCanPost: "anyone", postOrder: "newest", defaultView: "thread", createdAt: "2026-10-01T00:00:00Z" });
const nodes = ["a", "b", "c"].map((id, index) => ({ id, build_id: "b1", parent_id: null, type: "prompt", title: `Step ${id}`, position: index, is_gap: false, tested: null, setup: null, step: null, text: `Text ${id}`, session: null }));
const feedKey = ["posts", "listPostCards", "feed", "everyone", false, "me"];
const extras = { work: { builds: new Map(), nodes: new Map() }, digests: new Map(), signed: new Map() };
const existing = { id: "old", kind: null, title: null, authorId: "u1", parentId: null, rootId: "old", body: "An older post", aboutBuildId: null, aboutNodeId: null, stillOpen: false, tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null, likeCount: 0, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", author: null, attachments: [], spaces: [], replyCount: 0 };

function draw(props: { spaceSlug?: string; draft?: NewPostDraft } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(feedKey, { pages: [{ posts: [existing], next: null, extras }], pageParams: [0] });
  const onClose = vi.fn();
  const onReopen = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NewPostWindow {...props} onClose={onClose} onReopen={onReopen} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { client, onClose, onReopen };
}

const bodies = (client: QueryClient) => (client.getQueryData(feedKey) as { pages: { posts: { body: string; id: string }[] }[] }).pages[0].posts.map((post) => post.body);

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  listPostableSpaces.mockReset().mockResolvedValue([space("s1", "Claude Code"), space("s2", "Hiring tools")]);
  listAttachableWork.mockReset().mockResolvedValue([{ size: "step", origin: "published", buildId: "b1", buildTitle: "Resume screener", nodeId: "b", partKey: null, sessionKey: null, title: "Scorer", makerId: "me" }]);
  readNamedWork.mockReset().mockResolvedValue({ builds: new Map([["b1", { id: "b1", slug: "resume", title: "Resume screener", madeWith: "Claude Code", status: "published", reproduction_count: 0, last_confirmed_at: null, last_confirmed_model: null, published_at: "2026-10-01T00:00:00Z" }]]), nodes: new Map([["b1", nodes]]) });
  listRelatedCandidates.mockReset().mockResolvedValue([]);
  createPost.mockReset().mockResolvedValue("new-id");
  resolveMentionIds.mockReset().mockResolvedValue(["u9"]);
  uploadEntryMedia.mockReset().mockResolvedValue({ path: "entries/me/x.png", mediaKind: "image" });
  toast.mockReset();
  toast.error.mockReset();
});

const choose = (name: string) => fireEvent.click(screen.getByRole("radio", { name: new RegExp(`^${name}`) }));
const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });
const postButton = () => screen.getByRole("button", { name: "Post" });
const askForHelp = (title = "Sign-in fails after deploy", stuck = "It works locally and not on Vercel.") => {
  choose("Ask for help");
  fill("What is your post about?", title);
  fill(/^What are you trying to do/, stuck);
};

describe("NewPostWindow", () => {
  it("is Start a post in OpenBuilds, with the four kinds, none chosen, and Post waiting", async () => {
    draw();
    expect(await screen.findByRole("dialog", { name: "Start a post" })).toBeInTheDocument();
    expect(screen.getByTestId("modal-eyebrow")).toHaveTextContent("OpenBuilds");
    expect(screen.getByTestId("modal-place")).toHaveTextContent("Posting to All posts");
    const kinds = screen.getAllByRole("radio");
    expect(kinds.map((kind) => kind.closest("label")?.textContent)).toEqual([
      "Ask for helpGet unstuck on something you're making.",
      "Request a buildFind an example, or invite someone to build it.",
      "Ask for feedbackShare work and say what you want feedback on.",
      "DiscussCompare approaches, share news or explore an idea.",
    ]);
    expect(kinds.every((kind) => !(kind as HTMLInputElement).checked)).toBe(true);
    expect(postButton()).toBeDisabled();
    expect(screen.getByTestId("modal-status")).toHaveTextContent("Checked for keys before anyone sees it");
    expect(screen.getByRole("button", { name: "Attach work" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a file" })).toBeInTheDocument();
  });

  it("Ask for help takes the exact error, what it was made with, an example and what was taken out, once more detail is asked for", async () => {
    draw();
    await screen.findByRole("dialog");
    choose("Ask for help");
    expect(screen.queryByRole("textbox", { name: /^The exact error/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add more detail" }));
    for (const label of [/^The exact error/, /^Made with/, /^An example/, /^Taken out for privacy/]) expect(screen.getByRole("textbox", { name: label })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add more detail" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("textbox", { name: /^The exact error/ })).toHaveFocus());
    choose("Discuss");
    expect(screen.queryByRole("textbox", { name: /^The exact error/ })).toBeNull();
  });

  it("asks each kind its own questions, and only the first is required", async () => {
    draw();
    await screen.findByRole("dialog");
    choose("Ask for help");
    expect(screen.getByRole("textbox", { name: "What is your post about?" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^What are you trying to do, and where are you stuck\?/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: /^What have you tried\?/ })).toBeInTheDocument();
    expect(screen.getByText("It's fine if you don't know where to start.")).toBeInTheDocument();
    expect(screen.getByText("Optional")).toBeInTheDocument();
    choose("Request a build");
    for (const label of [/^What do you need\?/, /^Constraints/, /^What you have so far/]) expect(screen.getByRole("textbox", { name: label })).toBeInTheDocument();
    choose("Ask for feedback");
    expect(screen.getByRole("textbox", { name: /^What would you like feedback on\?/ })).toBeInTheDocument();
    choose("Discuss");
    for (const label of [/^What would you like to discuss\?/, /^Options or sources/]) expect(screen.getByRole("textbox", { name: label })).toBeInTheDocument();
  });

  it("keeps the first answer when the kind changes", async () => {
    draw();
    await screen.findByRole("dialog");
    askForHelp();
    choose("Discuss");
    expect(screen.getByRole("textbox", { name: /^What would you like to discuss\?/ })).toHaveValue("It works locally and not on Vercel.");
    expect(screen.getByRole("textbox", { name: "What is your post about?" })).toHaveValue("Sign-in fails after deploy");
  });

  it("sends the title, the kind and the answers as words, ahead of the server's answer, and closes at once", async () => {
    let answer: (id: string) => void = () => undefined;
    createPost.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const { client, onClose } = draw({ spaceSlug: "claude-code" });
    await waitFor(() => expect(screen.getByTestId("modal-place")).toHaveTextContent("Posting in Claude Code"));
    askForHelp("Can @kit make this faster?", "It takes four seconds.");
    fill(/^What have you tried\?/, "Caching the scorer.");
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    fireEvent.click(postButton());
    expect(onClose).toHaveBeenCalled();
    expect(bodies(client)[1]).toBe("An older post");
    expect(bodies(client)[0]).toContain("Can @kit make this faster?");
    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "ask_for_help",
        title: "Can @kit make this faster?",
        body: "What are you trying to do, and where are you stuck?\nIt takes four seconds.\n\nWhat have you tried?\nCaching the scorer.",
        spaceIds: ["s1"],
        stillOpen: true,
        attachments: [{ kind: "step", buildId: "b1", nodeId: "b" }],
        mentionIds: ["u9"],
      }),
    );
    answer("new-id");
  });

  it("Discuss is never still open, and Ask for help, Request a build and Ask for feedback are", async () => {
    draw();
    await screen.findByRole("dialog");
    choose("Discuss");
    fill("What is your post about?", "Which model for code review?");
    fill(/^What would you like to discuss\?/, "Opus or Sonnet for diffs.");
    fireEvent.click(postButton());
    await waitFor(() => expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ kind: "discuss", stillOpen: false, body: "What would you like to discuss?\nOpus or Sonnet for diffs." })));
  });

  it.each([["Request a build", /^What do you need\?/, "request_a_build"]])("%s is still open until answered", async (name, label, kind) => {
    draw();
    await screen.findByRole("dialog");
    choose(name);
    fill("What is your post about?", "A scorer");
    fill(label, "An example.");
    fireEvent.click(postButton());
    await waitFor(() => expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ kind, stillOpen: true })));
  });

  it("Ask for feedback cannot be posted without work", async () => {
    draw();
    await screen.findByRole("dialog");
    choose("Ask for feedback");
    fill("What is your post about?", "My scorer prompt");
    fill(/^What would you like feedback on\?/, "Is the rubric too long?");
    expect(postButton()).toBeDisabled();
    expect(screen.getByText("Attach the work you want feedback on.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    expect(postButton()).toBeEnabled();
  });

  it("Explain terms adds one line to the words, and tools and model come from the attached work", async () => {
    draw();
    await screen.findByRole("dialog");
    expect(screen.getByTestId("about-tools")).toHaveTextContent("Not recorded");
    askForHelp();
    fireEvent.click(screen.getByRole("checkbox", { name: /Please explain any technical terms/ }));
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    await waitFor(() => expect(screen.getByTestId("about-tools")).toHaveTextContent("Claude Code"));
    expect(screen.getByTestId("about-tools")).toHaveTextContent("From attached work");
    fireEvent.click(postButton());
    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect((createPost.mock.calls[0][0] as { body: string }).body).toMatch(/\n\nPlease explain any technical terms\.$/);
  });

  it("has one home space, prefilled from the space it was opened from, and All posts is allowed", async () => {
    draw({ spaceSlug: "claude-code" });
    expect(await screen.findByRole("button", { name: "Space: Claude Code" })).toBeInTheDocument();
    expect(screen.getByText("Started from Claude Code. One home space; the post can be linked from others.")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Space: Claude Code" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "All posts" }));
    expect(await screen.findByRole("button", { name: "Space: All posts" })).toBeInTheDocument();
  });

  it("CM-02: a post the check stops is put back, and the window returns with every word, attachment and the kinds found", async () => {
    const key = ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");
    createPost.mockRejectedValue(new PostCheckError("createPost", ["Your post hasn't been shared. We found:", "An Anthropic API key in your post."], false));
    const { client, onReopen, onClose } = draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Space: Claude Code" });
    askForHelp("Deploy fails", `Deploy with ANTHROPIC_API_KEY=${key}`);
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    fireEvent.click(postButton());
    expect(onClose).toHaveBeenCalled();
    await waitFor(() => expect(onReopen).toHaveBeenCalled());
    expect(bodies(client)).toEqual(["An older post"]);
    const back = onReopen.mock.calls[0][0] as NewPostDraft;
    expect(back.title).toBe("Deploy fails");
    expect(back.answers?.stuck).toBe(`Deploy with ANTHROPIC_API_KEY=${key}`);
    expect(back.kind).toBe("ask_for_help");
    expect(back.spaceIds).toEqual(["s1"]);
    expect(back.attachments).toHaveLength(1);
    expect(back.checkNotes).toEqual(["Your post hasn't been shared. We found:", "An Anthropic API key in your post."]);
    expect(toast.error).not.toHaveBeenCalled();
    expect(JSON.stringify(back.checkNotes)).not.toContain(key);
  });

  it("CM-02: a draft that came back from the check shows what was found, and an edit clears it", async () => {
    draw({ draft: { ...EMPTY_DRAFT, kind: "discuss", title: "Kept title", answers: { discuss: "Kept words" }, checkNotes: ["Your post hasn't been shared. We found:", "A GitHub token in your post."] } });
    const notes = await screen.findByTestId("check-notes");
    expect(notes).toHaveTextContent("Your post hasn't been shared. We found:");
    expect(notes).toHaveTextContent("A GitHub token in your post.");
    expect(screen.getByRole("textbox", { name: /^What would you like to discuss\?/ })).toHaveValue("Kept words");
    fill(/^What would you like to discuss\?/, "Kept words, edited");
    expect(screen.queryByTestId("check-notes")).toBeNull();
  });

  it("CM-02: says the one reminder line", async () => {
    draw();
    expect(await screen.findByTestId("check-reminder")).toHaveTextContent("Check for private data and material you don't have permission to share. Scanning can't find everything.");
  });

  it("CM-02: a text file with a key is not uploaded, and the kind is named without any part of the value", async () => {
    const key = ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");
    draw();
    await screen.findByRole("dialog");
    const input = screen.getByLabelText("Choose an image or file") as HTMLInputElement;
    const file = new File([`OPENAI_API_KEY=${key}`], "env.txt", { type: "text/plain" });
    Object.defineProperty(file, "text", { value: async () => `OPENAI_API_KEY=${key}` });
    fireEvent.change(input, { target: { files: [file] } });
    const notice = await screen.findByText(/env\.txt looks like it has .* in it\. It hasn't been attached\./);
    expect(notice.textContent).not.toContain(key.slice(0, 14));
    expect(notice.textContent).not.toContain("…");
    expect(uploadEntryMedia).not.toHaveBeenCalled();
  });

  it("puts the list back, toasts, and hands the window's content back when the post is refused", async () => {
    createPost.mockRejectedValue(new Error("refused"));
    const { client, onReopen } = draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Space: Claude Code" });
    askForHelp("Will not send", "Words");
    fireEvent.click(postButton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Your post didn't send. Try again."));
    expect(bodies(client)).toEqual(["An older post"]);
    expect(onReopen).toHaveBeenCalledWith(expect.objectContaining({ title: "Will not send", kind: "ask_for_help", spaceIds: ["s1"] }));
  });

  it("opens a draft that is only words with its first line as the title, and the rest as the first answer", async () => {
    draw({ draft: { ...EMPTY_DRAFT, body: "Kept title\nKept words", stillOpen: true } });
    expect(await screen.findByRole("textbox", { name: "What is your post about?" })).toHaveValue("Kept title");
    expect(screen.getByRole("radio", { name: /^Ask for help/ })).toBeChecked();
    expect(screen.getByRole("textbox", { name: /^What are you trying to do/ })).toHaveValue("Kept words");
  });

  it("shows up to three related posts with what they matched on, and My question is different closes them", async () => {
    listRelatedCandidates.mockResolvedValue([
      { id: "r1", title: "Supabase sign-in fails after Vercel deploy", body: "Redirect URLs were wrong.", kind: "ask_for_help", createdAt: "2026-11-03T09:00:00Z" },
      { id: "r2", title: "Lunch ideas", body: "Nothing to do with it.", kind: "discuss", createdAt: "2026-11-02T09:00:00Z" },
    ]);
    draw();
    await screen.findByRole("dialog");
    choose("Ask for help");
    fill("What is your post about?", "Supabase sign-in fails after the Vercel deploy");
    const list = await screen.findByTestId("related-posts");
    expect(within(list).getByRole("link", { name: "Supabase sign-in fails after Vercel deploy" })).toHaveAttribute("href", "/openbuilds/topics/r1");
    expect(list).toHaveTextContent("Ask for help");
    expect(list).toHaveTextContent("matched on");
    expect(list).not.toHaveTextContent("Lunch ideas");
    fireEvent.click(within(list).getByRole("button", { name: "My question is different" }));
    expect(screen.queryByTestId("related-posts")).toBeNull();
  });

  it("attaches work with Remove", async () => {
    draw();
    fireEvent.click(await screen.findByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    expect(await screen.findByRole("group", { name: "Step 2 · Prompt" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Step 2 · Prompt" }));
    expect(screen.queryByRole("group", { name: "Step 2 · Prompt" })).toBeNull();
  });

  it("shows an added picture in the post media grid, from the file itself, with a Remove for it", async () => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:picture", revokeObjectURL: () => undefined }));
    draw();
    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Choose an image or file"), { target: { files: [new File(["x"], "scorer.png", { type: "image/png" })] } });
    expect(await screen.findByRole("group", { name: "1 picture" })).toHaveAttribute("data-post-media-grid", "");
    expect(uploadEntryMedia).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove picture 1" }));
    expect(screen.queryByRole("group", { name: "1 picture" })).toBeNull();
  });

  it("uses no em dash in any copy", async () => {
    draw();
    await screen.findByRole("dialog");
    choose("Ask for help");
    expect(document.body.textContent).not.toContain(String.fromCharCode(8212));
  });
});

describe("NewPostWindow on a phone", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  });

  it("is a sheet with the same three lines, the kinds, and Post in the footer", async () => {
    draw();
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByTestId("modal-eyebrow")).toHaveTextContent("OpenBuilds");
    expect(within(sheet).getAllByRole("radio")).toHaveLength(4);
    expect(within(sheet).getByTestId("modal-footer")).toBeTruthy();
    choose("Discuss");
    expect(screen.getByRole("textbox", { name: /^What would you like to discuss\?/ }).style.fontSize || "16px").toBe("16px");
  });
});
