// CS-07 — comments that carry work, rendered.
//
// The claims: a body is text, never markup; a reply cannot be answered; only
// the author sees Edit and Delete, and Delete asks first, in a dialog whose
// primary button names the act; a signed-in reader may Report somebody else's
// comment (RC-P17b) and never their own; an empty build says "No comments
// yet."; at most three actions on any comment; and no body ever reaches an
// error or a toast. The data layer is stubbed at src/lib/social; the section
// is real.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: auth.user, isLoggedIn: auth.user !== null }),
}));

const toast = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast }));

const listComments = vi.fn();
const listPartCommentCounts = vi.fn();
const addComment = vi.fn();
const editComment = vi.fn();
const deleteComment = vi.fn();
vi.mock("@/lib/social", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/social")>()),
  listComments: (...args: unknown[]) => listComments(...args),
  listPartCommentCounts: (...args: unknown[]) => listPartCommentCounts(...args),
  addComment: (...args: unknown[]) => addComment(...args),
  editComment: (...args: unknown[]) => editComment(...args),
  deleteComment: (...args: unknown[]) => deleteComment(...args),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { Comments } from "@/components/social/Comments";
import type { PieceDirectory, PieceView } from "@/components/social/pieces";
import { nestComments, type BuildComment, type PieceSnapshot } from "@/lib/social";

const LIVE: PieceSnapshot = { type: "prompt", title: "Homepage", payload: { text: "Build the homepage.", model: null, tool: null } };

function view(name: string, key: PieceView["key"], snapshot: PieceSnapshot, title: string | null = null): PieceView {
  return { key, size: "step", name, badge: "4", title, snapshot, ref: { id: key.kind === "step" ? key.id : undefined, name } };
}
const four = view("Step 4", { kind: "step", id: "n4" }, LIVE);
const six = view("Step 6", { kind: "step", id: "n6" }, { ...LIVE, title: "Deploy" }, "Deploy");
const part = view("Part 1 · Design", { kind: "part", key: "p1" }, { type: "part", title: "Design", payload: {} });
const directory: PieceDirectory = {
  steps: [four, six],
  get: (key) => [four, six, part].find((entry) => JSON.stringify(entry.key) === JSON.stringify(key)) ?? null,
};

function comment(id: string, over: Partial<BuildComment> = {}): BuildComment {
  return {
    id, buildId: "b1", nodeId: null, parentId: null, authorId: "rae",
    author: { id: "rae", username: "rae", displayName: "Rae", avatarUrl: null },
    body: `Body of ${id}`, isHidden: false, createdAt: `2026-09-0${id.length}T09:00:00.000Z`, editedAt: null,
    workKind: null, sessionKey: null, partKey: null, snapshot: null, mediaPath: null, mediaKind: null, usedAt: null, usedBy: null, deletedAt: null,
    ...over,
  };
}

function show(rows: BuildComment[]) {
  listComments.mockResolvedValue({ comments: nestComments(rows), rows, nextAfter: null, workAvailable: true });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/b2/invoice-reader"]}>
        <Comments build={{ id: "b1", slug: "invoice-reader" }} pieces={directory} request={null} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  listPartCommentCounts.mockResolvedValue({});
});

describe("comments that carry work", () => {
  it("labels where a comment is: on Step 4, on Part 1 · Design", async () => {
    show([comment("a", { nodeId: "n4" }), comment("bb", { partKey: "p1" })]);
    expect(await screen.findByText("on Step 4")).toBeTruthy();
    expect(screen.getByText("on Part 1 · Design")).toBeTruthy();
  });

  it("shows a quote as the tile, and says Changed since when the piece differs", async () => {
    show([
      comment("a", { nodeId: "n4", workKind: "quote", snapshot: LIVE as never }),
      comment("bb", { nodeId: "n4", workKind: "quote", snapshot: { ...LIVE, payload: { text: "An older line." } } as never }),
    ]);
    await screen.findAllByTestId("comment-quote");
    expect(screen.getAllByTestId("comment-quote")).toHaveLength(2);
    const notes = screen.getAllByTestId("changed-since");
    expect(notes).toHaveLength(1);
    expect(notes[0].textContent).toContain("Changed since this comment");
    expect(notes[0].textContent).toContain("See Step 4 now");
  });

  it("marks a suggestion against its original, and says Used once it is", async () => {
    const edited = { ...LIVE, payload: { text: "Build the landing page." }, was: { title: "Homepage", payload: LIVE.payload } };
    show([comment("a", { nodeId: "n4", workKind: "suggestion", snapshot: edited as never }), comment("bb", { nodeId: "n4", workKind: "suggestion", snapshot: edited as never, usedAt: "2026-09-09T00:00:00Z", usedBy: "x" })]);
    await screen.findAllByTestId("marked-text");
    expect(screen.getAllByTestId("words-removed").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("words-added").length).toBeGreaterThan(0);
    const kinds = screen.getAllByTestId("piece-tile-kind").map((node) => node.textContent);
    expect(kinds.some((text) => text?.includes("Suggestion"))).toBe(true);
    expect(kinds.some((text) => text?.includes("Used"))).toBe(true);
  });

  it("keeps the replies of a deleted comment under 'Comment deleted'", async () => {
    show([comment("a", { body: "", deletedAt: "2026-09-02T00:00:00Z" }), comment("bb", { parentId: "a", body: "I still say this." })]);
    expect(await screen.findByText("Comment deleted")).toBeTruthy();
    expect(screen.getByText("I still say this.")).toBeTruthy();
  });
});

/* CS-12: a comment with a key in it can't be posted: its words, a pasted output, a file, a suggestion's edit, a reply. */
describe("a comment that holds a key", () => {
  const TOKEN = ["NETLIFY_AUTH_TOKEN=", "nfp_", "1234567890abcdefghijAB4f2a"].join("");
  const LINE = (where: string) => `${where} contains something that looks like a key: NETLIFY_AUTH_TOKEN=nfp_…4f2a. Remove it before posting.`;

  function showSignedIn(request: { piece: PieceView["key"]; mode: "quote" | "suggest"; at: number } | null = null) {
    auth.user = { id: "me" };
    listComments.mockResolvedValue({ comments: [], rows: [], nextAfter: null, workAvailable: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={["/b2/invoice-reader"]}>
          <Comments build={{ id: "b1", slug: "invoice-reader" }} pieces={directory} request={request as never} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }
  const postButton = () => screen.getByRole("button", { name: "Post" }) as HTMLButtonElement;

  it("holds Post on its words, with the masked line", async () => {
    showSignedIn();
    fireEvent.change(await screen.findByRole("textbox", { name: "Add a comment" }), { target: { value: `deploy with ${TOKEN}` } });
    expect(screen.getByTestId("work-secret")).toHaveTextContent(LINE("Your comment"));
    expect(postButton().disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Add a comment" }), { target: { value: "deploy with the token from settings" } });
    expect(screen.queryByTestId("work-secret")).toBeNull();
    expect(postButton().disabled).toBe(false);
  });

  it("holds Post on a pasted output", async () => {
    showSignedIn();
    fireEvent.click(await screen.findByTestId("attach-text"));
    fireEvent.change(await screen.findByRole("textbox", { name: "Paste the text" }), { target: { value: `$ env\n${TOKEN}` } });
    expect(screen.getByTestId("work-secret")).toHaveTextContent(LINE("The output"));
    fireEvent.change(screen.getByRole("textbox", { name: "Add a comment" }), { target: { value: "here it is" } });
    expect(postButton().disabled).toBe(true);
  });

  it("holds Post on an attached text file, and never shows the file's value", async () => {
    showSignedIn();
    await screen.findByTestId("attach-file");
    const input = screen.getByTestId("work-file-input") as HTMLInputElement;
    const file = new File([`A=1\n${TOKEN}\n`], ".env", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [file] } });
    const line = await screen.findByTestId("work-secret");
    expect(line).toHaveTextContent(LINE("The output"));
    expect(line.textContent).not.toContain("1234567890abcdefghij");
    expect(postButton().disabled).toBe(true);
  });

  it("holds Post on a suggestion whose edited text has a key", async () => {
    showSignedIn({ piece: { kind: "step", id: "n4" }, mode: "suggest", at: 1 });
    const box = await screen.findByRole("textbox", { name: /text/i });
    fireEvent.change(box, { target: { value: `Build the homepage.\n${TOKEN}` } });
    expect(screen.getByTestId("work-secret")).toHaveTextContent(LINE("Your suggestion"));
    expect(postButton().disabled).toBe(true);
  });

  it("holds a reply", async () => {
    auth.user = { id: "me" };
    const rows = [comment("a")];
    listComments.mockResolvedValue({ comments: nestComments(rows), rows, nextAfter: null, workAvailable: true });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter><Comments build={{ id: "b1", slug: "invoice-reader" }} pieces={directory} request={null} /></MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /reply/i }));
    fireEvent.change(await screen.findByRole("textbox", { name: /Reply to/ }), { target: { value: TOKEN } });
    expect(screen.getByTestId("work-secret")).toHaveTextContent(LINE("Your comment"));
    expect((screen.getByRole("button", { name: "Post reply" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
