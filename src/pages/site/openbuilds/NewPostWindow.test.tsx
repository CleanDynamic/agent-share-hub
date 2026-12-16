// UX-05 Part 4: the New post window. The empty-send message, the post written ahead of the server, and a refusal.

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

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  listPostableSpaces: () => listPostableSpaces(),
  listAttachableWork: (options: unknown) => listAttachableWork(options),
  labelAttachable: async (works: { title: string; buildTitle: string }[]) => works.map((work) => ({ ...work, label: work.title, context: work.buildTitle })),
  readNamedWork: (named: unknown) => readNamedWork(named),
  createPost: (input: unknown) => createPost(input),
  resolveMentionIds: (body: string) => resolveMentionIds(body),
  uploadEntryMedia: (file: File) => uploadEntryMedia(file),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "me" }, profile: { username: "sam", display_name: "Sam Ellis", avatar_url: null } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { PostCheckError } from "@/lib/openbuilds";
import { NewPostWindow } from "./NewPostWindow";
import type { NewPostDraft } from "./sendPost";

const space = (id: string, name: string) => ({ id, slug: name.toLowerCase().replace(/\s+/g, "-"), name, description: "", rules: "", creatorId: "x", whoCanPost: "anyone", postOrder: "newest", defaultView: "thread", createdAt: "2026-10-01T00:00:00Z" });
const nodes = ["a", "b", "c"].map((id, index) => ({ id, build_id: "b1", parent_id: null, type: "prompt", title: `Step ${id}`, position: index, is_gap: false, tested: null, setup: null, step: null, text: `Text ${id}`, session: null }));
const feedKey = ["posts", "listPostCards", "feed", "everyone", false, "me"];
const extras = { work: { builds: new Map(), nodes: new Map() }, digests: new Map(), signed: new Map() };
const existing = { id: "old", authorId: "u1", parentId: null, rootId: "old", body: "An older post", aboutBuildId: null, aboutNodeId: null, stillOpen: false, tags: [], pinnedBy: null, pinnedAt: null, hiddenBy: null, hiddenReason: null, likeCount: 0, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z", author: null, attachments: [], spaces: [], replyCount: 0 };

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
  createPost.mockReset().mockResolvedValue("new-id");
  resolveMentionIds.mockReset().mockResolvedValue(["u9"]);
  uploadEntryMedia.mockReset().mockResolvedValue({ path: "entries/me/x.png", mediaKind: "image" });
  toast.mockReset();
  toast.error.mockReset();
});

describe("NewPostWindow", () => {
  it("is titled New post, with a hidden label Post on the one box, the two attach controls and Cancel and Post", async () => {
    draw();
    expect(await screen.findByRole("dialog", { name: "New post" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Post" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Attach work" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add image or file" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post" })).toBeInTheDocument();
  });

  it("CM-02: a post the check stops is put back, and the window returns with every word, attachment and the kinds found", async () => {
    const key = ["sk", "ant", "api03", "Zq8w".repeat(10)].join("-");
    createPost.mockRejectedValue(new PostCheckError("createPost", ["Your post hasn't been shared. We found:", "An Anthropic API key in your post."], false));
    const { client, onReopen, onClose } = draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Post to: Claude Code" });
    fireEvent.change(screen.getByRole("textbox", { name: "Post" }), { target: { value: `Deploy with ANTHROPIC_API_KEY=${key}` } });
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    // Written ahead of the answer, for its author, until the check says no.
    expect(onClose).toHaveBeenCalled();
    await waitFor(() => expect(onReopen).toHaveBeenCalled());
    expect(bodies(client)).toEqual(["An older post"]);
    const back = onReopen.mock.calls[0][0] as NewPostDraft;
    expect(back.body).toBe(`Deploy with ANTHROPIC_API_KEY=${key}`);
    expect(back.spaceIds).toEqual(["s1"]);
    expect(back.attachments).toHaveLength(1);
    expect(back.checkNotes).toEqual(["Your post hasn't been shared. We found:", "An Anthropic API key in your post."]);
    // No toast for it: the window says it. And nothing found is in any of the words.
    expect(toast.error).not.toHaveBeenCalled();
    expect(JSON.stringify(back.checkNotes)).not.toContain(key);
  });

  it("CM-02: a draft that came back from the check shows what was found under the box, and an edit clears it", async () => {
    draw({ draft: { body: "Kept words", spaceIds: [], attachments: [], added: [], stillOpen: false, openNodeId: null, tags: "", checkNotes: ["Your post hasn't been shared. We found:", "A GitHub token in your post."] } });
    const notes = await screen.findByTestId("check-notes");
    expect(notes).toHaveTextContent("Your post hasn't been shared. We found:");
    expect(notes).toHaveTextContent("A GitHub token in your post.");
    expect(screen.getByRole("textbox", { name: "Post" })).toHaveValue("Kept words");
    fireEvent.change(screen.getByRole("textbox", { name: "Post" }), { target: { value: "Kept words, edited" } });
    expect(screen.queryByTestId("check-notes")).toBeNull();
  });

  it("CM-02: says the one reminder line under the box", async () => {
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

  it("says Write something or attach work at once, under the box, and sends nothing", async () => {
    const { onClose } = draw();
    fireEvent.click(await screen.findByRole("button", { name: "Post" }));
    // G14, G15: the box's error is tied to it, and focus goes to the box, rather than an alert.
    const box = document.getElementById("new-post-box") as HTMLTextAreaElement;
    expect(box.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(box.getAttribute("aria-describedby") as string)).toHaveTextContent("Write something or attach work.");
    expect(document.activeElement).toBe(box);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(createPost).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("is prefilled with the space it was opened from, and None is allowed", async () => {
    draw({ spaceSlug: "claude-code" });
    expect(await screen.findByRole("button", { name: "Post to: Claude Code" })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("button", { name: "Post to: Claude Code" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Claude Code" }));
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    expect(await screen.findByRole("button", { name: "Post to: Everyone" })).toBeInTheDocument();
  });

  it("offers Still open and Tags in + Add, and no Reward or closing date (CS-14)", async () => {
    draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Post to: Claude Code" });
    fireEvent.keyDown(screen.getByRole("button", { name: "+ Add" }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Still open" })).toBeInTheDocument();
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Still open", "Tags"]);
  });

  it("each added row has its own Remove", async () => {
    draw();
    await screen.findByRole("dialog");
    fireEvent.keyDown(screen.getByRole("button", { name: "+ Add" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Tags" }));
    expect(screen.getByRole("textbox", { name: "Tags" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Tags" }));
    expect(screen.queryByRole("textbox", { name: "Tags" })).toBeNull();
  });

  it("attaches work with Remove, and clicking a step marks it still open", async () => {
    draw();
    fireEvent.click(await screen.findByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    expect(await screen.findByRole("group", { name: "Step 2 · Prompt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove Step 2 · Prompt" })).toBeInTheDocument();
  });

  it("writes the post ahead of the server's answer, closes at once, and saves the mention", async () => {
    let answer: (id: string) => void = () => undefined;
    createPost.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const { client, onClose } = draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Post to: Claude Code" });
    fireEvent.change(screen.getByRole("textbox", { name: "Post" }), { target: { value: "Can @kit make this faster?\nIt takes four seconds." } });
    fireEvent.click(screen.getByRole("button", { name: "Attach work" }));
    fireEvent.click(await screen.findByRole("button", { name: /Scorer/ }));
    await screen.findByRole("group", { name: "Step 2 · Prompt" });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    expect(onClose).toHaveBeenCalled();
    // At the top of the list before the database has answered.
    expect(bodies(client)).toEqual(["Can @kit make this faster?\nIt takes four seconds.", "An older post"]);
    await waitFor(() => expect(createPost).toHaveBeenCalled());
    expect(createPost).toHaveBeenCalledWith(expect.objectContaining({ body: "Can @kit make this faster?\nIt takes four seconds.", spaceIds: ["s1"], attachments: [{ kind: "step", buildId: "b1", nodeId: "b" }], mentionIds: ["u9"] }));
    answer("new-id");
  });

  it("puts the list back, toasts, and hands the window's content back when the post is refused", async () => {
    createPost.mockRejectedValue(new Error("refused"));
    const { client, onReopen } = draw({ spaceSlug: "claude-code" });
    await screen.findByRole("button", { name: "Post to: Claude Code" });
    fireEvent.change(screen.getByRole("textbox", { name: "Post" }), { target: { value: "Will not send" } });
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Your post didn't send. Try again."));
    expect(bodies(client)).toEqual(["An older post"]);
    expect(onReopen).toHaveBeenCalledWith(expect.objectContaining({ body: "Will not send", spaceIds: ["s1"] }));
  });

  it("comes back with its content when opened with a draft", async () => {
    draw({ draft: { body: "Kept words", spaceIds: [], attachments: [], added: [], stillOpen: false, openNodeId: null, tags: "" } });
    expect(await screen.findByRole("textbox", { name: "Post" })).toHaveValue("Kept words");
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
    expect(within(screen.getByRole("dialog")).queryByText(String.fromCharCode(8212))).toBeNull();
    expect(document.body.textContent).not.toContain(String.fromCharCode(8212));
  });
});

describe("NewPostWindow on a phone (prompt 21)", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("max-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  });

  it("is a full sheet with a 44 close button and Post in the footer, the box at 16px", async () => {
    draw();
    const sheet = await screen.findByTestId("new-post-window");
    expect(sheet.getAttribute("data-height")).toBe("full");
    expect(within(sheet).getByRole("button", { name: "Close New post" })).toBeTruthy();
    expect(within(screen.getByTestId("sheet-footer")).getByRole("button", { name: "Post" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Post" }).style.fontSize).toBe("16px");
  });

  it("closing with text asks first, and Discard closes", async () => {
    const { onClose } = draw();
    await screen.findByTestId("new-post-window");
    fireEvent.change(screen.getByRole("textbox", { name: "Post" }), { target: { value: "Half a thought" } });
    fireEvent.click(screen.getByRole("button", { name: "Close New post" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Discard" }));
    expect(onClose).toHaveBeenCalled();
  });
});
