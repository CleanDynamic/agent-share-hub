// =============================================================================
// openbuilds-build: a stored draft as a document again (RE-06)
// =============================================================================
// draftOf backwards. Two things read it: openbuilds_get_draft, so one tool can
// improve what another wrote, and openbuilds_update_draft, so a draft written in
// parts is checked as the whole it will be.
//
// The database answers with public.composed_draft_state: the build, its nodes
// with what the builder has changed since, and the draft's private record.
//
// WHAT IT CANNOT SAY IT LISTS. The composer holds more than the format does: a
// piece of a kind the format lacks, a value of a shape it has no word for. Each
// is named by its key and left out. A value whose origin isn't recorded, or that
// the builder has changed, comes back as from_conversation, because the builder
// is who says it now.
//
// PURE. No I/O.
// =============================================================================

import { FORMAT_SCHEMA } from "./files.ts";
import { FORMAT_NAME, FORMAT_VERSION } from "./limits.ts";
import { type DraftNotes, type DraftValues, FIELD_PAYLOAD, PIECE_TYPE, SETUP_KIND, STEP_TEXT, type ValueOrigin } from "./draft.ts";
import type { Json } from "./validate.ts";

type Obj = Record<string, Json>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value : []);
const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const scalar = (value: unknown): value is string | number | boolean => ["string", "number", "boolean"].includes(typeof value);

export interface StateNode {
  id: string;
  parent_id: string | null;
  position: number | null;
  type: string;
  title: string | null;
  payload: Obj | null;
  /** The key it was composed with; null for one the builder made. */
  key: string | null;
  values: Record<string, ValueOrigin>;
  /** The builder changed it since a tool wrote it. */
  changed: boolean;
}

/** What composed_draft_state answers with. */
export interface DraftState {
  build: { title: string | null; outcome: string | null; made_for: string[] | null; live_url: string | null; making: Obj };
  /** Null for a draft no tool composed. */
  record: {
    revision: number;
    composed_by: string | null;
    /** What the check counted when it was written: how each value was known, which the nodes don't all say. */
    counts?: Json;
    values: DraftValues;
    gaps: { text?: string; node_id?: string | null; breakdown?: boolean }[];
    classification: { built?: string[]; method?: string[]; autonomy?: string | null; stack?: string[] };
    skipped: Obj[];
    writing: boolean;
    taken_over: boolean;
  } | null;
  breakdown_id: string | null;
  nodes: StateNode[];
  events: { kind: string; text: string | null; node_id: string | null }[];
}

/** Something the composer holds and the format has no word for. */
export interface Unsaid {
  key: string | null;
  what: string;
}

export interface DraftDocument {
  document: Obj;
  /** Steps and pieces the builder changed or made themselves, by key. */
  changed_by_builder: string[];
  unsaid: Unsaid[];
  /** The key the database knows each session by, by the document's key. */
  sessions: Map<string, string>;
}

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const STEP_KIND: Record<string, string> = { prompt: "prompt", manual_step: "manual", eval_run: "check" };
const PIECE_KIND = Object.fromEntries(Object.entries(PIECE_TYPE).map(([kind, type]) => [type, kind]));
const SETUP_ITEM = Object.fromEntries(Object.entries(SETUP_KIND).flatMap(([item, into]) => (into ? [[into.kind, item]] : [])));

const DEFS = (FORMAT_SCHEMA as { $defs: Record<string, { properties?: Obj }> }).$defs;
/** The fields a kind has. */
const fieldsOf = (kind: string): ReadonlySet<string> => new Set(Object.keys(DEFS[`fields_${kind === "code_prompt" ? "prompt" : kind}`]?.properties ?? {}));

/** Where a node sits, and what the composer marks it with: never content. */
const NOT_CONTENT = new Set(["session", "made_by", "uses", "setup", "tried_with", "tried_with_proposed", "order", "step", "unplaced", "loaded", "completeness", "workflow"]);
const COMMAND_KEYS = ["shell", "where", "requested_by", "harness", "end", "duration_ms"] as const;
const COMMAND = new Set<string>([...COMMAND_KEYS, "command", "output"]);

/** A stored draft as a document in the format, and what the format can't say of it. Never throws. */
export function documentOf(state: DraftState): DraftDocument {
  const record = state.record;
  const recorded = record?.values ?? {};
  const notes = (key: string): DraftNotes => recorded.by_key?.[key] ?? {};
  const unsaid: Unsaid[] = [];
  const cannot = (key: string | null, what: string) => unsaid.push({ key, what });
  const making = isObj(state.build.making) ? state.build.making : {};
  const metas = isObj(making.sessions_meta) ? making.sessions_meta : {};

  // ---- names --------------------------------------------------------------
  const taken = new Set<string>();
  const claim = (wanted: string | null, instead: string): string => {
    let key = wanted !== null && KEY.test(wanted) && !taken.has(wanted) ? wanted : instead;
    for (let n = 2; taken.has(key); n++) key = `${instead}-${n}`;
    taken.add(key);
    return key;
  };
  const placed = state.nodes.filter((n) => n.position !== null);
  for (const n of state.nodes) if (n.position === null) cannot(n.key, "something set aside in the composer, not placed in the build");
  const byId = new Map(placed.map((n) => [n.id, n]));
  const stored = [
    ...list(making.session_order).filter((k): k is string => typeof k === "string"),
    ...Object.keys(metas),
    ...placed.map((n) => str(n.payload?.session)).filter((k): k is string => k !== null),
  ].filter((key, at, all) => all.indexOf(key) === at);
  const keyOfNode = new Map<string, string>();
  for (const n of placed) keyOfNode.set(n.id, claim(n.type === "result" ? "result" : n.key, `n-${n.id}`));
  const sessionKey = new Map(stored.map((key, at) => [key, claim(isObj(metas[key]) ? str((metas[key] as Obj).composed_key) : null, `session-${at + 1}`)]));

  // ---- values -------------------------------------------------------------
  const valueOf = (value: string | number | boolean, origin: ValueOrigin | undefined, key: string | null): Obj => {
    const source = origin?.source;
    if ((source === "quoted" || source === "read_from_file") && isObj(origin?.ref)) return { value, source, source_ref: origin.ref };
    if (source === "ai_written" || source === "rebuilt" || source === "from_conversation" || source === "written_from_output") return { value, source };
    if (key !== null && !unsaid.some((one) => one.key === key && one.what === NO_ORIGIN)) cannot(key, NO_ORIGIN);
    return { value, source: "from_conversation" };
  };
  const NO_ORIGIN = "where some of its words came from";
  interface Holder {
    key: string;
    payload: Obj;
    origin: (at: string) => ValueOrigin | undefined;
  }
  const holder = (n: StateNode): Holder => {
    const key = keyOfNode.get(n.id) as string;
    // What the builder changed, or made, they say themselves.
    const theirs = n.changed || n.key === null;
    return { key, payload: n.payload ?? {}, origin: (at) => (theirs ? { source: "from_conversation" } : n.values[at] && { source: n.values[at].source, ref: n.values[at].ref ?? notes(key).refs?.[at] }) };
  };
  const one = (h: Holder, value: Json, at: string): Obj | null => (scalar(value) ? valueOf(value, h.origin(at), h.key) : null);

  /** A stored value as a field: one, or a list. Null when the format has no shape for it. */
  const fieldOf = (h: Holder, at: string, section: string): Json | null => {
    const value = h.payload[at];
    if (scalar(value)) return one(h, value, at);
    if (!Array.isArray(value)) return null;
    const items = value.map((item): Json => (section === "variables" && isObj(item) && scalar(item.name) ? (str(item.description) ? `${item.name}: ${item.description}` : String(item.name)) : item));
    if (!items.every(scalar)) return null;
    return items.map((item) => valueOf(item as string, h.origin(at), h.key));
  };
  const empty = (value: Json | undefined): boolean => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0) || (isObj(value) && Object.keys(value).length === 0);
  const putFields = (h: Holder, kind: string, used: ReadonlySet<string>): Obj | null => {
    const sections = Object.fromEntries(Object.entries(FIELD_PAYLOAD[kind] ?? {}).map(([section, at]) => [at, section]));
    const allowed = fieldsOf(kind);
    const fields: Obj = {};
    for (const [at, value] of Object.entries(h.payload)) {
      if (NOT_CONTENT.has(at) || used.has(at) || empty(value)) continue;
      const section = sections[at] ?? at;
      const field = allowed.has(section) ? fieldOf(h, at, section) : null;
      if (field === null) cannot(h.key, `its ${at.replace(/_/g, " ")}`);
      else fields[section] = field;
    }
    return Object.keys(fields).length > 0 ? fields : null;
  };

  // ---- the shapes with values of their own --------------------------------
  const commandOf = (h: Holder, by: "builder" | "harness"): Obj => {
    const { command, output, end } = h.payload;
    const out: Obj = { text: valueOf(str(command) ?? "", h.origin("command"), h.key), requested_by: by };
    for (const name of COMMAND_KEYS) if (name !== "end" && !empty(h.payload[name])) out[name] = h.payload[name];
    if (isObj(end)) out.end = end.kind === "exit" ? { kind: "exit", code: end.code } : { kind: end.kind };
    if (isObj(output) && typeof output.text === "string") out.output = { text: valueOf(output.text, h.origin("command"), h.key), lines: typeof output.lines === "number" ? output.lines : output.text.split("\n").length };
    return out;
  };
  const textOf = (h: Holder): Obj => {
    const { variant, heading, text, plan } = h.payload;
    const say = (value: Json) => valueOf(scalar(value) ? value : "", h.origin("text"), h.key);
    const out: Obj = { variant: variant === "plan" && isObj(plan) ? "plan" : null, body: say(text) };
    if (str(heading)) out.heading = say(heading);
    if (out.variant === "plan" && isObj(plan)) {
      const { items, ...rest } = plan;
      out.plan = { ...rest, items: list(items).filter(isObj).map((item) => ({ ...item, text: say(item.text) })) };
    }
    return out;
  };
  const workflowOf = (h: Holder, workflow: Obj): Obj => {
    const say = (value: Json) => valueOf(scalar(value) ? value : "", h.origin("title") ?? h.origin("summary"), h.key);
    return {
      ...workflow,
      nodes: list(workflow.nodes).filter(isObj).map((n) => ({ ...n, name: say(n.name) })),
      to_use: list(workflow.to_use).filter(isObj).map((n) => ({ ...n, what: say(n.what), ...(n.note !== undefined && { note: say(n.note) }) })),
    };
  };
  const privately = (key: string): Obj => {
    const { details, worked_from } = notes(key);
    return { ...(details?.length && { details }), ...(worked_from?.length && { worked_from }) };
  };

  // ---- pieces -------------------------------------------------------------
  const pieceOf = (n: StateNode, role: "sent" | "came_back"): Obj | null => {
    const h = holder(n);
    const kind = PIECE_KIND[n.type];
    if (!kind) {
      cannot(h.key, `a ${n.type.replace(/_/g, " ")}, which the format has no piece for`);
      return null;
    }
    const order = [h.payload.order, role === "sent" ? n.position : null].find((at) => Number.isInteger(at) && (at as number) >= 1) ?? null;
    const piece: Obj = { key: h.key, kind, role, order };
    const used = new Set(["title"]);
    const name = str(n.title);
    if (name) piece.name = valueOf(name, h.origin("title"), h.key);
    if (kind === "tool" && h.payload.service === n.title) used.add("service");
    if (kind === "command") piece.command = commandOf(h, h.payload.requested_by === "builder" ? "builder" : "harness");
    else if (kind === "text") piece.text = textOf(h);
    else {
      const fields = putFields(h, kind, used);
      if (fields) piece.fields = fields;
      if (isObj(h.payload.workflow) && kind === "file") piece.workflow = workflowOf(h, h.payload.workflow);
    }
    const complete = h.payload.completeness;
    if (isObj(complete)) piece.completeness = Object.fromEntries(Object.entries(complete).filter(([at]) => ["cut_by_source", "secrets_removed", "unknown"].includes(at)));
    const { worked_from: _step, ...own } = privately(h.key);
    return { ...piece, ...own };
  };

  // ---- sessions and steps -------------------------------------------------
  const isStep = (n: StateNode) => n.parent_id === null && n.type in STEP_KIND && !isObj(n.payload?.setup);
  const stepIds = new Set(placed.filter(isStep).map((n) => n.id));
  /** The step a node is part of: the one it sits in, or that made it. */
  const stepOf = (n: StateNode): string | null => {
    let at = n.parent_id ?? str(n.payload?.made_by);
    for (let hops = 0; at !== null && !stepIds.has(at) && hops < 5; hops++) at = byId.get(at)?.parent_id ?? null;
    return at !== null && stepIds.has(at) ? at : null;
  };
  const sessions = new Map<string, { steps: Obj[]; pieces: Obj[]; setup: Obj[] }>(stored.map((key) => [key, { steps: [], pieces: [], setup: [] }]));
  const sessionOf = (n: StateNode): { steps: Obj[]; pieces: Obj[]; setup: Obj[] } => {
    const key = str(n.payload?.session) ?? stored[0] ?? "";
    if (!sessions.has(key)) {
      sessions.set(key, { steps: [], pieces: [], setup: [] });
      stored.push(key);
      sessionKey.set(key, claim(null, `session-${stored.length}`));
    }
    return sessions.get(key) as { steps: Obj[]; pieces: Obj[]; setup: Obj[] };
  };
  const steps = new Map<string, Obj>();
  const commands = new Set(placed.filter((n) => n.type === "command").map((n) => n.id));
  let result: Obj | null = null;
  for (const n of placed) {
    if (!isStep(n)) continue;
    const h = holder(n);
    const kind = n.type === "prompt" && notes(h.key).kind === "code_prompt" ? "code_prompt" : STEP_KIND[n.type];
    const at = STEP_TEXT[kind];
    const step: Obj = { key: h.key, kind, pieces: [] };
    const used = new Set([at]);
    if (str(h.payload[at])) step.text = valueOf(h.payload[at] as string, h.origin(at), h.key);
    if (scalar(h.payload.model) && kind !== "manual") {
      step.model = valueOf(h.payload.model, h.origin("model"), h.key);
      used.add("model");
    }
    if (str(n.title)) cannot(h.key, "its title");
    if (kind === "manual" && typeof h.payload.command === "string") {
      step.command = commandOf(h, "builder");
      COMMAND.forEach((name) => used.add(name));
    }
    const fields = putFields(h, kind, used);
    if (fields) step.fields = fields;
    const tried = list(h.payload.tried_with).filter((id): id is string => typeof id === "string" && commands.has(id)).map((id) => keyOfNode.get(id) as string);
    if (kind === "check" && tried.length > 0) step.tried_with = tried;
    Object.assign(step, privately(h.key));
    steps.set(n.id, step);
    sessionOf(n).steps.push(step);
  }
  for (const n of placed) {
    if (stepIds.has(n.id)) continue;
    const h = holder(n);
    if (n.type === "result") {
      if (result) {
        cannot(h.key, "a second result");
        continue;
      }
      result = { summary: valueOf(str(h.payload.summary) ?? "", h.origin("summary"), h.key) };
      if (str(h.payload.url)) result.url = valueOf(h.payload.url as string, h.origin("url"), h.key);
      if (str(h.payload.kind) && String(h.payload.kind).length <= 40) result.kind = h.payload.kind;
      const files = (notes("result").files ?? []).filter((key) => taken.has(key));
      if (files.length > 0) result.files = files;
      continue;
    }
    const setup = isObj(n.payload?.setup) ? n.payload.setup : null;
    if (setup) {
      const kind = SETUP_ITEM[String(setup.kind)];
      if (!kind) {
        cannot(h.key, `a setup item the format has no kind for`);
        continue;
      }
      const item: Obj = { key: h.key, kind, name: valueOf(str(n.title) ?? "", h.origin("title"), h.key), state: h.payload.loaded === "start" ? "loaded" : (notes(h.key).state ?? "unknown") };
      const at = kind === "hook" ? "source" : "text";
      if (str(h.payload[at])) item.content = valueOf(h.payload[at] as string, h.origin(at), h.key);
      sessionOf(n).setup.push(item);
      continue;
    }
    const step = stepOf(n);
    const piece = pieceOf(n, n.parent_id !== null ? "sent" : "came_back");
    if (!piece) continue;
    if (step !== null) (steps.get(step)?.pieces as Json[]).push(piece);
    else sessionOf(n).pieces.push({ ...piece, role: "came_back", producing_step: "not_recorded" });
  }
  for (const step of steps.values()) {
    (step.pieces as Obj[]).sort((a, b) => ((a.order as number | null) ?? 1e9) - ((b.order as number | null) ?? 1e9));
  }
  for (const event of state.events) {
    const step = event.node_id ? steps.get(event.node_id) : undefined;
    if (!event.text || !["milestone", "breakage", "deploy", "note"].includes(event.kind)) continue;
    if (step) step.events = [...list(step.events), { kind: event.kind, text: { value: event.text, source: "from_conversation" } }];
    else cannot(null, "something that happened, with no step to put it on");
  }

  const said = (value: Json): Obj => ({ value, source: "from_conversation" });
  const parts = new Map(list(making.workstreams).filter(isObj).filter((part) => str(part.key)).map((part) => [part.key as string, { name: str(part.name) ?? "", sessions: [] as string[] }]));
  const docSessions = stored.map((key): Obj => {
    const meta = isObj(metas[key]) ? (metas[key] as Obj) : {};
    const own = sessions.get(key) as { steps: Obj[]; pieces: Obj[]; setup: Obj[] };
    const name = sessionKey.get(key) as string;
    if (str(meta.workstream)) parts.get(meta.workstream as string)?.sessions.push(name);
    const out: Obj = { key: name, harness: said(str(meta.tool) ?? "") };
    for (const at of ["title", "model", "effort", "date", "cost", "tokens"]) if (scalar(meta[at]) && meta[at] !== "") out[at] = said(meta[at]);
    if (["GBP", "USD", "EUR"].includes(String(meta.currency))) out.currency = meta.currency;
    if (own.setup.length > 0) out.setup = own.setup;
    out.steps = own.steps;
    if (own.pieces.length > 0) out.pieces = own.pieces;
    return out;
  });

  // ---- links --------------------------------------------------------------
  const links: Obj[] = [];
  const pieceIds = new Set(placed.filter((n) => !stepIds.has(n.id) && n.type in PIECE_KIND && !isObj(n.payload?.setup)).map((n) => n.id));
  for (const n of placed) {
    for (const use of list(n.payload?.uses)) {
      const from = isObj(use) ? str(use.node_id) : null;
      if (from === null || n.type === "result") continue;
      if (pieceIds.has(from) && (stepIds.has(n.id) || pieceIds.has(n.id))) links.push({ from: keyOfNode.get(from) as string, to: keyOfNode.get(n.id) as string });
      else if (byId.has(from)) cannot(keyOfNode.get(n.id) as string, "a link to something that isn't a piece");
    }
  }
  const docKey = new Map([...sessionKey, ...[...sessionKey.values()].map((key): [string, string] => [key, key])]);
  for (const meta of Object.values(metas)) {
    for (const link of isObj(meta) ? list(meta.proposed_links) : []) {
      if (!isObj(link) || link.found !== "composed") continue;
      const { found: _found, ...rest } = link;
      links.push({
        ...rest,
        parts: list(rest.parts).map((part) => (isObj(part) && part.type === "session" ? { ...part, key: docKey.get(String(part.key)) ?? part.key } : part)),
        ...(rest.source_session !== undefined && { source_session: docKey.get(String(rest.source_session)) ?? rest.source_session }),
      });
    }
  }
  if (list(making.links).length > 0) cannot(null, "how sessions and steps are grouped, once the builder has kept it");

  // ---- the document -------------------------------------------------------
  const document: Obj = { format: FORMAT_NAME, version: FORMAT_VERSION };
  if (recorded.approach) document.approach = recorded.approach;
  document.title = valueOf(str(state.build.title) ?? "Untitled build", recorded.title ?? { source: "from_conversation" }, null);
  if (str(state.build.outcome)) document.description = valueOf(state.build.outcome as string, recorded.description ?? { source: "from_conversation" }, null);
  if (state.build.made_for?.length) document.made_for = state.build.made_for.map((who) => valueOf(who, recorded.made_for ?? { source: "from_conversation" }, null));
  if (result) document.result = result;
  if (parts.size > 0) document.parts = [...parts].map(([key, part], at) => ({ key: KEY.test(key) && !taken.has(key) ? key : claim(null, `part-${at + 1}`), name: said(part.name), sessions: part.sessions }));
  document.sessions = docSessions;
  if (links.length > 0) document.links = links;
  const cls = record?.classification ?? {};
  const facets: Obj = {};
  for (const facet of ["built", "method", "stack"] as const) if (cls[facet]?.length) facets[facet] = cls[facet].map((value) => ({ value, source: "ai_written" }));
  if (cls.autonomy) facets.autonomy = { value: cls.autonomy, source: "ai_written" };
  if (Object.keys(facets).length > 0) document.classification = facets;
  const gaps = (record?.gaps ?? []).filter((gap) => str(gap.text)).map((gap): Obj => {
    const where = gap.node_id ? keyOfNode.get(gap.node_id) : undefined;
    return { ...(where && where !== "result" && { where }), text: { value: gap.text as string, source: "ai_written" } };
  });
  if (gaps.length > 0) document.gaps = gaps;

  return {
    document,
    changed_by_builder: placed.filter((n) => n.changed || n.key === null).map((n) => keyOfNode.get(n.id) as string),
    unsaid,
    sessions: new Map([...sessionKey].map(([key, name]) => [name, key])),
  };
}

/**
 * The document in pages of at most `most` characters. The first holds everything but the steps; a session goes on
 * under the same key, and so does a step whose pieces don't fit, so the pages put together by key are the document.
 */
export function pagesOf(document: Obj, most: number): Obj[] {
  const { sessions, ...rest } = document;
  const pages: Obj[] = [{ ...rest, sessions: [] }];
  let size = JSON.stringify(pages[0]).length;
  let open: { session: Obj; step: Obj | null } | null = null;
  const turn = () => {
    pages.push({ sessions: [] });
    size = 20;
    open = null;
  };
  const add = (chars: number) => {
    if (size > 20 && size + chars > most) turn();
    size += chars;
  };
  for (const whole of list(sessions)) {
    if (!isObj(whole)) continue;
    const { steps, pieces, ...head } = whole;
    open = null;
    const session = (chars: number, first: boolean): Obj => {
      add(chars);
      if (!open) {
        open = { session: { ...(first ? head : { key: head.key }), steps: [] }, step: null };
        (pages[pages.length - 1].sessions as Json[]).push(open.session);
      }
      return open.session;
    };
    session(JSON.stringify(head).length, true);
    for (const one of list(steps)) {
      if (!isObj(one)) continue;
      const { pieces: held, ...said } = one;
      let into = session(JSON.stringify(said).length + 20, false);
      let step: Obj = { ...said, pieces: [] };
      (into.steps as Json[]).push(step);
      for (const piece of list(held)) {
        const chars = JSON.stringify(piece).length + 1;
        const page = pages.length;
        into = session(chars, false);
        if (pages.length !== page) {
          step = { key: said.key, pieces: [] };
          (into.steps as Json[]).push(step);
        }
        (step.pieces as Json[]).push(piece);
      }
    }
    for (const piece of list(pieces)) {
      const into = session(JSON.stringify(piece).length + 1, false);
      into.pieces = [...list(into.pieces), piece];
    }
  }
  return pages;
}
