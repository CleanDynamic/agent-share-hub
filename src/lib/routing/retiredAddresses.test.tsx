// UX-11 P1: every retired address lands, in one hop, where that thing lives now, with its search string and hash kept.
// The real <App/> is rendered at the old address, so the table in src/App.tsx is what is under test, not a copy of it.
import { render, waitFor } from "@testing-library/react";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/routing/RouteWarmup", () => ({ RouteWarmup: () => null }));
/* The redirect draws the new page's placeholder while it hands over; this test is about where the address goes, and the
   placeholders need the frame's providers, which the stand-in Layout below does not mount. */
vi.mock("@/lib/routing/RoutePlaceholder", () => ({ RoutePlaceholder: () => null }));
/* SW-06b P2: every destination is a guarded page, and the guard's own answer (signed out: on to /login) is not what this test is
   about. Left to the real session check, that second replace landed before or after the hop count by chance, so the table ran
   with no session settled at all. The reader is fixed instead: signed in for the table, signed out for the one test of the guard. */
const reader = vi.hoisted(() => ({ signedIn: true }));
vi.mock("@/contexts/AuthContext", () => {
  const user = { id: "00000000-0000-4000-8000-000000000001" };
  return {
    AuthProvider: ({ children }: { children: unknown }) => children,
    useAuth: () => ({
      session: reader.signedIn ? { user } : null,
      user: reader.signedIn ? user : null,
      profile: null,
      isLoggedIn: reader.signedIn,
      isAdmin: false,
      isCreator: false,
      loading: false,
      profileLoading: false,
      signOut: async () => undefined,
      refreshProfile: async () => undefined,
    }),
  };
});
vi.mock("@/components/Layout", async () => {
  const { Outlet } = await import("react-router-dom");
  return { Layout: () => <Outlet /> };
});

import App from "@/App";
import { preloadComposer } from "@/pages/site/compose/preload";

/* SW-06b P2: signed in, /compose/new starts the composer's code loading (`preloadComposer`, once per file). It is a large import
   that can outlive the file, and an import landing after the environment is torn down fails the run. The file waits for it. */
afterAll(async () => {
  await preloadComposer();
}, 60_000);

/** [old address, where it lands]. Search and hash ride along unless the row says otherwise. */
const RETIRED: ReadonlyArray<readonly [string, string]> = [
  // The Solvers board and the legacy leaderboard (UX-08 P5).
  ["/openbuilds/solvers", "/openbuilds"],
  ["/bounties/solvers", "/openbuilds"],
  ["/b/abc123/leaderboard", "/openbuilds"],
  // The old bounty form and the old conversion page (UX-11 P1).
  ["/bounty/new", "/compose/new"],
  ["/convert/abc123", "/drafts"],
  // Every form of the old bounty editor: with or without a draft id, it lands on Drafts (UX-11 follow-up).
  ["/drafts/posts", "/drafts"],
  // The requests page and a request's own page (UX-11): the request system is gone.
  ["/openbuilds/requests", "/openbuilds"],
  ["/openbuilds/abc123/solve", "/openbuilds"],
  ["/bounties/abc123/solve", "/openbuilds"],
  ["/upload/bounty", "/drafts"],
  ["/upload/bounty?id=draft-9", "/drafts"],
  // The older bounties and gallery addresses (SV-02).
  ["/bounties", "/openbuilds"],
  ["/gallery", "/builds"],
  // The old discovery addresses (RC-P05).
  ["/browse", "/builds"],
  ["/discover", "/builds"],
  ["/discover-legacy", "/builds"],
  ["/recent", "/builds"],
  ["/fyp", "/builds"],
  ["/feed", "/builds"],
  ["/category/agents", "/builds"],
  // The old maker and list addresses (RC-P22).
  ["/creator", "/profile"],
  ["/creator/maya", "/profile/maya"],
  ["/my-uploads", "/profile"],
  ["/saved", "/library"],
  // A topic is at /openbuilds/topics/:id (UX-05).
  ["/openbuilds/posts/t1", "/openbuilds/topics/t1"],
];

/** The history calls made since the last `openAt`: one hop is one replace and no push. */
const calls = { replaces: [] as string[], pushes: [] as string[] };
const realReplace = window.history.replaceState.bind(window.history);
const realPush = window.history.pushState.bind(window.history);
window.history.replaceState = (state, title, url) => {
  if (url != null) calls.replaces.push(String(url));
  realReplace(state, title, url);
};
window.history.pushState = (state, title, url) => {
  if (url != null) calls.pushes.push(String(url));
  realPush(state, title, url);
};

function openAt(address: string) {
  realReplace({}, "", address);
  calls.replaces.length = 0;
  calls.pushes.length = 0;
  return render(<App />);
}

describe("UX-11 P1 · retired addresses", () => {
  beforeEach(() => {
    reader.signedIn = true;
  });

  it.each(RETIRED)("%s lands on %s, replacing the entry, in one hop", async (from, to) => {
    const view = openAt(from);
    await waitFor(() => expect(window.location.pathname).toBe(to));
    // One hop: the history entry is replaced once, never pushed, and nothing passes through a third address.
    expect(calls.pushes).toEqual([]);
    expect(calls.replaces.filter((url) => url !== from)).toEqual([to]);
    view.unmount();
  });

  it.each([
    ["/browse?q=agents#top", "/builds?q=agents#top"],
    ["/gallery?q=x", "/builds?q=x"],
    ["/bounty/new?x=1", "/compose/new?x=1"],
    ["/convert/abc?x=1", "/drafts?x=1"],
    ["/openbuilds/solvers?x=1#y", "/openbuilds?x=1#y"],
  ])("%s keeps its search string and hash: %s", async (from, to) => {
    const view = openAt(from);
    await waitFor(() => expect(window.location.pathname + window.location.search + window.location.hash).toBe(to));
    view.unmount();
  });

  it("a signed-out visitor ends on sign-in, which returns to the new address", async () => {
    reader.signedIn = false;
    const view = openAt("/upload/bounty");
    // Only where it ends: the guard sends it to /login?redirect=/drafts, and /login is the sign-in dialog over Home, so it ends
    // on Home with the dialog asked for and the new address to return to. How many hops that takes is the guard's business.
    await waitFor(() => {
      const query = new URLSearchParams(window.location.search);
      expect([window.location.pathname, query.get("signin"), query.get("redirect")]).toEqual(["/", "login", "/drafts"]);
    });
    view.unmount();
  });
});
