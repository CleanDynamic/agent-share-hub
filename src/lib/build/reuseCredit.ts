// MC-13 Part 3: work copied from a posted build, coming back through an import.
//
// The connector's reader finds the `openbuilds-reuse` manifests a source carries and puts the pieces they name on the
// proposal as `reuse` (supabase/functions/_shared/intake/reuse.ts). The review shows each and asks the builder what
// they changed; the answer is kept on the build's `created_via.reuse` when the import is claimed (provenance.ts).
//
// A manifest is a claim the builder confirms, never an assignment of authorship (research 04, section 9.3). Its
// values are data: shown as text, checked for their shape here again, and never followed.

/** One piece the proposal says was copied, as the review reads it. */
export interface ReuseCredit {
  build_id: string;
  piece_id: string;
  canonical_url: string;
  creator_handle: string | null;
  title: string | null;
  build_title: string | null;
  content_sha256: string;
  exported_at: string | null;
}

/** What the builder says of one copied piece. */
export type ReuseAnswer = "unchanged" | "changed";

/** What is kept on the build: the credit and the builder's answer, nothing else. */
export interface StoredReuse {
  build_id: string;
  piece_id: string;
  canonical_url: string;
  creator_handle: string | null;
  title: string | null;
  build_title: string | null;
  content_sha256: string;
  exported_at: string | null;
  adaptation: ReuseAnswer;
  import_id: string;
}

export const REUSE_COPY = {
  heading: "Copied from posted work",
  intro: "This holds work copied from builds posted on OpenBuilds. Say what you did with each, so the credit is right.",
  unchanged: "Used as it was",
  changed: "I changed it",
  waiting: "Answer for each copied piece first",
  untitled: "A piece",
  by: (handle: string | null) => (handle ? `by @${handle}` : "by a builder"),
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA = /^[0-9a-f]{64}$/;

const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.length <= max ? v : null);

/** The credits a proposal carries, each checked; empty when it carries none. */
export function reuseCreditsOf(proposal: unknown): ReuseCredit[] {
  const raw = proposal && typeof proposal === "object" ? (proposal as { reuse?: unknown }).reuse : undefined;
  if (!Array.isArray(raw)) return [];
  const out: ReuseCredit[] = [];
  for (const entry of raw.slice(0, 50)) {
    if (!entry || typeof entry !== "object") continue;
    const c = entry as Record<string, unknown>;
    const buildId = text(c.build_id, 36);
    const pieceId = text(c.piece_id, 36);
    const url = text(c.canonical_url, 300);
    const sha = text(c.content_sha256, 64);
    if (!buildId || !UUID.test(buildId) || !pieceId || !UUID.test(pieceId) || !sha || !SHA.test(sha)) continue;
    if (!url || !/^https:\/\/[^\s"<>]+$/.test(url)) continue;
    out.push({
      build_id: buildId,
      piece_id: pieceId,
      canonical_url: url,
      creator_handle: text(c.creator_handle, 60),
      title: text(c.title, 200),
      build_title: text(c.build_title, 200),
      content_sha256: sha,
      exported_at: text(c.exported_at, 40),
    });
  }
  return out;
}

/** The key an answer is kept under. */
export const reuseKey = (credit: Pick<ReuseCredit, "piece_id" | "content_sha256">): string => `${credit.piece_id}:${credit.content_sha256}`;

/** Every credit answered. */
export const allAnswered = (credits: readonly ReuseCredit[], answers: ReadonlyMap<string, ReuseAnswer>): boolean =>
  credits.every((credit) => answers.has(reuseKey(credit)));

/** What claimImport keeps: each answered credit with its answer and the import it arrived by. Unanswered ones are left out. */
export function storedReuse(credits: readonly ReuseCredit[], answers: ReadonlyMap<string, ReuseAnswer>, importId: string): StoredReuse[] {
  return credits.flatMap((credit) => {
    const adaptation = answers.get(reuseKey(credit));
    return adaptation ? [{ ...credit, adaptation, import_id: importId }] : [];
  });
}

/** "\"Taper code\" from \"Inheritance tax desk calculator\" by @mel" */
export function creditSentence(credit: ReuseCredit): string {
  const piece = credit.title ? `"${credit.title}"` : REUSE_COPY.untitled;
  const build = credit.build_title ? ` from "${credit.build_title}"` : "";
  return `${piece}${build} ${REUSE_COPY.by(credit.creator_handle)}`;
}
