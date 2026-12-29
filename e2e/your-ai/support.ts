// RE-13: the build page with a build to make on it. Every request is answered in memory (e2e/a11y/fakeDb.ts); nothing reaches the live
// project. `account()` answers RE-12's six functions as 20270120120000_re12_makings.sql does for the browser, so signing in can be walked
// before that is applied. Hypothetical data only.
import type { Browser, Page } from "@playwright/test";

import { installFakeDb, type FakeDb } from "../a11y/fakeDb";
import { MAP_VISUALISER_BUILDS, seedFor } from "../fixtures/map-visualiser";
import { servePictures } from "../fixtures/map-visualiser/storage";
import { signIn } from "../pagestate/network";

type Row = Record<string, unknown>;

const { iht } = MAP_VISUALISER_BUILDS;
export const BUILD = iht.build;
export const VARIABLE = "client ref";

/** The desk calculator, with one variable in three of its prompts, and what the builder saw at its first Check. */
export function seed(): Record<string, unknown[]> {
  const rows = structuredClone(seedFor("iht")) as Record<string, Row[]>;
  const named = (title: string) => rows.build_nodes.find((node) => node.title === title) as Row;
  for (const title of ["Write the engine from the rules table", "Build the desk calculator as an artifact"]) {
    const payload = named(title).payload as Row;
    if (!String(payload.text).includes(`{${VARIABLE}}`)) payload.text = `${payload.text} Use {${VARIABLE}} in the header.`;
  }
  const first = rows.build_nodes.filter((node) => node.type === "prompt" && !node.parent_id).sort((a, b) => Number(a.position) - Number(b.position))[0].payload as Row;
  first.text = `${first.text} File it under {${VARIABLE}}.`;
  first.variables = [{ name: VARIABLE, description: "The reference the firm files it under" }];
  return rows;
}

/** One build of `n` steps in ten sessions: every tenth is a Check. */
export function long(n: number): Record<string, unknown[]> {
  const rows = structuredClone(seedFor("iht")) as Record<string, Row[]>;
  const id = (at: number) => `40000000-0000-4000-8000-${String(at).padStart(12, "0")}`;
  const prompt = rows.build_nodes.find((node) => node.type === "prompt") as Row;
  const sessions = Object.fromEntries(Array.from({ length: 10 }, (_, at) => [`typed-40000000-0000-4000-9000-${String(at).padStart(12, "0")}`, { title: `Session ${at + 1} of the hundred`, tool: "claude-code", date: "2026-12-01" }]));
  const keys = Object.keys(sessions);
  rows.builds[0] = { ...rows.builds[0], making: { sessions_meta: sessions, session_order: keys } };
  rows.build_sessions = [];
  rows.build_media = [];
  rows.build_nodes = Array.from({ length: n }, (_, at) => ({
    ...prompt, id: id(at + 1), parent_id: null, position: at + 1, note: null, source_ref: null,
    title: at % 10 === 9 ? `Check the ${at + 1}th` : `Write part ${at + 1}`,
    type: at % 10 === 9 ? "eval_run" : "prompt",
    payload: at % 10 === 9
      ? { session: keys[Math.floor(at / 10) % 10], tested: `Part ${at + 1} runs`, passing: "It opens with no error", evidence: "It opened in two seconds" }
      : { session: keys[Math.floor(at / 10) % 10], text: `Write part ${at + 1} of the hundred. ${"Keep every figure a named constant with its source. ".repeat(6)}` },
  }));
  return rows;
}

const STEP_TYPES = ["prompt", "agent_config", "team", "manual_step", "code", "decision", "eval_run"];
const of = (value: unknown): Row => (value ?? {}) as Row;
/** The top-level steps of these builds, in order. The whole rule is held elsewhere (supabase/tests/re12-steps.json): here, no step is an odd one. */
const stepsOf = (rows: readonly Row[]): Row[] =>
  rows.filter((row) => !row.parent_id && (STEP_TYPES.includes(String(row.type)) || of(row.payload).step === true) && !of(row.payload).setup && !of(row.payload).made_by).sort((x, y) => Number(x.position) - Number(y.position));

/** RE-12's functions for one person in the browser, over a seed. `rows` is what they are making. */
export function account(over: Record<string, unknown[]>) {
  const build = over.builds[0] as Row;
  const rows: Row[] = [];
  const said = (row: Row) => {
    const { steps, ...rest } = row as Row & { steps: Row[] };
    return { ...rest, done: steps.filter((step) => step.done).length, changed: 0 };
  };
  const one = (id: unknown) => rows.find((row) => row.id === id) as (Row & { steps: Row[] }) | undefined;
  const next = (row: Row & { steps: Row[] }, after: number) => (row.steps.find((step) => Number(step.at) > after && !step.done) ?? row.steps.find((step) => !step.done))?.at ?? null;
  const rpcs: Record<string, unknown> = {
    list_makings: () => ({ items: rows.map(said), hidden: 0 }),
    start_making: ({ _what, _key }: Row) => {
      const known = rows.find((row) => row.what === _what && row.what_key === (_key ?? null) && row.state === "making");
      if (known) return { ...said(known), reused: true };
      const all = stepsOf(over.build_nodes as Row[]);
      const chosen = all.filter((node) => _what === "build" || (_what === "step" ? node.id === _key : of(node.payload).session === _key));
      if (chosen.length === 0) throw Object.assign(new Error("nothing to make there"), { code: "BGNOF" });
      const now = new Date().toISOString();
      const row = {
        id: `70000000-0000-4000-8000-${String(rows.length + 1).padStart(12, "0")}`, build_id: build.id, title: build.title, builder: "amara", what: _what, what_key: _key ?? null, what_name: _what === "step" ? chosen[0].title : null,
        place: "page", tool: null, wants: null, variables: {}, state: "making", on_step: 1, step_count: chosen.length, created_at: now, worked_at: now, served: true, slug: build.slug, build_changed: false,
        frame: {},
        steps: chosen.map((node, at) => ({ at: at + 1, number: all.indexOf(node) + 1, step_id: node.id, type: node.type, title: node.title, session: of(node.payload).session ?? null, reached: false, can_read: true, done: false, changes: [], outcome: null, got: null, said_by: null, went_on: false, step: { id: node.id, type: node.type, title: node.title, payload: node.payload, pieces: [] } })),
      };
      rows.unshift(row);
      return { ...said(row), reused: false };
    },
    making_state: ({ _id }: Row) => {
      const row = one(_id);
      if (!row) throw Object.assign(new Error("no such"), { code: "BGNOF" });
      return { ...said(row), frame: row.frame, next: next(row, Number(row.on_step) - 1), steps: row.steps.map(({ step: _step, ...rest }) => rest) };
    },
    making_step_copies: ({ _id, _at }: Row) => (one(_id)?.steps ?? []).filter((step) => (_at as number[]).includes(Number(step.at))),
    record_making_step: ({ _id, _at, _said }: Row) => {
      const row = one(_id) as Row & { steps: Row[] };
      const step = row.steps[Number(_at) - 1];
      const { done, outcome, got, go_on } = _said as Row;
      if (outcome) Object.assign(step, { outcome, got: got ?? null, said_by: "you", went_on: false });
      if (go_on) step.went_on = true;
      step.done = step.type === "eval_run" ? Boolean(step.outcome) && (step.outcome !== "not_as_expected" || step.went_on) : (done ?? step.done);
      const to = step.done ? next(row, Number(_at)) : _at;
      Object.assign(row, { on_step: to ?? _at, state: to === null ? "finished" : "making" });
      return { at: _at, done: step.done, changes: [], outcome: step.outcome, said_by: step.said_by, went_on: step.went_on, stands: false, next: to, state: row.state, step_count: row.step_count, left: row.steps.filter((one_) => !one_.done).length };
    },
    set_making: ({ _id, _to }: Row) => {
      const row = one(_id) as Row;
      const { variables, state, on_step } = _to as Row;
      if (variables) row.variables = Object.fromEntries(Object.entries({ ...(row.variables as Row), ...(variables as Row) }).filter(([, value]) => value));
      if (state) row.state = state;
      if (on_step) row.on_step = on_step;
      return said(row);
    },
    list_connected_apps: () => [],
  };
  return { rows, rpcs };
}

/** The functions aren't there: PostgREST's answer before the migration is applied. */
export const missing = (name: string) => () => {
  throw Object.assign(new Error(`Could not find the function public.${name}`), { code: "PGRST202" });
};

/** RE-11's search, with one step to offer. */
export const NEAR = { published_search: { items: [{ kind: "piece", build_id: "b", piece_id: "50000000-0000-4000-8000-000000000001", piece_type: "prompt", title: "Check the taper by hand", build_title: "Estate checker", slug: "estate-checker", creator_handle: "tomokafor" }], total_count: 1 } };

export interface Shown {
  page: Page;
  /** The tables as they stand, for a function whose answer changes a row. */
  db: FakeDb;
  errors: string[];
  asked: { name: string; args: Row }[];
  close: () => Promise<void>;
}

export async function open(browser: Browser, { rows = seed(), rpcs = {}, signedIn = false, phone = false, theme = "dusk", path = `/b2/${BUILD.slug}`, scale = 1, wait = "make-this", as, shapes }: { rows?: Record<string, unknown[]>; rpcs?: Record<string, unknown>; signedIn?: boolean; phone?: boolean; theme?: string; path?: string; scale?: number; /** What the page is there by. */ wait?: string; /** Who is signed in, when it isn't the usual member (e2e/connector/there-and-back.spec.ts). */ as?: string; shapes?: NonNullable<Parameters<typeof installFakeDb>[2]>["shapes"] } = {}): Promise<Shown> {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, deviceScaleFactor: scale, colorScheme: "dark", reducedMotion: "reduce", isMobile: phone, hasTouch: phone, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  await page.addInitScript((name) => window.localStorage.setItem("bg-theme", name), theme);
  const errors: string[] = [];
  const asked: Shown["asked"] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  page.on("request", (request) => {
    const at = request.url().indexOf("/rest/v1/rpc/");
    if (at >= 0 && request.method() === "POST") asked.push({ name: request.url().slice(at + 13), args: (request.postDataJSON() ?? {}) as Row });
  });
  const db = await installFakeDb(page, rows as Record<string, Row[]>, { rpcs: { ...(signedIn ? {} : { list_makings: missing("list_makings") }), ...NEAR, ...rpcs }, shapes });
  await servePictures(page);
  if (signedIn) await signIn(page, as);
  await page.goto(path, { waitUntil: "load" });
  await page.getByTestId(wait).first().waitFor({ timeout: 45_000 });
  return { page, db, errors, asked, close: () => ctx.close() };
}

export const clipboard = (page: Page): Promise<string> => page.evaluate(() => navigator.clipboard.readText());
