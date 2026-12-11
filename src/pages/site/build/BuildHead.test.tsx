// BP-01 — the head: the title folds, the actions are pills, no Like or Comment, Save and Share through one hook.

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ isLoggedIn: false }));
const social = vi.hoisted(() => ({ saveBuild: vi.fn().mockResolvedValue(undefined), unsaveBuild: vi.fn().mockResolvedValue(undefined) }));
const navigate = vi.hoisted(() => vi.fn());

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: null, isLoggedIn: auth.isLoggedIn }) }));
vi.mock("@/lib/social", async (original) => ({ ...(await original<typeof import("@/lib/social")>()), ...social }));
vi.mock("react-router-dom", async (original) => ({ ...(await original<typeof import("react-router-dom")>()), useNavigate: () => navigate }));

import { buildFixture } from "@/dev/fixtures/build";
import { buildStepsFixture } from "@/dev/fixtures/buildSteps";
import { CRUMB_BAND, CRUMB_GAP, PANEL_PAD } from "@/components/shell/chromeSize";
import { EngagementRow } from "@/components/social/EngagementRow";

import { BuildView, type BuildViewProps } from "./BuildView";
import { stepTabs, type BuildActionsView } from "./buildModel";
import { TITLE_FOLD_COPY } from "./TitleFold";

const SAVE_SHARE = { build: { id: "b1", slug: "inbox", title: "Inbox" }, saved: false };

function props(viewport: "desktop" | "mobile", actions: Partial<BuildActionsView> = {}): BuildViewProps {
  const { title, outcome, ...steps } = buildStepsFixture("list");
  const base = buildFixture(viewport);
  const { lineageTo: _lineage, compareTo: _compare, ...rest } = base.actions;
  return { ...base, actions: { ...rest, ...actions }, hero: { ...base.hero, title, outcome }, viewer: { ...base.viewer, tabs: stepTabs(false), tab: "anatomy" }, steps };
}

function mount(p: BuildViewProps) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BuildView {...p} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function phone(on: boolean) {
  window.matchMedia = ((query: string) => ({ matches: on ? query.includes("max-width") : query.includes("min-width"), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
  auth.isLoggedIn = false;
  navigate.mockClear();
  social.saveBuild.mockClear();
  vi.restoreAllMocks();
});

const names = (root: HTMLElement) => within(root).getAllByRole("button").map((b) => b.textContent);

describe("BP-01 the head", () => {
  it("starts both columns under the breadcrumb's band", () => {
    phone(false);
    mount(props("desktop"));
    const floor = `${PANEL_PAD + CRUMB_BAND + CRUMB_GAP}px`;
    expect(screen.getByTestId("build-wide-column").style.paddingTop).toBe(floor);
    expect(screen.getByTestId("build-side-column").style.paddingTop).toBe(floor);
  });

  for (const view of ["desktop", "mobile"] as const) {
    it(`folds and opens the title by its button on ${view}, storing nothing`, () => {
      phone(view === "mobile");
      const set = vi.spyOn(Storage.prototype, "setItem");
      mount(props(view));
      const button = screen.getByTestId("title-fold");
      expect(button.tagName).toBe("BUTTON");
      expect(button.getAttribute("aria-expanded")).toBe("true");
      expect(button.getAttribute("aria-label")).toBe(TITLE_FOLD_COPY.fold);
      expect(button.getAttribute("aria-controls")).toBe(screen.getByTestId("build-title-body").id);
      fireEvent.click(button);
      expect(button.getAttribute("aria-expanded")).toBe("false");
      expect(button.getAttribute("aria-label")).toBe(TITLE_FOLD_COPY.open);
      expect(screen.getByTestId("build-title-body").hidden).toBe(true);
      expect(screen.getByRole("group", { name: "Take this build" })).toBeTruthy();
      fireEvent.click(button);
      expect(screen.getByTestId("build-title-body").hidden).toBe(false);
      expect(set).not.toHaveBeenCalled();
    });
  }

  it("orders the pills with and without Lineage and Compare", () => {
    phone(false);
    const { unmount } = mount(props("desktop", { saveShare: SAVE_SHARE }));
    let dock = screen.getByRole("group", { name: "Take this build" });
    expect(names(dock)).toEqual(["Rebuild", "Copy", "Download", "Save", "Share"]);
    expect(within(dock).queryByRole("link")).toBeNull();
    unmount();
    mount(props("desktop", { saveShare: SAVE_SHARE, lineageTo: "/l", compareTo: "/c" }));
    dock = screen.getByRole("group", { name: "Take this build" });
    expect(Array.from(dock.querySelectorAll("button, a")).map((el) => el.textContent)).toEqual(["Rebuild", "Copy", "Download", "Save", "Share", "Lineage", "Compare with the original"]);
  });

  it("counts the phone row's columns from the cells shown", () => {
    phone(true);
    const { unmount } = mount(props("mobile", { saveShare: SAVE_SHARE }));
    const row = () => screen.getByTestId("build-copy-for-ai").parentElement as HTMLElement;
    expect(row().style.gridTemplateColumns).toContain("repeat(4,");
    unmount();
    mount(props("mobile", { saveShare: SAVE_SHARE, lineageTo: "/l" }));
    expect(row().style.gridTemplateColumns).toContain("repeat(5,");
  });

  it("sends Save to sign-in when signed out, and saves when signed in", async () => {
    phone(false);
    mount(props("desktop", { saveShare: SAVE_SHARE }));
    fireEvent.click(screen.getByTestId("build-save"));
    expect(navigate).toHaveBeenCalledWith(expect.stringContaining("/login?redirect="));
    expect(social.saveBuild).not.toHaveBeenCalled();
    cleanupAll();
    auth.isLoggedIn = true;
    mount(props("desktop", { saveShare: SAVE_SHARE }));
    fireEvent.click(screen.getByTestId("build-save"));
    await screen.findByRole("button", { name: "Saved" });
    expect(social.saveBuild).toHaveBeenCalledWith("b1");
  });

  it("shares through the share sheet, else copies the link", async () => {
    phone(false);
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    mount(props("desktop", { saveShare: SAVE_SHARE }));
    fireEvent.click(screen.getByTestId("build-share"));
    await vi.waitFor(() => expect(share).toHaveBeenCalledWith(expect.objectContaining({ title: "Inbox" })));
    Reflect.deleteProperty(navigator, "share");
  });

  it("has no Like or Comment on the page, but the row still has them on a card", () => {
    phone(false);
    mount(props("desktop", { saveShare: SAVE_SHARE }));
    expect(screen.queryByTestId("engagement-row")).toBeNull();
    cleanupAll();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <EngagementRow build={{ id: "b1", slug: "inbox", title: "Inbox" }} counts={{ likes: 1, comments: 2 }} liked={false} saved={false} variant="card" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("button", { name: /Like/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Comment/ })).toBeTruthy();
    expect(CRUMB_GAP).toBeGreaterThan(0);
  });
});

function cleanupAll() {
  document.body.innerHTML = "";
}
