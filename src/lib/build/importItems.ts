// SW-04: what a reader says went with a prompt's message, read from a stored proposal. Kept apart from `importGroups.ts`, which
// writes the rows, so the session list can read items without the graph. PURE.

import { namedFilesOf } from "./attachments";

/** One file, image or attachment of a prompt, as the intake envelope carries it. */
export interface ImportItem {
  role: "sent" | "made" | "loose";
  name: string;
  text: string | null;
  mime: string | null;
  size: number | null;
  /** SW-04a: SHA-256 of the content the export carried; null when none, and on a proposal stored before SW-04a. */
  hash: string | null;
}

/** A content hash as the readers write it: 64 lowercase hex characters. */
export const isContentHash = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

const ROLES: ReadonlySet<string> = new Set(["sent", "made", "loose"]);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An item read from stored JSON, or null when it is not one. Nothing in it is acted on. */
function itemOf(value: unknown): ImportItem | null {
  if (!isRecord(value) || typeof value.role !== "string" || !ROLES.has(value.role)) return null;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (!name) return null;
  return {
    role: value.role as ImportItem["role"],
    name,
    text: typeof value.text === "string" && value.text.trim() ? value.text : null,
    mime: typeof value.mime === "string" && value.mime.trim() ? value.mime.trim() : null,
    size: typeof value.size === "number" && Number.isFinite(value.size) && value.size >= 0 ? value.size : null,
    hash: isContentHash(value.hash) ? value.hash : null,
  };
}

/** True when the event says where its files went: it carries `items`, even an empty list. */
export const carriesItems = (payload: unknown): boolean => isRecord(payload) && Array.isArray(payload.items);

/**
 * True when the proposal comes from a reader that places files: any of its events carries `items`. Then an event without them
 * has none, even when its text still names a file (a reply whose file went to the prompt it answered).
 */
export const proposalPlacesFiles = (events: readonly { payload?: unknown }[]): boolean => events.some((event) => carriesItems(event.payload));

/**
 * The items of one prompt, in the export's order. A payload with `items` is read as it is. Without them, a proposal that places
 * files (`placed`) has none here; one stored before SW-04 reads the names the files marker left on its text as sent with it.
 */
export function itemsOfPrompt(payload: { text: string; items?: unknown }, placed = false): ImportItem[] {
  if (carriesItems(payload)) return (payload.items as unknown[]).map(itemOf).filter((item): item is ImportItem => item !== null);
  if (placed) return [];
  return namedFilesOf(payload.text).names.map((name) => ({ role: "sent", name, text: null, mime: null, size: null, hash: null }));
}
