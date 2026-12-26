// G19: a small in-memory stand-in for the project's REST API, so the editor can make a build, its sessions and its tiles in a
// keyboard-only run. Every request to the Supabase host is answered here (auth, functions and storage by e2e/pagestate's
// "empty" answers); nothing reaches the live project. It keeps rows per table and understands what the client sends:
// eq / neq / in / is filters, insert and upsert, update, delete, a single object on request, and embedded children
// (`select=*,child(*)`), matched on `<parent>_id`. It is not PostgREST: just enough of it for the editor's writes and reads.

import { randomUUID } from "node:crypto";
import type { Page, Route } from "@playwright/test";

import { installCondition } from "../pagestate/network";

type Row = Record<string, unknown>;

export interface FakeDb {
  tables: Map<string, Row[]>;
  writes: { method: string; table: string; body: unknown }[];
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range" };
const RESERVED = new Set(["select", "order", "limit", "offset", "on_conflict", "columns", "or", "and"]);
const SCALAR_RPCS: Record<string, unknown> = { is_admin: false, is_blocked_between: false, get_quest_state: null, collection_saved_by_count: 0 };

const singular = (table: string) => table.replace(/ies$/, "y").replace(/s$/, "");

function unquote(value: string): string {
  return value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
}

function matches(row: Row, params: URLSearchParams): boolean {
  for (const [key, raw] of params) {
    if (RESERVED.has(key)) continue;
    const at = raw.indexOf(".");
    const op = raw.slice(0, at);
    const value = raw.slice(at + 1);
    const cell = row[key];
    const text = cell === null || cell === undefined ? null : String(cell);
    if (op === "eq" && text !== unquote(value)) return false;
    if (op === "neq" && text === unquote(value)) return false;
    if (op === "is" && value === "null" && text !== null) return false;
    if (op === "is" && value === "true" && cell !== true) return false;
    if (op === "is" && value === "false" && cell !== false) return false;
    if (op === "in") {
      const list = value.replace(/^\(|\)$/g, "").split(",").map(unquote);
      if (!list.includes(text ?? "")) return false;
    }
    if (op === "not" && value.startsWith("is.null") && text === null) return false;
    // SW-11a: `cs` (array contains), the Builds model filter's `models_used=cs.{...}`. Not PostgREST's full grammar: a flat list of names.
    // `ov` (overlaps), the same filter's `.overlaps("models_used", spellings)`: any one of them.
    if (op === "cs" || op === "ov") {
      const wanted = value.replace(/^\{|\}$/g, "").split(",").map(unquote).filter(Boolean);
      const has = (name: string) => Array.isArray(cell) && (cell as unknown[]).includes(name);
      if (op === "cs" ? !wanted.every(has) : !wanted.some(has)) return false;
    }
  }
  return true;
}

/** The same for a table with a shape (RP-03), which also knows a filter on an embed (`build_nodes.is_gap=eq.false`): it keeps a row whose embed matches when the select says `!inner` (under its own name or an alias, `build:builds!inner`), and otherwise says nothing about the row. */
function matchesShaped(row: Row, params: URLSearchParams): boolean {
  const own = new URLSearchParams([...params].filter(([key]) => !key.includes(".")));
  if (!matches(row, own)) return false;
  // `ilike` with no wildcard, as a handle is looked up.
  if (![...own].every(([key, value]) => !value.startsWith("ilike.") || String(row[key] ?? "").toLowerCase() === value.slice(6).replace(/\\(.)/g, "$1").toLowerCase())) return false;
  const select = params.get("select") ?? "";
  return [...params].every(([key, value]) => {
    const at = key.indexOf(".");
    if (at < 0 || !new RegExp(`(^|[,:( ])${key.slice(0, at)}(:[a-z_]+)?![a-z_!]*inner`).test(select)) return true;
    const inside = row[key.slice(0, at)];
    return (Array.isArray(inside) ? inside : [inside]).some((one) => one && matches(one as Row, new URLSearchParams([[key.slice(at + 1), value]])));
  });
}

/** `*,build_nodes(*),author:profiles(*)` -> the embedded names, with their aliases. */
function embeds(select: string | null): { as: string; table: string }[] {
  if (!select) return [];
  const found: { as: string; table: string }[] = [];
  const re = /(?:([a-z_]+):)?([a-z_]+)(?:!\w+)*\(/g;
  for (let m = re.exec(select); m; m = re.exec(select)) found.push({ as: m[1] ?? m[2], table: m[2] });
  return found;
}

function withEmbeds(db: FakeDb, table: string, rows: Row[], select: string | null): Row[] {
  const list = embeds(select);
  if (!list.length) return rows;
  return rows.map((row) => {
    const out: Row = { ...row };
    for (const { as, table: child } of list) {
      if (out[as] !== undefined) continue;
      const key = `${singular(table)}_id`;
      out[as] = (db.tables.get(child) ?? []).filter((candidate) => candidate[key] === row.id);
    }
    return out;
  });
}

const json = (route: Route, status: number, body: unknown, headers: Record<string, string> = {}) =>
  route.fulfill({ status, contentType: "application/json", headers: { ...CORS, ...headers }, body: body === undefined ? "" : JSON.stringify(body) }).catch(() => undefined);

/** `functions`: what an edge function answers, by name, at once or later. `rpcs`: what a database function answers, by name, for the specs that need one (get_build_feed): the answer itself, or a function of what it was sent (RP-02). Any other function answers as before. A function that throws an error with a `code` is a refusal, answered as the database raises one (RP-03). `shapes`: what a table's rows also hold when they are read, by table: an embed this file's rule can't find, such as a post's author (RP-03). `reads`: which rows of a table a read gives, by table, as row security decides it (RP-09). */
export async function installFakeDb(page: Page, seed: Record<string, Row[]> = {}, options: { rpcs?: Record<string, unknown>; functions?: Record<string, (body: Row) => unknown>; shapes?: Record<string, (row: Row, db: FakeDb) => Row>; reads?: Record<string, (row: Row) => boolean> } = {}): Promise<FakeDb> {
  const db: FakeDb = { tables: new Map(Object.entries(seed).map(([table, rows]) => [table, rows.map((row) => ({ ...row }))])), writes: [] };
  // Auth, functions, storage and the realtime socket as prompt 10's "empty" answers; the REST API below, on top.
  await installCondition(page, "empty");
  // SW-11a: an edge function answers what its handler returns for the body sent (parse-transcript, for the flows that add a session
  // from an export). Any function without a handler answers as before, empty. The fake runs no function code of its own.
  for (const [name, handler] of Object.entries(options.functions ?? {})) {
    await page.route(new RegExp(`/functions/v1/${name}(\\?|$)`), async (route) => {
      const request = route.request();
      if (request.method() === "OPTIONS") return route.fulfill({ status: 200, headers: CORS }).catch(() => undefined);
      let body: Row = {};
      try { body = JSON.parse(request.postData() || "{}") as Row; } catch { body = {}; }
      return json(route, 200, await handler(body));
    });
  }
  // Storage: an upload is taken (answered as the storage API does) and kept by its path; nothing is stored anywhere.
  await page.route(/\/storage\/v1\/object\//, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS }).catch(() => undefined);
    const key = new URL(request.url()).pathname.replace(/^.*\/storage\/v1\/object\/(sign\/|public\/|authenticated\/)?/, "");
    if (request.method() === "POST" || request.method() === "PUT") {
      db.writes.push({ method: request.method(), table: "storage", body: key });
      return json(route, 200, { Key: key, Id: randomUUID(), path: key });
    }
    if (/\/object\/sign\//.test(request.url())) return json(route, 200, { signedURL: `/storage/v1/object/public/${key}`, signedUrl: `/storage/v1/object/public/${key}` });
    return route.fulfill({ status: 200, contentType: "image/png", headers: CORS, body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") }).catch(() => undefined);
  });
  await page.route(/\/rest\/v1\//, async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: CORS }).catch(() => undefined);
    const url = new URL(request.url());
    const path = url.pathname.slice("/rest/v1/".length);
    const params = url.searchParams;
    const single = (request.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const prefer = request.headers()["prefer"] ?? "";
    const represent = prefer.includes("return=representation");

    if (path.startsWith("rpc/")) {
      const name = path.slice(4);
      if (options.rpcs && name in options.rpcs) {
        const answer = options.rpcs[name];
        try {
          return await json(route, 200, typeof answer === "function" ? (answer as (args: Row) => unknown)((request.postDataJSON() ?? {}) as Row) : answer);
        } catch (error) {
          const code = (error as { code?: string }).code;
          if (!code) throw error;
          return json(route, code === "42501" ? 403 : 400, { code, message: (error as Error).message, details: null, hint: null });
        }
      }
      return json(route, 200, name in SCALAR_RPCS ? SCALAR_RPCS[name] : []);
    }
    const table = path;
    const rows = db.tables.get(table) ?? [];
    db.tables.set(table, rows);
    const now = new Date().toISOString();
    const answer = (picked: Row[], status = 200) => {
      const shaped = withEmbeds(db, table, picked, params.get("select"));
      if (single) return shaped.length === 1 ? json(route, status, shaped[0]) : json(route, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
      return json(route, status, shaped, { "content-range": `0-${Math.max(0, shaped.length - 1)}/${shaped.length}` });
    };

    if (method === "GET" || method === "HEAD") {
      const shape = options.shapes?.[table];
      const read = options.reads?.[table];
      const open = read ? rows.filter(read) : rows;
      const picked = shape ? open.map((row) => shape(row, db)).filter((row) => matchesShaped(row, params)) : open.filter((row) => matches(row, params));
      const limit = Number(params.get("limit") ?? "0");
      return answer(limit > 0 ? picked.slice(0, limit) : picked);
    }
    const body = request.postData() ? (JSON.parse(request.postData() as string) as Row | Row[]) : {};
    db.writes.push({ method, table, body });
    if (method === "POST") {
      const conflict = params.get("on_conflict")?.split(",") ?? (prefer.includes("merge-duplicates") ? ["id"] : null);
      const made: Row[] = [];
      for (const given of Array.isArray(body) ? body : [body]) {
        const existing = conflict ? rows.find((row) => conflict.every((key) => given[key] !== undefined && row[key] === given[key])) : undefined;
        if (existing) {
          Object.assign(existing, given, { updated_at: now });
          made.push(existing);
        } else {
          const row: Row = { id: randomUUID(), created_at: now, updated_at: now, ...given };
          rows.push(row);
          made.push(row);
        }
      }
      const shape = options.shapes?.[table];
      return represent || single ? answer(shape ? made.map((row) => shape(row, db)) : made, 201) : json(route, 201, undefined);
    }
    if (method === "PATCH") {
      const picked = rows.filter((row) => matches(row, params));
      for (const row of picked) Object.assign(row, body as Row, { updated_at: now });
      return represent || single ? answer(picked) : json(route, 204, undefined);
    }
    if (method === "DELETE") {
      const picked = rows.filter((row) => matches(row, params));
      db.tables.set(table, rows.filter((row) => !picked.includes(row)));
      return represent || single ? answer(picked) : json(route, 204, undefined);
    }
    return json(route, 200, []);
  });
  return db;
}
