// CM-03: related posts the Start a post window shows before a question is sent twice.
//
// Up to three earlier root posts that are not hidden and that share an exact error line, or two of the title's words, or a tool and
// one title word. Each says what it matched on, so a person can judge it. Nothing ranks: the order is how many things matched, then
// newest. The matching is pure; `listRelatedCandidates` is the one read.

import { plainWords } from "@/lib/references/references";
import { db, postLayerError } from "./types";
import { withoutReposts } from "@/lib/reposts/leaveOut";
import { readTitleWith } from "./postColumns";
import { isPostKind, type PostKind } from "./postKind";
import { headingOf } from "@/components/post/postCardModel";

export const RELATED_MAX = 3;
const CANDIDATES_MAX = 100;

export interface RelatedCandidate {
  id: string;
  title: string | null;
  body: string;
  kind: PostKind | null;
  createdAt: string;
}

export interface RelatedMatch {
  id: string;
  heading: string;
  kind: PostKind | null;
  createdAt: string;
  /** What it matched on: an error line, a tool, title words. */
  matched: string[];
}

const ERROR_LINE = /(error|exception|failed|failure|cannot|can't|unable to|denied|invalid|undefined|not found|timed out|timeout)/i;
const STOP_WORDS = new Set(["about", "after", "again", "also", "because", "before", "could", "doing", "does", "from", "have", "help", "into", "make", "more", "need", "should", "that", "their", "them", "then", "there", "this", "what", "when", "where", "which", "while", "with", "would", "your", "post", "question"]);

const lines = (text: string): string[] => text.split(/\n/).map((line) => line.trim().replace(/\s+/g, " ")).filter(Boolean);

/** The lines of a text that read as an error, 12 to 200 characters, lower-cased, once each. */
export function errorLinesOf(text: string): string[] {
  const out = new Set<string>();
  for (const line of lines(text)) if (line.length >= 12 && line.length <= 200 && ERROR_LINE.test(line)) out.add(line.toLowerCase());
  return [...out];
}

/** The words of a title worth matching on: four letters or more, not a filler word, once each. */
export function titleWords(title: string): string[] {
  const words = title.toLowerCase().match(/[a-z0-9][a-z0-9.+#_-]{3,}/g) ?? [];
  return [...new Set(words.filter((word) => !STOP_WORDS.has(word)))];
}

export function relatedPosts(candidates: readonly RelatedCandidate[], query: { title: string; text: string; tools: readonly string[] }, limit: number = RELATED_MAX): RelatedMatch[] {
  const errors = errorLinesOf(`${query.title}\n${query.text}`);
  const words = titleWords(query.title);
  const tools = query.tools.map((tool) => tool.trim()).filter(Boolean);
  if (errors.length === 0 && words.length === 0) return [];
  const matches: RelatedMatch[] = [];
  for (const candidate of candidates) {
    const heading = headingOf(candidate);
    const whole = `${heading}\n${plainWords(candidate.body)}`;
    const candidateLines = new Set(lines(whole).map((line) => line.toLowerCase()));
    const matchedErrors = errors.filter((line) => candidateLines.has(line));
    const theirWords = new Set(titleWords(heading));
    const sharedWords = words.filter((word) => theirWords.has(word));
    const lower = whole.toLowerCase();
    const sharedTools = tools.filter((tool) => new RegExp(`(^|[^a-z0-9])${tool.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(lower));
    const strong = matchedErrors.length > 0 || sharedWords.length >= 2 || (sharedTools.length > 0 && sharedWords.length >= 1);
    if (!strong) continue;
    matches.push({
      id: candidate.id,
      heading: heading || "A post",
      kind: candidate.kind,
      createdAt: candidate.createdAt,
      matched: [...matchedErrors.map((line) => `“${line}”`), ...sharedTools, ...sharedWords],
    });
  }
  return matches.sort((a, b) => b.matched.length - a.matched.length || b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

interface CandidateRow {
  id: string;
  body: string;
  created_at: string;
  title?: string | null;
  kind?: string | null;
}

const rootsOf = (extra: string) => db.from("openbuild_posts").select(`id, body, created_at${extra}`).is("parent_id", null).is("hidden_by", null);

/** The newest root posts that are not hidden, for `relatedPosts` to choose from. One request. */
export async function listRelatedCandidates(): Promise<RelatedCandidate[]> {
  const response = await readTitleWith((extra) =>
    // RP-04: someone's words over someone else's work are not an earlier question.
    withoutReposts((leave) => leave(rootsOf(extra)).order("created_at", { ascending: false }).limit(CANDIDATES_MAX)),
  );
  if (response.error) throw postLayerError("listRelatedCandidates", response);
  return ((response.data ?? []) as unknown as CandidateRow[]).map((row) => ({ id: row.id, title: row.title?.trim() ? row.title : null, body: row.body, kind: isPostKind(row.kind) ? row.kind : null, createdAt: row.created_at }));
}
