/* RT-03 Part 1, Decision 7: an entry the registry doesn't list, anywhere on the route.

   It lives in the payload where the name would go (a tool's `service`, a prompt's `settings.model`), as an object with
   `custom: true`. A plain string there is read as it always was. Every reader that wants a name asks `labelOf`, so an old
   payload and a custom entry read the same way. Pure: no I/O. */

/** The longest name a custom entry may have. */
export const CUSTOM_NAME_MAX = 60;
/** The longest link: a URL, an npm package or a repo. */
export const CUSTOM_LINK_MAX = 300;

export const CUSTOM_KINDS = ["harness", "tool", "server", "model"] as const;
export type CustomKind = (typeof CUSTOM_KINDS)[number];

/** Where a server ran: the keys an MCP server's place always had (`local` is stdio, `web` is HTTP). */
export const CUSTOM_RUNS_AT = ["local", "web"] as const;
export type CustomRunsAt = (typeof CUSTOM_RUNS_AT)[number];

/** Who made a server: the maker of the app it operates, or someone else. */
export const CUSTOM_MADE_BY = ["maker", "other"] as const;
export type CustomMadeBy = (typeof CUSTOM_MADE_BY)[number];

export const CUSTOM_MODEL_KINDS = ["hosted", "checkpoint", "fine_tune", "lora"] as const;
export type CustomModelKind = (typeof CUSTOM_MODEL_KINDS)[number];

/** A model id or a tool id from the registry, or another custom entry's name. */
export type CustomRef = string | CustomEntry;

export interface CustomEntry {
  custom: true;
  name: string;
  kind: CustomKind;
  link?: string;
  /** A server: where it ran, and who made it. */
  runs_at?: CustomRunsAt;
  made_by?: CustomMadeBy;
  /** A model: what kind it is, what it was built on and what it ran in. */
  model_kind?: CustomModelKind;
  built_on?: CustomRef;
  ran_in?: CustomRef;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

const cleanText = (value: unknown, max: number): string => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined => (list.includes(value as T) ? (value as T) : undefined);

/** Whether a stored value is a custom entry (an object with `custom: true` and a name). */
export function isCustomEntry(value: unknown): value is CustomEntry {
  return isRecord(value) && value.custom === true && typeof value.name === "string" && value.name.trim() !== "";
}

/** A reference as stored: a trimmed string, or a custom entry nested one level only. */
function refOf(value: unknown, depth: number): CustomRef | undefined {
  if (typeof value === "string") return cleanText(value, CUSTOM_NAME_MAX) || undefined;
  if (depth > 0) return customEntryOf(value, depth - 1) ?? undefined;
  return undefined;
}

/**
 * The entry as it may be stored: every field checked, cut to its length, and the fields of another kind left out. Null when
 * it isn't a custom entry. A nested `built_on` or `ran_in` is kept one level deep.
 */
export function customEntryOf(raw: unknown, depth = 1): CustomEntry | null {
  if (!isCustomEntry(raw)) return null;
  const name = cleanText(raw.name, CUSTOM_NAME_MAX);
  const kind = oneOf(CUSTOM_KINDS, raw.kind) ?? "tool";
  if (!name) return null;
  const entry: CustomEntry = { custom: true, name, kind };
  const link = cleanText(raw.link, CUSTOM_LINK_MAX);
  if (link) entry.link = link;
  if (kind === "server") {
    const at = oneOf(CUSTOM_RUNS_AT, raw.runs_at);
    const by = oneOf(CUSTOM_MADE_BY, raw.made_by);
    if (at) entry.runs_at = at;
    if (by) entry.made_by = by;
  }
  if (kind === "model") {
    const modelKind = oneOf(CUSTOM_MODEL_KINDS, raw.model_kind);
    const builtOn = refOf(raw.built_on, depth);
    const ranIn = refOf(raw.ran_in, depth);
    if (modelKind) entry.model_kind = modelKind;
    if (builtOn) entry.built_on = builtOn;
    if (ranIn) entry.ran_in = ranIn;
  }
  return entry;
}

/** A name, whether it was stored as a string or as a custom entry. Null when there is none. */
export function labelOf(value: unknown): string | null {
  if (typeof value === "string") return value.trim() ? value : null;
  if (isCustomEntry(value)) return value.name.trim();
  return null;
}

/** Whether an entry holds anything but its name and kind: a name alone is saved as a plain string, as before. */
export function hasDetail(entry: CustomEntry): boolean {
  return Object.keys(customEntryOf(entry) ?? {}).some((key) => key !== "custom" && key !== "name" && key !== "kind");
}

/** How a name is compared for reuse: lower case, spaces, dots, dashes and underscores gone. */
export function normalisedName(name: string): string {
  return name.toLowerCase().replace(/[\s._-]+/g, "");
}

/**
 * RT-03: a model field as a form holds it, one string: a custom entry as its JSON, a name as itself. The details panel's rows
 * keep every value as a string, so an entry rides in one the way evidence does.
 */
export function modelDraftOf(stored: unknown): string {
  const entry = customEntryOf(stored);
  if (entry) return JSON.stringify(entry);
  return typeof stored === "string" ? stored.trim() : "";
}

/** The other way: a draft back to what is stored, an entry when it is one, else the name as typed. */
export function modelFromDraft(draft: string | null | undefined): string | CustomEntry {
  const said = (draft ?? "").trim();
  if (said.startsWith("{")) {
    try {
      const entry = customEntryOf(JSON.parse(said));
      if (entry) return entry;
    } catch {
      /* Not JSON: a name that starts with a brace. */
    }
  }
  return said;
}
