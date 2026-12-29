// UI-P31 — the Rebuild and lineage containers: which data-layer function each
// step reaches, with what, and what the reader is shown. The data layer is
// stubbed and its calls read back, as the build page's test does.

import { HelmetProvider } from "react-helmet-async";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getBuildHeaderBySlug = vi.fn();
const getRebuildDraft = vi.fn();
const startRebuild = vi.fn();
const getBuild = vi.fn();
const getBuildFamily = vi.fn();
const getBuildClocks = vi.fn();
const publishRebuild = vi.fn();
const auth = vi.hoisted(() => ({ isLoggedIn: true, loading: false, userId: "me" as string | null }));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ isLoggedIn: auth.isLoggedIn, loading: auth.loading, user: auth.userId ? { id: auth.userId } : null }),
}));
vi.mock("@/lib/build", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/build")>()),
  getBuildHeaderBySlug: (slug: string) => getBuildHeaderBySlug(slug),
  getRebuildDraft: (input: unknown) => getRebuildDraft(input),
  startRebuild: (input: unknown) => startRebuild(input),
  getBuild: (id: string) => getBuild(id),
  getBuildFamily: (input: unknown) => getBuildFamily(input),
  getBuildClocks: (ids: string[]) => getBuildClocks(ids),
  publishRebuild: (draft: unknown, note: unknown) => publishRebuild(draft, note),
}));

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", async (importOriginal) => {
  const real = await importOriginal<{ supabase: object }>();
  return { ...real, supabase: Object.assign(Object.create(real.supabase), { rpc }) };
});

import { NO_CHANGES_REASON, serialiseChangeSet, changeSet } from "@/lib/build";
import { VERSION_COPY } from "@/lib/making/versionWords";

import { LineagePage } from "./LineagePage";
import { RebuildPage } from "./RebuildPage";
import { PICK_PROMPT, ROOT_NOTE } from "./LineageView";

const nodeTypes = [
  { key: "system_prompt", label: "System prompt", category: "instruction", renderer: "instruction", copyable: true, is_active: true, sort: 1,
    schema: { fields: [{ key: "text", label: "Text", type: "text" }] } },
  { key: "result", label: "Result", category: "evidence", renderer: "evidence", copyable: false, is_active: true, sort: 2,
    schema: { fields: [{ key: "summary", label: "Summary", type: "text" }] } },
];

const node = (id: string, type: string, title: string, payload: Record<string, unknown> = {}) => ({
  id, build_id: "b", parent_id: null, position: 0, type, title, note: null, payload,
  source_ref: null, event_id: null, is_gap: false, created_at: "", children: [],
});

const header = (over: Record<string, unknown>) => ({
  id: "src", slug: "invoice-triage", title: "Invoice triage agent", outcome: "Routes invoices.", creator_id: "maya",
  shape: "agent", status: "published", made_for: [], made_with: [], live_url: null, repo_url: null,
  hero_node_id: null, cover_media_id: null, cost_setup: null, cost_monthly: null, currency: null, time_to_first_result: null,
  completeness: 60, reproduction_count: 4, rebuild_count: 0, last_confirmed_at: null, last_confirmed_model: null,
  published_at: "2026-09-01T00:00:00Z", parent_build_id: null, root_build_id: null, forked_from_event_id: null,
  rebuild_note: null, source_title_at_fork: null, source_handle_at_fork: null, created_at: "", updated_at: "",
  ...over,
});

const SOURCE = header({});
const DRAFT = header({
  id: "draft", slug: "multi-currency-triage", title: "Multi-currency triage", creator_id: "me", status: "draft",
  published_at: null, reproduction_count: 0, parent_build_id: "src", root_build_id: "src",
  source_title_at_fork: "Invoice triage agent", source_handle_at_fork: "maya", rebuild_note: "Euros too.",
});

const sourceRecord = {
  build: SOURCE,
  tree: [node("s1", "system_prompt", "System prompt", { text: "You triage invoices." }), node("s2", "result", "Run log", { summary: "Worked." })],
  tray: [], events: [], nodeTypes,
};
/** A draft that changed its prompt: it diverged, and carries evidence, so the gate is open. */
const readyDraft = {
  build: DRAFT,
  tree: [node("d1", "system_prompt", "System prompt", { text: "You triage invoices in any currency." }), node("d2", "result", "Run log", { summary: "Worked." })],
  tray: [], events: [], nodeTypes,
};

const familyRow = (id: string, title: string, parent: string | null, depth: number, children: unknown[] = []) => ({
  id, parent_build_id: parent, depth, slug: `${id}-slug`, title, creator_id: `${id}-maker`,
  published_at: "2026-09-01T00:00:00Z", reproduction_count: 2, rebuild_note: null,
  maker: { id: `${id}-maker`, username: `${id}maker`, display_name: null, avatar_url: null }, children,
});

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="path" data-hash={location.hash}>{`${location.pathname}${location.search}`}</span>;
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <LocationProbe />
          <Routes>
            <Route path="/rebuild/:slug" element={<RebuildPage />} />
            <Route path="/b2/:slug/lineage" element={<LineagePage />} />
            <Route path="*" element={<p>elsewhere</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.isLoggedIn = true;
  auth.loading = false;
  auth.userId = "me";
  getBuildHeaderBySlug.mockResolvedValue(SOURCE);
  getRebuildDraft.mockResolvedValue(DRAFT);
  startRebuild.mockResolvedValue(DRAFT);
  getBuild.mockImplementation(async (id: string) => (id === "src" ? sourceRecord : id === "draft" ? readyDraft : null));
  getBuildFamily.mockResolvedValue(familyRow("src", "Invoice triage agent", null, 0, [familyRow("other", "Triage for NGOs", "src", 1)]));
  getBuildClocks.mockResolvedValue(new Map());
  publishRebuild.mockResolvedValue({ ...DRAFT, status: "published" });
});

const arrived = (path: string) => waitFor(() => expect(screen.getByTestId("path").textContent).toBe(path));

/* RE-15: `?making=`: nothing is made until they say so. */
describe("RebuildPage from a finished making", () => {
  const step = (over: Record<string, unknown> = {}) => ({ at: 1, number: 1, step_id: "s1", type: "system_prompt", title: "System prompt", session: null, reached: true, can_read: true, done: true, changes: [{ what: "Euros too", text: "Triage in {currency}." }], outcome: null, got: null, said_by: null, went_on: false, ...over });
  const state = (over: Record<string, unknown> = {}) => ({ id: "m1", build_id: "src", title: "Invoice triage agent", builder: "maya", what: "build", variables: { currency: "Euros at Harwood" }, state: "finished", served: true, slug: "invoice-triage", build_changed: false, version: null, frame: {}, next: null, created_at: "2026-10-01T00:00:00Z", steps: [step()], ...over });
  const making = (of: Record<string, unknown> | { code: string }, list: unknown = []) =>
    rpc.mockImplementation(async (name: string) => {
      if (name === "list_makings") return list === null ? { data: null, error: { code: "PGRST202" } } : { data: { items: list }, error: null };
      if ("code" in of) return { data: null, error: of };
      const shown = of as ReturnType<typeof state>;
      return { data: name === "making_state" ? shown : name === "making_step_copies" ? shown.steps.map((one) => ({ ...one, step: { id: "s1", type: "system_prompt", payload: { text: "You triage in {currency}." }, pieces: [] } })) : {}, error: null };
    });
  const AT = "/rebuild/invoice-triage?making=m1";
  const button = (name: string) => screen.findByRole("button", { name });

  it("lists what is theirs, makes nothing by itself, and on the yes makes one credited draft the list knows", async () => {
    getRebuildDraft.mockResolvedValue(null);
    making(state());
    renderAt(AT);
    const make = await button(VERSION_COPY.make);
    expect(screen.getByTestId("version-value")).toHaveTextContent("currencyEuros at Harwood");
    expect(screen.getByRole("radio", { name: VERSION_COPY.variable })).toHaveAttribute("aria-checked", "true");
    expect(startRebuild).not.toHaveBeenCalled();
    fireEvent.click(make);
    await arrived("/compose/draft?from=rebuild");
    expect(startRebuild).toHaveBeenCalledTimes(1);
    const { sourceBuildId, adapt } = startRebuild.mock.calls[0][0] as { sourceBuildId: string; adapt: (nodes: unknown[]) => { payload: { text: string } }[] };
    expect(sourceBuildId).toBe("src");
    expect(adapt([sourceRecord.tree[0]])[0].payload.text).toBe("Triage in {currency}.");
    expect(rpc).toHaveBeenCalledWith("set_making", { _id: "m1", _to: { version_id: "draft" } });
  });

  it("Show keeps what they typed, and a build changed since is said on the draft", async () => {
    getRebuildDraft.mockResolvedValue(null);
    making(state({ build_changed: true }));
    renderAt(AT);
    fireEvent.click(await screen.findByRole("radio", { name: VERSION_COPY.show }));
    fireEvent.click(await button(VERSION_COPY.make));
    await arrived("/compose/draft?from=rebuild&since=1");
    const { adapt } = startRebuild.mock.calls[0][0] as { adapt: (nodes: unknown[]) => { payload: { text: string } }[] };
    expect(adapt([sourceRecord.tree[0]])[0].payload.text).toBe("Triage in Euros at Harwood.");
  });

  it("asks about a draft they already have, and uses it as it is", async () => {
    making(state());
    renderAt(AT);
    fireEvent.click(await button(VERSION_COPY.useDraft));
    await arrived("/compose/draft?from=rebuild");
    expect(startRebuild).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith("set_making", { _id: "m1", _to: { version_id: "draft" } });
  });

  it("with nothing changed, says what a rebuild needs and offers a comment that isn't posted", async () => {
    getRebuildDraft.mockResolvedValue(null);
    making(state({ variables: {}, steps: [step({ changes: [] }), step({ at: 2, number: 2, step_id: "s2", type: "eval_run", title: "Totals", changes: [], outcome: "as_expected", got: "12 of 12", said_by: "you" })] }));
    renderAt(AT);
    fireEvent.click(await button(VERSION_COPY.comment));
    await arrived("/b2/invoice-triage");
    expect(startRebuild).not.toHaveBeenCalled();
    expect(JSON.parse(window.sessionStorage.getItem("signin:finish:v1") ?? "{}")).toMatchObject({ kind: "comment", on: "src", with: { mode: "output", text: "Totals: As expected: 12 of 12" } });
  });

  it("says why there is nothing to post yet, and opens the draft once there is one", async () => {
    getRebuildDraft.mockResolvedValue(null);
    making(state({ variables: {}, steps: [step({ changes: [] })] }));
    const nothing = renderAt(AT);
    expect(await screen.findByText(NO_CHANGES_REASON)).toBeInTheDocument();
    nothing.unmount();
    making(state({ state: "making", steps: [step({ done: false })] }));
    const early = renderAt(AT);
    expect(await screen.findByText(VERSION_COPY.unfinished(1))).toBeInTheDocument();
    early.unmount();
    making({ code: "BGNOF" });
    const other = renderAt(AT);
    expect(await screen.findByText(VERSION_COPY.notFoundTitle)).toBeInTheDocument();
    other.unmount();
    making(state({ version: { id: "theirs", slug: "theirs", posted: true } }));
    renderAt(AT);
    await arrived("/b2/theirs");
    expect(startRebuild).not.toHaveBeenCalled();
  });

  it("one kept in this browser is found once it is in the account; before the migration it is a rebuild as it always was", async () => {
    making(state(), [state()]);
    const found = renderAt("/rebuild/invoice-triage?making=here");
    await button(VERSION_COPY.another);
    found.unmount();
    making(state(), null);
    renderAt("/rebuild/invoice-triage?making=here");
    await arrived("/compose/draft?from=rebuild");
  });
});

describe("RebuildPage (site frame)", () => {
  it("sends a signed-out reader to sign in and back, hash included", async () => {
    auth.isLoggedIn = false;
    auth.userId = null;
    renderAt("/rebuild/invoice-triage#session-s1");
    await waitFor(() => expect(screen.getByTestId("path").textContent).toBe("/login?redirect=%2Frebuild%2Finvoice-triage%23session-s1"));
    expect(startRebuild).not.toHaveBeenCalled();
  });

  it("goes straight to the composer on the reader's own draft, with no page between (CS-09)", async () => {
    renderAt("/rebuild/invoice-triage");
    await arrived("/compose/draft?from=rebuild");
    expect(getRebuildDraft).toHaveBeenCalledWith({ sourceBuildId: "src", creatorId: "me" });
    expect(startRebuild).not.toHaveBeenCalled();
    expect(screen.queryByTestId("rebuild-view")).toBeNull();
  });

  it("starts one, once, when the reader has none, then goes to the composer", async () => {
    getRebuildDraft.mockResolvedValue(null);
    renderAt("/rebuild/invoice-triage");
    await arrived("/compose/draft?from=rebuild");
    expect(startRebuild).toHaveBeenCalledTimes(1);
    expect(startRebuild).toHaveBeenCalledWith({ sourceBuildId: "src" });
  });

  it("opens the composer on the copy of the step it started from (CS-09)", async () => {
    // The copy's ids are new: s2 in the source is d2 in the draft.
    renderAt("/rebuild/invoice-triage#node-s2");
    await arrived("/compose/draft?from=rebuild&node=d2");
    expect(getBuild).toHaveBeenCalledWith("src");
    expect(getBuild).toHaveBeenCalledWith("draft");
  });

  it("opens on the first step, keeping the hash, for a session or a part", async () => {
    renderAt("/rebuild/invoice-triage#session-s1");
    await arrived("/compose/draft?from=rebuild");
    expect(screen.getByTestId("path").getAttribute("data-hash")).toBe("#session-s1");
    expect(getBuild).not.toHaveBeenCalled();
  });

  it("opens on the first step when a step cannot be paired", async () => {
    renderAt("/rebuild/invoice-triage#node-gone");
    await arrived("/compose/draft?from=rebuild");
  });

  it("says so when the slug names no build, and forks nothing", async () => {
    getBuildHeaderBySlug.mockResolvedValue(null);
    renderAt("/rebuild/nothing-here");
    expect(await screen.findByText("Nothing at this address.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Rebuild" })).toBeTruthy();
    expect(startRebuild).not.toHaveBeenCalled();
  });

  it("says it couldn't load this build when the fork fails, naming the draft, never the cause, and asks again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getRebuildDraft.mockResolvedValue(null);
    startRebuild.mockRejectedValueOnce(new Error("startRebuild failed: permission denied")).mockResolvedValue(undefined);
    renderAt("/rebuild/invoice-triage");
    const failed = await screen.findByRole("alert", { name: "Your draft" });
    expect(failed.textContent).toContain("Couldn't load this build. Try again.");
    expect(screen.queryByText(/permission denied/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(startRebuild).toHaveBeenCalledTimes(2));
    vi.restoreAllMocks();
  });
});

describe("LineagePage (site frame)", () => {
  const rebuildRecord = {
    build: header({ id: "other", slug: "other-slug", title: "Triage for NGOs", parent_build_id: "src" }),
    tree: [node("o1", "system_prompt", "System prompt", { text: "You triage NGO invoices." })],
    tray: [], events: [], nodeTypes,
  };

  beforeEach(() => {
    getBuild.mockImplementation(async (id: string) => (id === "src" ? sourceRecord : id === "other" ? rebuildRecord : null));
  });

  it("draws the family, and asks the reader to pick a build before reading anything else", async () => {
    renderAt("/b2/invoice-triage/lineage");
    await screen.findByTestId("lineage-view");
    await waitFor(() => expect(screen.getAllByTestId("family-node")).toHaveLength(2));
    expect(getBuildFamily).toHaveBeenCalledWith({ rootId: "src", currentId: "src" });
    expect(screen.getByTestId("changes-panel").textContent).toContain(PICK_PROMPT);
    expect(getBuild).not.toHaveBeenCalled();
    // The build in the address is marked as where the reader is.
    expect(screen.getAllByTestId("family-node")[0].getAttribute("aria-current")).toBe("page");
  });

  it("shows what a picked rebuild changed against the build it came from", async () => {
    renderAt("/b2/invoice-triage/lineage");
    await screen.findByTestId("lineage-view");
    const nodes = await screen.findAllByTestId("family-node");
    fireEvent.click(nodes[1]);
    await waitFor(() => expect(screen.getAllByTestId("change-row").length).toBeGreaterThan(0));
    expect(getBuild).toHaveBeenCalledWith("other");
    expect(getBuild).toHaveBeenCalledWith("src");
    const keys = screen.getAllByTestId("change-row").map((row) => row.getAttribute("data-change-key"));
    expect(keys).toEqual(serialiseChangeSet(changeSet(sourceRecord as never, rebuildRecord as never)).map((line) => line.key));
    const panel = screen.getByTestId("changes-panel");
    expect(within(panel).getByRole("link", { name: "Open this build" }).getAttribute("href")).toBe("/b2/other-slug");
    expect(nodes[1].getAttribute("aria-pressed")).toBe("true");
  });

  it("says the root has nothing to compare with", async () => {
    renderAt("/b2/invoice-triage/lineage");
    await screen.findByTestId("lineage-view");
    fireEvent.click((await screen.findAllByTestId("family-node"))[0]);
    expect(screen.getByTestId("changes-panel").textContent).toContain(ROOT_NOTE);
    expect(getBuild).not.toHaveBeenCalled();
  });

  it("says a build nobody has rebuilt has no rebuilds, and that nothing has changed", async () => {
    getBuildFamily.mockResolvedValue(familyRow("src", "Invoice triage agent", null, 0));
    renderAt("/b2/invoice-triage/lineage");
    await screen.findByTestId("lineage-view");
    expect((await screen.findByTestId("family-empty")).textContent).toBe("This build has no rebuilds yet.");
    expect(screen.getByTestId("changes-empty").textContent).toBe("Nothing has changed yet.");
  });

  it("says when there is no build at the address", async () => {
    getBuildHeaderBySlug.mockResolvedValue(null);
    renderAt("/b2/nothing-here/lineage");
    expect(await screen.findByText("Nothing at this address.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Lineage" })).toBeTruthy();
  });
});
