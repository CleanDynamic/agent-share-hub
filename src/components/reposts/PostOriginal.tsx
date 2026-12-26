/* RP-04: a post at the foot of someone's words, or in the repost window: whose it is, what it asks, its title and its first words. */

import { splitPost, topicHref } from "@/components/post/postCardModel";
import { KIND_NAMES, isPostKind } from "@/lib/openbuilds/postKind";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { ThreadPlace } from "@/lib/reposts/threads";
import type { EarlierWords } from "@/lib/reposts/types";
import { t } from "@/lib/theme/tokens";

import { By, QuietLink, small } from "./repostParts";
import { WordsText, cutAt } from "./WordsText";

/** The page a post's words are on: its own, or its thread's at that post. */
export const wordsHref = (words: { id: string; rootId: string }): string => (words.rootId === words.id ? topicHref(words.id) : `${topicHref(words.rootId)}#reply-${encodeURIComponent(words.id)}`);

export interface PostOriginalProps {
  words: Pick<Extract<EarlierWords, { state: "ok" }>, "id" | "rootId" | "title" | "kind" | "body" | "author">;
  live?: boolean;
  /** The window with a phone's keyboard open: its first line. */
  tight?: boolean;
  /** RP-06: which post of a thread it is. */
  place?: ThreadPlace;
}

const LINES = 4;

export function PostOriginal({ words, live = true, tight = false, place }: PostOriginalProps) {
  const { heading, text } = splitPost(words);
  const to = live ? wordsHref(words) : null;
  const under = Boolean(text) && !tight;
  return (
    <div data-testid="original-post" inert={live ? undefined : true} style={{ background: t.module, borderRadius: 14, padding: 14, minWidth: 0 }}>
      <By person={words.author} live={live} />
      {isPostKind(words.kind) ? <p style={{ ...small(t.text2), marginTop: 6, fontWeight: 500 }}>{KIND_NAMES[words.kind]}</p> : null}
      {text || words.title ? (
        <p style={{ ...small(t.text), marginTop: 6, fontSize: 15, lineHeight: "20px", fontWeight: 600, overflowWrap: "anywhere" }}>
          <QuietLink to={to} live={live}>
            {heading}
          </QuietLink>
        </p>
      ) : (
        <WordsText text={heading} to={to} style={{ marginTop: 6, fontSize: 15, lineHeight: "20px", color: t.text, ...cutAt(tight ? 1 : LINES) }} />
      )}
      {under ? <WordsText text={text} to={to} style={{ marginTop: 4, fontSize: 15, lineHeight: "20px", color: t.text2, ...cutAt(LINES) }} /> : null}
      {place && !tight ? <PlaceInThread {...place} to={to} live={live} /> : null}
    </div>
  );
}

/** RP-06: "Post 3 of 3", which opens the thread at it. */
export function PlaceInThread({ n, of, to, live = true, phone = false }: ThreadPlace & { to: string | null; live?: boolean; phone?: boolean }) {
  return (
    <p data-testid="post-place" style={{ ...small(t.text2), fontWeight: 500, display: "flex", alignItems: "center", minHeight: phone ? 44 : 32 }}>
      <QuietLink to={to} live={live} style={{ textDecoration: "underline", ...(phone ? { minHeight: 44, display: "inline-flex", alignItems: "center" } : null) }}>
        {REPOST_COPY.thread.place(n, of)}
      </QuietLink>
    </p>
  );
}
