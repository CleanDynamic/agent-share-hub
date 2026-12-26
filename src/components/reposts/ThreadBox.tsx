/* RP-06: what is being written, post by post. Each has the writer's own avatar, joined by the thread's line; what is reposted stays with the
   first. "Add another post" is under the last one once it holds words or work, until there are ten. */

import { useRef, type ReactNode } from "react";

import { Avatar } from "@/components/brand/Avatar";
import { MobileIcon } from "@/components/brand/MobileIcon";
import type { XSize } from "@/components/gallery/xFeed";
import { ThreadLine } from "@/components/post/ThreadFrame";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { WrittenPost } from "@/lib/reposts/draft";
import { MAX_THREAD_POSTS } from "@/lib/reposts/types";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { pieceKey } from "@/pages/site/openbuilds/sendReply";

import { DraftStaysPrivate, OwnWorkInBox } from "./OwnWork";
import type { OwnWorkRead } from "./useOwnWork";
import { WordsBox } from "./WordsBox";

const COPY = REPOST_COPY.thread;
const AVATAR = 40;
const GUTTER = 12;

export interface ThreadBoxProps {
  posts: readonly Pick<WrittenPost, "id" | "words">[];
  /** Each post's work, as it was read. */
  reads: readonly (readonly OwnWorkRead[])[];
  writer: { id: string; name: string; avatarUrl: string | null };
  buildSlug: string | null;
  phone: boolean;
  /** What is reposted, under the first post's words. */
  original: ReactNode;
  onWords: (at: number, words: string) => void;
  onTakeOut: (at: number, key: string) => void;
  onAdd: () => void;
  onRemove: (at: number) => void;
  /** The post being written: where Attach work puts a piece. */
  onWriting: (at: number) => void;
}

function RemovePost({ n, phone, onClick }: { n: number; phone: boolean; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" aria-label={COPY.remove(n)} onClick={onClick} {...handlers} style={{ appearance: "none", border: 0, background: "none", color: state.hovered ? t.text : t.text2, width: phone ? 44 : 36, height: phone ? 44 : 40, flex: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", marginRight: -8, padding: 0, borderRadius: 8, ...ring(state.focusVisible) }}>
      <MobileIcon name="close" size={16} />
    </button>
  );
}

function AddPost({ phone, inset, onClick }: { phone: boolean; inset: number; onClick: () => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button type="button" data-testid="add-post" onClick={onClick} {...handlers} style={{ appearance: "none", border: 0, background: "none", padding: 0, margin: `12px 0 0 ${inset}px`, minHeight: phone ? 44 : 32, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", fontWeight: 500, color: state.hovered ? t.text : t.text2, cursor: "pointer", borderRadius: 4, ...ring(state.focusVisible) }}>
      {COPY.add}
    </button>
  );
}

export function ThreadBox({ posts, reads, writer, buildSlug, phone, original, onWords, onTakeOut, onAdd, onRemove, onWriting }: ThreadBoxProps) {
  const size: XSize = phone ? "phone" : "desktop";
  const root = useRef<HTMLDivElement>(null);
  /** The words of one post, once they are drawn. */
  const focusOn = (at: number) => window.setTimeout(() => root.current?.querySelectorAll<HTMLTextAreaElement>("[data-repost-words]")[at]?.focus({ preventScroll: false }), 0);
  const alone = posts.length === 1;
  const last = posts.length - 1;
  /* A phone's one post has the whole width for what is under its words; in a thread the line is beside it. */
  const under = phone && alone ? "1 / -1" : 2;
  const inset = phone && alone ? 0 : AVATAR + GUTTER;
  return (
    <div ref={root}>
      {posts.map((post, at) => (
        <div key={post.id} data-writing={at + 1} role={alone ? undefined : "group"} aria-label={alone ? undefined : COPY.place(at + 1, posts.length)} onFocusCapture={() => onWriting(at)} style={{ position: "relative", display: "grid", gridTemplateColumns: `${AVATAR}px minmax(0, 1fr)`, columnGap: GUTTER, paddingBottom: at < last ? 20 : 0 }}>
          {at < last ? <ThreadLine x={AVATAR / 2} bare={phone} top={AVATAR + 4} bottom={4} /> : null}
          <Avatar size={AVATAR} userId={writer.id} name={writer.name} src={writer.avatarUrl} phone />
          <div style={{ display: "flex", alignItems: "flex-start", gap: 4, minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <WordsBox value={post.words} onChange={(words) => onWords(at, words)} label={at === 0 ? REPOST_COPY.words : COPY.box(at + 1)} placeholder={at === 0 ? REPOST_COPY.words : COPY.add} buildSlug={buildSlug} phone={phone} />
            </div>
            {at > 0 ? (
              <RemovePost
                n={at + 1}
                phone={phone}
                onClick={() => {
                  onRemove(at);
                  // The button goes with its post. A phone's keyboard stays where it was.
                  if (!phone) focusOn(at - 1);
                }}
              />
            ) : null}
          </div>
          {at === 0 || (reads[at]?.length ?? 0) > 0 ? (
            <div style={{ gridColumn: under, marginTop: 12, minWidth: 0 }}>
              {at === 0 ? original : null}
              {(reads[at] ?? []).map((read, index) => {
                const key = pieceKey(read.piece.input);
                return (
                  <OwnWorkInBox
                    key={key}
                    read={read}
                    size={size}
                    raised={!phone}
                    onRemove={() => {
                      onTakeOut(at, key);
                      if (!phone) focusOn(at);
                    }}
                    style={{ marginTop: at === 0 || index > 0 ? 14 : 0 }}
                  />
                );
              })}
            </div>
          ) : null}
        </div>
      ))}
      {posts.length < MAX_THREAD_POSTS && (posts[last].words.trim() || (reads[last]?.length ?? 0) > 0) ? (
        <AddPost
          phone={phone}
          inset={inset}
          onClick={() => {
            onAdd();
            focusOn(posts.length);
          }}
        />
      ) : null}
      {reads.some((some) => some.some((read) => read.work?.copy)) ? <DraftStaysPrivate style={{ margin: `10px 0 0 ${inset}px` }} /> : null}
    </div>
  );
}
