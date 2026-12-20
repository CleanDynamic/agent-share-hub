// =============================================================================
// buildgallery — intake: work copied from OpenBuilds, recognised (MC-13)
// =============================================================================
// openbuilds_export_reuse hands a copy of posted pieces out with an
// `openbuilds-reuse` v1 manifest beside them. When that copy comes back inside
// an import (a session where the builder pasted it, an export that kept it),
// this finds the manifest so the review can say where the work came from and
// ask the builder what they changed (research 04, section 9.3).
//
// PURE. A string in, the credits it names out: no I/O, nothing imported. The
// manifest is data a builder's file carries, so it is read as data: only ids,
// a link on the site, a handle, two titles, a hash and a time are kept, each
// checked for its shape, and nothing else in it is kept or acted on. A
// manifest proves nothing about who copied what (research 04, 9.1): it is a
// claim the builder confirms in review, never an assignment of authorship.
// =============================================================================

import type { ReuseCredit } from "./envelope.ts";

export type { ReuseCredit };

/** Most credits kept from one import, and most manifests read. A file with more is not a copy of a few pieces. */
export const MAX_REUSE_CREDITS = 50;
const MAX_MANIFESTS = 20;
/** The furthest back from `"format"` a manifest's opening brace is looked for. */
const LOOK_BACK = 4_000;
/** The longest manifest read. */
const MAX_MANIFEST_CHARS = 200_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA = /^[0-9a-f]{64}$/;
const HANDLE = /^[A-Za-z0-9_.-]{1,60}$/;
const MARK = /"format"\s*:\s*"openbuilds-reuse"/g;

const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max ? v : null;

/** The object whose text starts at `start`, by balanced braces outside strings, or null. */
function objectAt(source: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  for (let i = start; i < source.length && i - start < MAX_MANIFEST_CHARS; i++) {
    const c = source[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  return null;
}

/** The manifest around one mark: the nearest opening brace before it that parses as one. */
function manifestAround(source: string, mark: number): Record<string, unknown> | null {
  for (let i = mark; i >= Math.max(0, mark - LOOK_BACK); i--) {
    if (source[i] !== "{") continue;
    const candidate = objectAt(source, i);
    if (!candidate || candidate.length < mark - i) continue;
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && (parsed as Record<string, unknown>).format === "openbuilds-reuse") {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Not a whole object from here: try the brace before.
    }
  }
  return null;
}

function creditsOf(manifest: Record<string, unknown>): ReuseCredit[] {
  if (manifest.version !== 1 || !Array.isArray(manifest.sources)) return [];
  const exportedAt = text(manifest.exported_at, 40);
  const at = exportedAt && !Number.isNaN(Date.parse(exportedAt)) ? exportedAt : null;
  const out: ReuseCredit[] = [];
  for (const raw of manifest.sources.slice(0, MAX_REUSE_CREDITS)) {
    if (!raw || typeof raw !== "object") continue;
    const s = raw as Record<string, unknown>;
    const buildId = text(s.build_id, 36);
    const pieceId = text(s.piece_id, 36);
    const url = text(s.canonical_url, 300);
    const sha = text(s.content_sha256, 64);
    if (!buildId || !UUID.test(buildId) || !pieceId || !UUID.test(pieceId) || !sha || !SHA.test(sha)) continue;
    if (!url || !/^https:\/\/[^\s"<>]+$/.test(url)) continue;
    const handle = text(s.creator_handle_at_export, 60);
    out.push({
      build_id: buildId.toLowerCase(),
      piece_id: pieceId.toLowerCase(),
      canonical_url: url,
      creator_handle: handle && HANDLE.test(handle) ? handle : null,
      title: text(s.title_at_export, 200),
      build_title: text(s.build_title_at_export, 200),
      content_sha256: sha,
      exported_at: at,
    });
  }
  return out;
}

/**
 * Every piece an `openbuilds-reuse` v1 manifest in the text names, each once, in the order found. A manifest kept
 * inside a JSON string (a chat export holds the message as one) is read too. Empty when there is none.
 */
export function findReuseManifests(source: string): ReuseCredit[] {
  const variants = [source];
  if (source.includes('\\"openbuilds-reuse\\"')) {
    // One pass, so an escaped backslash is never read as the start of another escape.
    variants.push(source.replace(/\\(["\\n])/g, (_, c: string) => (c === "n" ? "\n" : c)));
  }
  const seen = new Set<string>();
  const credits: ReuseCredit[] = [];
  let manifests = 0;
  for (const variant of variants) {
    for (const m of variant.matchAll(MARK)) {
      if (manifests >= MAX_MANIFESTS || credits.length >= MAX_REUSE_CREDITS) return credits;
      const manifest = manifestAround(variant, m.index ?? 0);
      if (!manifest) continue;
      manifests++;
      for (const credit of creditsOf(manifest)) {
        const key = `${credit.piece_id}:${credit.content_sha256}`;
        if (seen.has(key)) continue;
        seen.add(key);
        credits.push(credit);
        if (credits.length >= MAX_REUSE_CREDITS) return credits;
      }
    }
  }
  return credits;
}
