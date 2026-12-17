// UX-05 Part 3, CM-10 Part 3, CM-11: Settings, the space page's tab for the roles that can change them. Make a space went (Find spaces);
// Invite only is offered only to a space that already is.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getSpaceCrowd = vi.fn();
const updateSpace = vi.fn();
const updateSpacePurpose = vi.fn();
const setSpaceInfo = vi.fn();
const handOverSpace = vi.fn();
const personByHandle = vi.fn();
const listSpaces = vi.fn();
const listMySpaces = vi.fn();
const addModeratorByHandle = vi.fn();
let user: { id: string } | null = { id: "u1" };

vi.mock("@/lib/openbuilds", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/openbuilds")>()),
  getSpaceCrowd: (...args: unknown[]) => getSpaceCrowd(...args),
  updateSpace: (...args: unknown[]) => updateSpace(...args),
  updateSpacePurpose: (...args: unknown[]) => updateSpacePurpose(...args),
  setSpaceInfo: (...args: unknown[]) => setSpaceInfo(...args),
  handOverSpace: (...args: unknown[]) => handOverSpace(...args),
  personByHandle: (...args: unknown[]) => personByHandle(...args),
  listSpaces: (...args: unknown[]) => listSpaces(...args),
  listMySpaces: () => listMySpaces(),
  addModeratorByHandle: (...args: unknown[]) => addModeratorByHandle(...args),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { SpaceSettings } from "./SpaceSettings";

const space = {
  id: "s1",
  slug: "evals",
  name: "Evals",
  description: "Scoring work",
  rules: "Be kind.",
  creatorId: "u1",
  whoCanPost: "members",
  postOrder: "newest",
  defaultView: "thread",
  createdAt: "2026-10-01T00:00:00Z",
};
const about = { examples: ["RAG", "MCP"], notFor: "Tool bug reports", info: [{ text: "Start here", href: "/openbuilds/topics/p1" }] };
const crowd = (role: string, runs: boolean, live = true) => ({
  space,
  creator: { id: "u1", handle: "sam" },
  runners: [{ id: "u1", handle: "sam", name: "Sam", avatarUrl: null }],
  moderators: [{ id: "u2", handle: "ola", name: "Ola", avatarUrl: null }],
  role,
  runs,
  about: live ? about : null,
});

function draw(props: { slug: string }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SpaceSettings {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  user = { id: "u1" };
  toast.mockReset();
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
  getSpaceCrowd.mockReset().mockResolvedValue(crowd("moderator", true));
  updateSpace.mockReset().mockResolvedValue(space);
  updateSpacePurpose.mockReset().mockResolvedValue(space);
  setSpaceInfo.mockReset().mockResolvedValue(undefined);
  handOverSpace.mockReset().mockResolvedValue(undefined);
  personByHandle.mockReset().mockResolvedValue({ id: "u2", username: "ola" });
  listSpaces.mockReset().mockResolvedValue({ spaces: [{ ...space, id: "s2", slug: "other", name: "Other space", whoCanPost: "invite", rules: "No ads.", postOrder: "newest", defaultView: "wall" }], next: null });
  listMySpaces.mockReset().mockResolvedValue([]);
  addModeratorByHandle.mockReset().mockResolvedValue({ id: "u2", handle: "ola" });
});

describe("Settings for the people who run a space", () => {
  it("has what it's for, its rules, who can post, its moderators, hand over and the space information", async () => {
    draw({ slug: "evals" });
    expect(await screen.findByText("You run this space. Its moderators keep the space information.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "What it's for" })).toHaveValue("Scoring work");
    expect(screen.getByRole("textbox", { name: "Examples" })).toHaveValue("RAG, MCP");
    expect(screen.getByRole("textbox", { name: "Not for" })).toHaveValue("Tool bug reports");
    expect(screen.getByRole("textbox", { name: "Rules" })).toHaveValue("Be kind.");
    expect(screen.getByRole("textbox", { name: "Line 1" })).toHaveValue("Start here");
    const who = screen.getByRole("radiogroup", { name: "Who can post" });
    expect(within(who).getAllByRole("radio").map((radio) => (radio as HTMLInputElement).labels?.[0]?.textContent)).toEqual(["Anyone", "Members"]);
    expect(screen.getByRole("group", { name: "Hand over" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Moderators" })).toBeInTheDocument();
    // CM-01: nothing ranks.
    expect(screen.queryByRole("radiogroup", { name: "Order posts by" })).toBeNull();
    expect(within(screen.getByRole("radiogroup", { name: "Open posts in" })).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Replies", "Shared work"]);
  });

  it("saves the purpose, the rules and the information", async () => {
    draw({ slug: "evals" });
    await waitFor(() => expect(screen.getByRole("radio", { name: "Members" })).toBeChecked());
    fireEvent.change(screen.getByRole("textbox", { name: "Rules" }), { target: { value: "Be kind.\nShow the build." } });
    fireEvent.change(screen.getByRole("textbox", { name: "Examples" }), { target: { value: "RAG, MCP, n8n" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Line 2" }), { target: { value: "Remove keys before posting." } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateSpace).toHaveBeenCalledWith("s1", { description: "Scoring work", whoCanPost: "members", rules: "Be kind.\nShow the build.", defaultView: "thread" }));
    expect(updateSpacePurpose).toHaveBeenCalledWith("s1", { examples: ["RAG", "MCP", "n8n"], notFor: "Tool bug reports" });
    expect(setSpaceInfo).toHaveBeenCalledWith("s1", [{ text: "Start here", href: "/openbuilds/topics/p1" }, { text: "Remove keys before posting.", href: null }]);
    await waitFor(() => expect(toast).toHaveBeenCalled());
  });

  it("copies another space's settings, not its name, description or members", async () => {
    draw({ slug: "evals" });
    await waitFor(() => expect(screen.getByRole("radio", { name: "Members" })).toBeChecked());
    await waitFor(() => expect(listSpaces).toHaveBeenCalled());
    fireEvent.keyDown(screen.getByRole("button", { name: "Start from another space's settings" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Other space" }));
    // Private spaces are out of scope: copying an invite-only space's settings keeps who can post as it was.
    expect(screen.queryByRole("radio", { name: "Invite only" })).toBeNull();
    expect(screen.getByRole("radio", { name: "Members" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: "Rules" })).toHaveValue("No ads.");
  });

  it("offers Invite only only to a space that already is, so it can leave it", async () => {
    getSpaceCrowd.mockResolvedValue({ ...crowd("moderator", true), space: { ...space, whoCanPost: "invite" } });
    draw({ slug: "evals" });
    await waitFor(() => expect(screen.getByRole("radio", { name: "Invite only" })).toBeChecked());
    fireEvent.click(screen.getByRole("radio", { name: "Anyone" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateSpace).toHaveBeenCalledWith("s1", expect.objectContaining({ whoCanPost: "anyone" })));
  });

  it("Discard changes puts the stored settings back", async () => {
    draw({ slug: "evals" });
    const rules = await screen.findByRole("textbox", { name: "Rules" });
    fireEvent.change(rules, { target: { value: "Changed" } });
    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Rules" })).toHaveValue("Be kind."));
    expect(updateSpace).not.toHaveBeenCalled();
  });

  it("adds a moderator by @handle, and hands the space over", async () => {
    draw({ slug: "evals" });
    await waitFor(() => expect(screen.getByRole("radio", { name: "Members" })).toBeChecked());
    fireEvent.change(screen.getByRole("textbox", { name: "Moderator handle" }), { target: { value: "@ana" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(addModeratorByHandle).toHaveBeenCalledWith("s1", "@ana"));
    fireEvent.change(screen.getByRole("textbox", { name: "Hand over to" }), { target: { value: "@ola" } });
    fireEvent.click(within(screen.getByRole("group", { name: "Hand over" })).getByRole("button", { name: "Hand over" }));
    await waitFor(() => expect(handOverSpace).toHaveBeenCalledWith("s1", "u2"));
    await waitFor(() => expect(toast).toHaveBeenCalled());
  });

  it("before the migration: no examples, not for, information or hand over; the purpose and rules still save", async () => {
    getSpaceCrowd.mockResolvedValue(crowd("moderator", true, false));
    draw({ slug: "evals" });
    expect(await screen.findByRole("textbox", { name: "Rules" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Examples" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Space information" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Hand over" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateSpace).toHaveBeenCalled());
    expect(updateSpacePurpose).not.toHaveBeenCalled();
    expect(setSpaceInfo).not.toHaveBeenCalled();
  });
});

describe("Settings for a moderator", () => {
  it("keeps the space information only, and never a read-only copy of the rest", async () => {
    user = { id: "u2" };
    getSpaceCrowd.mockResolvedValue(crowd("moderator", false));
    draw({ slug: "evals" });
    expect(await screen.findByText("You moderate this space. The people who run it keep its purpose and rules.")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Space information" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Rules" })).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Who can post" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Moderators" })).toBeNull();
    expect(screen.queryByText("Only the creator can change these.")).toBeNull();
    fireEvent.change(screen.getByRole("textbox", { name: "Line 1" }), { target: { value: "Start here: sign-in" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(setSpaceInfo).toHaveBeenCalledWith("s1", [{ text: "Start here: sign-in", href: "/openbuilds/topics/p1" }]));
    expect(updateSpace).not.toHaveBeenCalled();
    await waitFor(() => expect(toast).toHaveBeenCalled());
  });
});
