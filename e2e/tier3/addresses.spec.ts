// CS-06 — addresses for every piece: #node-, #session-, #part-, #comment- and #comments open the build page with that piece
// selected and in view; a piece that is no longer in the build opens the page at the top with one line.
// Same faked backend as build-comments.spec.ts (nothing reaches the network).
//
// THE BACKEND IS FAKED (CONTRACT §7): /rest/v1/, /auth/v1/, /storage/v1/ and
// /functions/v1/ are answered here, the realtime socket and the font CDN are
// silenced, and a signed-in reader is a session put in storage. The build has
// four parts; build_comments answers the page of comments (a reply and a
// comment on part 3 among them), the part counts, and a POST with the row it
// was sent. Nothing reaches the network.

import { expect, test, type Page, type Request, type Route } from "@playwright/test";
import { ME, withSession } from "../audit/support/harness";

type Row = Record<string, unknown>;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const BUILD_ID = id(1);
const MAKER = id(900);
const SLUG = "invoice-reader";
const PART_3 = id(503);
// Two sessions, one in each of two parts, so a session and a part each have a head to land on.
const S1 = "typed-0b1c2d3e-0000-4000-8000-000000000001";
const S2 = "typed-0b1c2d3e-0000-4000-8000-000000000002";

const BUILD: Row = {
  id: BUILD_ID,
  creator_id: MAKER,
  slug: SLUG,
  title: "Invoice reader that files the totals",
  outcome: "Reads a folder of invoices and files each total in the right month.",
  shape: "workflow",
  status: "published",
  made_for: ["founder"],
  made_with: ["Claude"],
  live_url: null,
  repo_url: null,
  hero_node_id: null,
  cover_media_id: null,
  cost_setup: null,
  cost_monthly: null,
  currency: "GBP",
  time_to_first_result: null,
  completeness: 90,
  reproduction_count: 3,
  last_confirmed_at: null,
  last_confirmed_model: null,
  parent_build_id: null,
  root_build_id: null,
  forked_from_event_id: null,
  source_content_item_id: null,
  monetisation_type: "free",
  price_gbp: null,
  donation_enabled: false,
  created_at: "2026-08-01T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
  published_at: "2026-08-02T00:00:00.000Z",
  rebuild_note: null,
  rebuild_count: 0,
  source_title_at_fork: null,
  source_handle_at_fork: null,
  solves_node_id: null,
  making: {
    sessions: [],
    part_labels: "letters",
    session_order: [S1, S2],
    sessions_meta: { [S1]: { tool: null, date: "2026-08-01", workstream: "ws-a" }, [S2]: { tool: null, date: "2026-08-02", workstream: "ws-b" } },
    workstreams: [
      { key: "ws-a", name: "Intake" },
      { key: "ws-b", name: "Filing" },
    ],
  },
};

const TITLES = ["Open the folder", "Read each page", "Parse the invoice", "File the total"];
const NODES: Row[] = TITLES.map((title, index) => ({
  id: id(501 + index),
  build_id: BUILD_ID,
  parent_id: null,
  position: index,
  type: "prompt",
  title,
  note: null,
  payload: { text: "Read the page and say what the total is.", session: index < 2 ? S1 : S2 },
  source_ref: null,
  event_id: null,
  is_gap: false,
  created_at: "2026-08-01T00:00:00.000Z",
}));

const NODE_TYPES: Row[] = [
  {
    key: "prompt",
    label: "Prompt",
    category: "instruction",
    colour: "#E8571A",
    icon: "MessageSquare",
    renderer: "instruction",
    copyable: false,
    is_active: true,
    sort: 1,
    schema: { fields: [{ key: "text", label: "Text", type: "text" }] },
  },
];

const author = (who: string, name: string) => ({ id: who, username: name.toLowerCase(), display_name: name, avatar_url: null });

const COMMENTS: Row[] = [
  {
    id: id(701),
    build_id: BUILD_ID,
    node_id: null,
    parent_id: null,
    author_id: id(801),
    body: "Ran it on a year of invoices.\nTwo of them came out in the wrong month.",
    is_hidden: false,
    created_at: "2026-09-20T09:00:00.000Z",
    edited_at: null,
    author: author(id(801), "Rae"),
  },
  {
    id: id(702),
    build_id: BUILD_ID,
    node_id: PART_3,
    parent_id: null,
    author_id: id(802),
    body: "This step reads the total twice on a two-page invoice.",
    is_hidden: false,
    created_at: "2026-09-21T09:00:00.000Z",
    edited_at: null,
    author: author(id(802), "Sam"),
  },
  {
    id: id(703),
    build_id: BUILD_ID,
    node_id: null,
    parent_id: id(701),
    author_id: ME.id,
    body: "Same here: the ones dated on the 31st.",
    is_hidden: false,
    created_at: "2026-09-22T09:00:00.000Z",
    edited_at: null,
    author: author(ME.id, "Audit"),
  },
];

const wantsObject = (route: Route) => (route.request().headers()["accept"] ?? "").includes("pgrst.object");

function json(route: Route, rows: unknown[], status = 200) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: { "content-range": `0-${Math.max(rows.length - 1, 0)}/${rows.length}` },
    body: wantsObject(route) ? JSON.stringify(rows[0] ?? null) : JSON.stringify(rows),
  });
}

interface Backend {
  /** Every POST to build_comments, as sent. */
  posts: Request[];
  /** Every GET on build_comments, the list and the part counts. */
  reads: Request[];
}

async function fakeBackend(page: Page, { signedIn }: { signedIn: boolean }): Promise<Backend> {
  const backend: Backend = { posts: [], reads: [] };
  if (signedIn) await withSession(page);

  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) =>
    route.request().url().includes("css2")
      ? route.fulfill({ status: 200, contentType: "text/css", body: "" })
      : route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
  await page.routeWebSocket(/\/realtime\/v1\//, () => {
    /* no broker */
  });
  await page.route(/\/auth\/v1\//, (route) =>
    signedIn && route.request().url().includes("/user")
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: ME.id, aud: "authenticated" }) })
      : route.fulfill({ status: 401, contentType: "application/json", body: '{"msg":"no session"}' }),
  );
  await page.route(/\/(storage|functions)\/v1\//, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );

  // Widest first: Playwright matches the LAST registered route first.
  await page.route(/\/rest\/v1\//, (route) => json(route, []));
  await page.route(/\/rest\/v1\/node_types/, (route) => json(route, NODE_TYPES));
  await page.route(/\/rest\/v1\/build_nodes/, (route) => json(route, NODES));
  await page.route(/\/rest\/v1\/builds\?/, (route) => {
    const url = decodeURIComponent(route.request().url());
    if (url.includes("like_count")) return json(route, [{ id: BUILD_ID, like_count: 4, comment_count: 3 }]);
    if (url.includes("parent_build_id=eq.") || url.includes("limit=3")) return json(route, []);
    return json(route, [BUILD]);
  });
  await page.route(/\/rest\/v1\/build_comments/, (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      backend.posts.push(request);
      const sent = request.postDataJSON() as Row;
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: id(799),
          is_hidden: false,
          created_at: new Date().toISOString(),
          edited_at: null,
          ...sent,
          author: author(ME.id, "Audit"),
        }),
      });
    }
    backend.reads.push(request);
    const url = decodeURIComponent(request.url());
    if (url.includes("select=node_id")) {
      return json(
        route,
        COMMENTS.filter((row) => row.node_id).map((row) => ({ node_id: row.node_id })),
      );
    }
    return json(route, COMMENTS);
  });

  return backend;
}

async function openBuild(page: Page, hash = "") {
  await page.goto(`/b2/${SLUG}${hash}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}


const comments = (page: Page) => page.getByTestId("comments");
const GONE = "That step is no longer in this build";

test.use({ viewport: { width: 1280, height: 900 } });

test("#node-<id> scrolls to the step and selects it", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#node-${id(504)}`);
  const card = page.locator(`#step-${id(504)}`);
  await expect(card).toBeInViewport();
  await expect(page.getByTestId("address-gone")).toHaveCount(0);
});

test("#comment-<id> scrolls to the comment in the comments and marks it", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#comment-${id(702)}`);
  const row = comments(page).locator(`[data-comment-id="${id(702)}"]`);
  await expect(row).toBeInViewport();
  await expect(row).toHaveAttribute("data-lit", "true");
  await expect(row).not.toHaveAttribute("data-lit", "true", { timeout: 4000 });
});

test("#comments still brings the section into view", async ({ page }) => {
  await fakeBackend(page, { signedIn: true });
  await openBuild(page, "#comments");
  await expect(comments(page)).toBeInViewport();
});

test("a step that is no longer in the build opens the page at the top with one line", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#node-${id(999)}`);
  await expect(page.getByTestId("address-gone")).toHaveText(GONE);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a comment that is no longer there opens the page at the top with one line", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#comment-${id(998)}`);
  await expect(page.getByTestId("address-gone")).toHaveText("That comment is no longer in this build");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("changing the hash on the page moves to the new piece and clears the line", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#node-${id(999)}`);
  await expect(page.getByTestId("address-gone")).toBeVisible();
  await page.evaluate((to) => {
    window.location.hash = to;
  }, `#node-${id(503)}`);
  await expect(page.getByTestId("address-gone")).toHaveCount(0);
  await expect(page.locator(`#step-${id(503)}`)).toBeInViewport();
});

const head = (page: Page, key: string) => page.locator(`[data-session-key="${key}"] [data-testid="session-head"]`);
const goTo = (page: Page, hash: string) => page.evaluate((to) => void (window.location.hash = to), hash);

test("#session-<key> opens the session, scrolls to its head and focuses it", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#session-${S2}`);
  await expect(head(page, S2)).toBeFocused();
  await expect(head(page, S2)).toBeInViewport();
});

test("#session-<key> opens a session that was folded, and the part that holds it", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, `#session-${S1}`);
  await page.getByRole("button", { name: "Collapse Part B" }).click();
  await expect(head(page, S2)).toHaveCount(0);
  await goTo(page, `#session-${S2}`);
  await expect(head(page, S2)).toBeFocused();
});

test("#part-<key> opens a folded part, scrolls to its head and focuses it", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page);
  await page.getByRole("button", { name: "Collapse Part B" }).click();
  await expect(head(page, S2)).toHaveCount(0);
  await goTo(page, "#part-ws-b");
  await expect(head(page, S2)).toBeVisible();
  await expect(page.locator('[data-workstream-group="ws-b"] [data-testid="workstream-head"]')).toBeFocused();
});

test("a session or a part that is no longer in the build says so, at the top", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page, "#session-typed-gone");
  await expect(page.getByTestId("address-gone")).toHaveText("That session is no longer in this build");
  await goTo(page, "#part-ws-gone");
  await expect(page.getByTestId("address-gone")).toHaveText("That part is no longer in this build");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("in the Map, an address selects the same piece on the map", async ({ page }) => {
  await fakeBackend(page, { signedIn: false });
  await openBuild(page);
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page.locator("[data-moment-map]")).toBeVisible();
  await goTo(page, `#node-${id(503)}`);
  await expect(page.locator(`[data-moment-map] [data-tile-wrap="${id(503)}"] [data-selected="true"]`).first()).toBeVisible();
});
