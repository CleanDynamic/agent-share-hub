// RP-08: the writer's own work in a comment box: where it is offered, what is sent, what a refusal keeps, and how a posted one reads.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createPortal } from "react-dom";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { OwnWork } from "@/lib/reposts/ownWork";
import type { AttachWorkMenuProps, AttachWorkOpener } from "@/pages/site/openbuilds/AttachWorkMenu";
import type { ReplyPiece } from "@/pages/site/openbuilds/sendReply";

const mocks = vi.hoisted(() => ({ user: { id: "kit" } as { id: string } | null, toast: vi.fn(), list: vi.fn(), post: vi.fn(), edit: vi.fn(), remove: vi.fn(), readOwn: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mocks.user, isLoggedIn: mocks.user !== null }) }));
vi.mock("sonner", () => ({ toast: mocks.toast }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useLiveComments", () => ({ useLiveComments: () => undefined }));
vi.mock("@/lib/social", async (original) => ({ ...(await original<object>()), listComments: mocks.list, listPartCommentCounts: async () => ({}), editComment: mocks.edit, deleteComment: mocks.remove }));
vi.mock("@/lib/social/postComment", async (original) => ({ ...(await original<object>()), postComment: mocks.post }));
vi.mock("@/lib/reposts/readOwnWork", () => ({ readOwnWork: mocks.readOwn }));
vi.mock("@/pages/site/openbuilds/AttachWorkMenu", async (original) => ({ ...(await original<object>()), AttachWorkMenu: ({ trigger, open, chosen, onToggle, onAdd }: AttachWorkMenuProps & AttachWorkOpener) => (
  <>
    {trigger}
    {open
      ? createPortal(
          <form data-testid="menu" onSubmit={(event) => event.preventDefault()}>
            <button type="button" onClick={() => onToggle(ENGINE)}>{`Session 2 ${chosen.has("session:d1:s2") ? "on" : "off"}`}</button>
            <button type="button" onClick={() => onAdd(PART)}>Part</button>
          </form>,
          document.body,
        )
      : null}
  </>
) }));

import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { forgetReposts, learnReposts } from "@/lib/reposts/live";
import { nestComments, resetWorkColumns, type BuildComment } from "@/lib/social";
import { CommentRefusal } from "@/lib/social/postComment";

import { Comments, type CommentsProps } from "./Comments";

const ENGINE: ReplyPiece = { input: { kind: "session", buildId: "d1", sessionKey: "s2" }, tag: "Session 2 · The engine", fromDraft: true };
const PART: ReplyPiece = { input: { kind: "part", buildId: "d1", partKey: "p1" }, tag: "Part 1" };
const COPY = { title: "The engine", number: 2, prompts: [{ text: "Write it" }], nodes: [{ id: "n1", type: "prompt", title: "Write the payslip engine", number: "2", note: null, payload: { text: "Write it" }, children: [] }], source: { tool: "claude-code", buildTitle: "Payroll engine" } };
const OWN: OwnWork = { key: "own", of: "session", ref: "s2", buildId: "d1", slug: null, title: "Payroll engine", day: "26 Dec", copy: COPY };

const comment = (id: string, over: Partial<BuildComment> = {}): BuildComment => ({ id, buildId: "b1", nodeId: null, parentId: null, authorId: "kit", author: { id: "kit", username: "kit", displayName: "Kit", avatarUrl: null }, body: `Body of ${id}`, isHidden: false, createdAt: "2026-12-15T09:00:00.000Z", editedAt: null, ...over });
const WITH_WORK = comment("c2", { body: "", ownWork: [{ position: 0, kind: "session", buildId: "d1", sessionKey: "s2", nodeId: null, snapshot: COPY, removed: null, build: null }, { position: 1, kind: "step", buildId: null, sessionKey: null, nodeId: null, snapshot: null, removed: "step", build: null }] });

const quoted: PieceView = { key: { kind: "step", id: "n4" }, size: "step", name: "Step 4", badge: "4", title: null, snapshot: { type: "prompt", title: null, payload: { text: "Build it.", model: null, tool: null } }, ref: { id: "n4", name: "Step 4" } };
const directory: PieceDirectory = { steps: [quoted], get: () => quoted };

const section = (props: Partial<CommentsProps> = {}) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={["/b2/desk"]}>
      <Comments build={{ id: "b1", slug: "desk" }} request={null} {...props} />
    </MemoryRouter>
  </QueryClientProvider>
);
const page = (rows: BuildComment[]) => ({ comments: nestComments(rows), rows, nextAfter: null, workAvailable: true });
const composer = () => within(screen.getByTestId("comments-composer"));
const attach = async (box = composer()) => {
  fireEvent.click(box.getByRole("button", { name: "Attach work" }));
  fireEvent.click(await screen.findByText("Session 2 off"));
  await box.findByTestId("own-session");
};

beforeAll(() => Promise.all([import("./CommentOwnWorkBox"), import("./CommentOwnWorkTiles")]), 30_000);
beforeEach(() => {
  vi.clearAllMocks();
  resetWorkColumns();
  learnReposts(true);
  mocks.user = { id: "kit" };
  mocks.list.mockResolvedValue(page([comment("c1")]));
  mocks.post.mockResolvedValue(comment("c9"));
  mocks.readOwn.mockResolvedValue(OWN);
});
afterEach(() => {
  cleanup();
  forgetReposts();
});

describe("Attach work in a comment box", () => {
  it("isn't there before reposts are, or signed out", async () => {
    forgetReposts();
    const { unmount } = render(section());
    await screen.findByTestId("work-attach");
    expect(screen.queryByRole("button", { name: "Attach work" })).toBeNull();
    unmount();
    learnReposts(true);
    mocks.user = null;
    render(section());
    await screen.findByText("Body of c1");
    expect(screen.queryByRole("button", { name: "Attach work" })).toBeNull();
  });

  it("a draft's piece shows as readers will get it, and posts with no words", async () => {
    render(section());
    await screen.findByTestId("work-attach");
    const post = composer().getByRole("button", { name: "Post" });
    expect(post).toBeDisabled();
    await attach();
    expect(composer().getByTestId("own-in-box")).toHaveTextContent("From your draft Payroll engine · Snapshot of 26 Dec");
    expect(composer().getByTestId("draft-stays-private")).toHaveTextContent("Readers get a copy. The rest of your draft stays private.");
    // An output is not offered beside it, and the menu stays open for another.
    expect(screen.queryByTestId("work-attach")).toBeNull();
    expect(screen.getByText("Session 2 on")).toBeInTheDocument();
    fireEvent.click(post);
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith({ buildId: "b1", nodeId: null, body: "" }, [ENGINE.input]));
    await waitFor(() => expect(composer().queryByTestId("own-in-box")).toBeNull());
    expect(await screen.findByTestId("work-attach")).toBeInTheDocument();
  });

  it("a link added in the menu, whose own form is above the page, doesn't post the comment", async () => {
    render(section());
    await screen.findByTestId("work-attach");
    await attach();
    fireEvent.submit(screen.getByTestId("menu"));
    expect(mocks.post).not.toHaveBeenCalled();
    fireEvent.submit(screen.getByTestId("comments-composer"));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(1));
  });

  it("a part is refused in words, and Remove takes a piece out", async () => {
    render(section());
    await screen.findByTestId("work-attach");
    await attach();
    fireEvent.click(screen.getByText("Part"));
    expect(composer().getByRole("alert")).toHaveTextContent("A part can't go on a comment. Attach one of its sessions instead.");
    fireEvent.click(composer().getByRole("button", { name: "Remove Session 2 · The engine" }));
    expect(composer().queryByTestId("own-in-box")).toBeNull();
    expect(composer().queryByRole("alert")).toBeNull();
  });

  it("a key found keeps the words and the work, and says what and where under them", async () => {
    mocks.post.mockRejectedValue(new CommentRefusal("Your comment hasn't been shared. We found:\nAn Anthropic key in the attached session."));
    render(section());
    await screen.findByTestId("work-attach");
    await attach();
    fireEvent.change(composer().getByRole("textbox"), { target: { value: "Like this" } });
    fireEvent.click(composer().getByRole("button", { name: "Post" }));
    expect(await composer().findByRole("alert")).toHaveTextContent("An Anthropic key in the attached session.");
    expect(composer().getByRole("textbox")).toHaveValue("Like this");
    expect(composer().getByTestId("own-in-box")).toBeInTheDocument();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("a box holding a quote doesn't offer it, and what was attached waits for the quote to go", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const at = (request: CommentsProps["request"]) => (
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/b2/desk"]}>
          <Comments build={{ id: "b1", slug: "desk" }} pieces={directory} request={request} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const { rerender } = render(at(null));
    await screen.findByTestId("work-attach");
    await attach();
    rerender(at({ piece: quoted.key, mode: "quote", at: 1 }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Attach work" })).toBeNull());
    expect(composer().queryByTestId("own-in-box")).toBeNull();
    fireEvent.change(composer().getByRole("textbox"), { target: { value: "On this" } });
    fireEvent.click(composer().getByRole("button", { name: "Post" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith(expect.objectContaining({ body: "On this", work: expect.objectContaining({ workKind: "quote" }) }), []));
    expect(await composer().findByTestId("own-in-box")).toBeInTheDocument();
  });

  it("a reply carries work too, and an edit doesn't offer it", async () => {
    render(section());
    const row = within(await screen.findByTestId("comment"));
    fireEvent.click(row.getByRole("button", { name: "Edit" }));
    expect(screen.getAllByRole("button", { name: "Attach work" })).toHaveLength(1);
    fireEvent.click(row.getByRole("button", { name: "Cancel" }));
    fireEvent.click(row.getByRole("button", { name: "Reply" }));
    const reply = within(screen.getByTestId("comment-replies"));
    await attach(reply);
    fireEvent.click(reply.getByRole("button", { name: "Post reply" }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith({ buildId: "b1", parentId: "c1", body: "" }, [ENGINE.input]));
    await waitFor(() => expect(screen.queryByTestId("comment-replies")).toBeNull());
  });
});

describe("a posted comment with work", () => {
  it("shows each piece under the words, a draft's from its copy, and says what has gone", async () => {
    mocks.list.mockResolvedValue(page([WITH_WORK]));
    mocks.user = null;
    render(section());
    const row = within(await screen.findByTestId("comment-own"));
    expect(row.getByTestId("own-from")).toHaveTextContent("Payroll engine · Draft, 15 Dec");
    expect(row.getByTestId("own-session")).toHaveTextContent("Write the payslip engine");
    expect(row.getByTestId("original-gone")).toHaveTextContent("Step removed");
    expect(screen.queryByTestId("comment-body")).toBeNull();
    expect(mocks.readOwn).not.toHaveBeenCalled();
  });

  it("can lose its words in an edit, and the work stays where it was", async () => {
    mocks.list.mockResolvedValue(page([{ ...WITH_WORK, body: "Like this" }]));
    mocks.edit.mockResolvedValue({ ...WITH_WORK, body: "" });
    render(section());
    await screen.findByTestId("comment-own");
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByTestId("comment-own")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Edit your comment" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.edit).toHaveBeenCalledWith("c2", "", true));
  });

  it("kept for its replies, it keeps none of the work", async () => {
    mocks.list.mockResolvedValue(page([WITH_WORK, comment("r1", { parentId: "c2", createdAt: "2026-12-16T09:00:00.000Z" })]));
    mocks.remove.mockResolvedValue("kept");
    render(section());
    await screen.findByTestId("comment-own");
    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Delete comment" }));
    expect(await screen.findByTestId("comment-deleted")).toBeInTheDocument();
    expect(screen.queryByTestId("comment-own")).toBeNull();
  });
});
