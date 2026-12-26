/* RP-04: a post at the foot of someone's words, or in the repost window: whose it is, what it asks, its title and its first words. */

import { splitPost, topicHref } from "@/components/post/postCardModel";
import { KIND_NAMES, isPostKind } from "@/lib/openbuilds/postKind";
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
}

const LINES = 4;

export function PostOriginal({ words, live = true, tight = false }: PostOriginalProps) {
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
    </div>
  );
}
