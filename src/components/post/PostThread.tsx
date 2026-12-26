// PostThread: a whole thread, drawn the same way in the feeds, the composer
// preview and the build page. It is the one thread component.
//
// READ SIDE ONLY, AND CONTROLLED. `mode` is the parent's: "closed" shows post 1
// and a toggle, "open" shows every post with the toggle reading "Show less", and
// "page" (the build page) shows post 1 and the same toggle, which it holds itself.
// In `page` mode the toggle is at the left of one row under the posts, and
// `footer` (the engagement icons) at its right. The toggle calls onOpen / onClose;
// a change of resetKey closes an open thread, so a recycled row does not show the
// next build's thread already unfolded.
//
// THE POSTS AFTER THE FIRST are the same maker's: no avatar, no author row, only
// each post's words and pictures, THREAD_GAP apart (the distance between two
// builds in the feed). With `connector` a 2px line runs down the avatar column
// from under the avatar to the last post, with a node level with each following
// post's first line. The build line and the actions are the parent's, drawn once
// under the thread.
//
// The line, the unfold, the toggle and where the focus goes are `ThreadFrame`'s, which a repost's thread is drawn in too (RP-06).

import { useState, type ReactNode } from "react";

import type { MediaSrcMap } from "@/components/gallery/cardMedia";
import type { GalleryMedia } from "@/lib/build";
import type { Post } from "@/lib/build/thread";
import { X_FEED, type XSize } from "@/components/gallery/xFeed";

import { PostBody } from "./PostBody";
import { feedType, postType, xFeedType } from "./postType";
import { ThreadFrame, type ThreadConnector, type ThreadRest } from "./ThreadFrame";

export type { ThreadConnector, ThreadRest };
export type PostThreadMode = "closed" | "open" | "page";

export interface PostThreadProps {
  /** From splitThread. */
  posts: readonly Post[];
  mediaById: ReadonlyMap<string, GalleryMedia>;
  srcByPath: MediaSrcMap;
  mode: PostThreadMode;
  onOpen?: () => void;
  onClose?: () => void;
  /** Below 768px. */
  phone?: boolean;
  /** A different thread: an open one is closed. */
  resetKey?: string;
  /** The posts after the first are on their way ("loading": one dot skeleton post in their place) or did not arrive. */
  rest?: ThreadRest;
  onRetry?: () => void;
  /** `page` only: drawn at the right of the row under the posts, opposite the toggle. */
  footer?: ReactNode;
  /** Wraps the words of post 1's first heading (the feed post's link to its build). */
  headingLink?: (content: ReactNode) => ReactNode;
  /** Show more is about to be pressed: hovered on a fine pointer, or focused. The feed starts the rest of the thread. */
  onIntent?: () => void;
  /** The connector and its nodes, for a thread drawn beside an avatar column. */
  connector?: ThreadConnector;
  /** The first post's text is cut after this many lines while the thread is closed; a cut text alone makes Show more appear. */
  clampLines?: number;
  /** CS-03: no "Show more / Show less" row: the group that holds the thread folds instead. Not for `page`. */
  noToggle?: boolean;
  /** Replaces post 1's body (a rebuild's note and its "Rebuilt from" card stay with the first post). */
  first?: ReactNode;
  /** Prompt 20: the phone feed's thread: 15/20 words, 24 between posts, the toggle in 15 Text 3. */
  feed?: boolean;
  /**
   * Prompt 29a: Home's thread at X's proportions: the post text 17/22 (phone) or 15/20 (desktop), 24 between posts, and
   * "Show more" 12 under the pictures at the post text size in Text 3, with a 44 (phone) or 32 (desktop) hit area.
   */
  x?: XSize;
}

export function PostThread({
  posts,
  mediaById,
  srcByPath,
  mode,
  phone = false,
  headingLink,
  clampLines,
  first: firstSlot,
  feed = false,
  x,
  ...frame
}: PostThreadProps) {
  const page = mode === "page";
  const [cut, setCut] = useState(false);
  if (posts.length === 0) return null;

  const [first, ...rest] = posts;
  const lines = (x ? xFeedType(X_FEED[x].text, X_FEED[x].line) : feed ? feedType() : postType(phone)).firstLine;
  const firstLineOf = (post: Post): number => {
    const lead = post.content[0] as { type?: string; attrs?: { level?: number; size?: string } } | undefined;
    if (lead?.type === "heading") return lead.attrs?.level === 1 ? lines.title : lines.heading;
    if (lead?.type === "paragraph") return lead.attrs?.size === "small" ? lines.small : lines.body;
    return 16;
  };
  return (
    <ThreadFrame
      {...frame}
      mode={mode}
      phone={phone}
      feed={feed}
      x={x}
      cut={cut}
      first={(open) =>
        firstSlot ?? <PostBody post={first} mediaById={mediaById} srcByPath={srcByPath} phone={phone} headingLink={headingLink} compact={page} feed={feed} x={x} clampLines={open ? undefined : clampLines} onCut={setCut} />
      }
      later={rest.map((post, index) => ({ key: String(index + 1), firstLine: firstLineOf(post), node: <PostBody post={post} mediaById={mediaById} srcByPath={srcByPath} phone={phone} compact={page} feed={feed} x={x} /> }))}
    />
  );
}
