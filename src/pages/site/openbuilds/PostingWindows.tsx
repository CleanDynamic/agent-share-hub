/* UX-05: the windows the OpenBuilds pages open from their buttons: Start a post (Part 4). CM-10: Find spaces replaces Make a space.
   CM-11: a space's Settings are a tab on its page (SpaceSettings), not a window.
   One host, opened lazily so a page's first download does not carry them. */

import { Suspense, lazy } from "react";

import type { NewPostDraft } from "./sendPost";

const FindSpacesWindow = lazy(() => import("./FindSpacesWindow"));
const NewPostWindow = lazy(() => import("./NewPostWindow"));

/** `draft` is the content of a New post window whose post was refused: opened again, it comes back as it was. */
export type PostingWindow = { kind: "post"; spaceSlug?: string; draft?: NewPostDraft } | { kind: "find-spaces" };

export function PostingWindows({ window: win, onClose, onReopen, onSignIn, onSent }: { window: PostingWindow | null; onClose: () => void; onReopen: (win: PostingWindow) => void; onSignIn?: () => void; /** RP-04: the post is in. */ onSent?: () => void }) {
  if (!win) return null;
  return (
    <Suspense fallback={null}>
      {win.kind === "post" ? <NewPostWindow spaceSlug={win.spaceSlug} draft={win.draft} onClose={onClose} onReopen={(draft) => onReopen({ kind: "post", spaceSlug: win.spaceSlug, draft })} onSent={onSent} /> : null}
      {win.kind === "find-spaces" ? <FindSpacesWindow onClose={onClose} onSignIn={onSignIn ?? onClose} /> : null}
    </Suspense>
  );
}

export default PostingWindows;
