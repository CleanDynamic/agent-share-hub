// pieceActions: what the output and code viewers can do with a piece a step made: Save it, Share it, copy its link (VW-03, VW-05).
// A draft has none of the three: there is nothing to go to.

import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { LINK_COPIED, LINK_FAILED } from "@/components/build/PieceMenu";
import { PIECE_MENU_COPY } from "@/components/build/pieceMenuModel";
import { VIEWER_COPY } from "@/components/post/media/viewerCopy";
import type { ViewerAction } from "@/components/post/media/viewerItem";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { pieceAddress } from "@/lib/build/addresses";
import { copyText } from "@/lib/connect/copyText";

import { STEP_WINDOW_COPY } from "../stepWindowKit";

export interface ViewedPiece {
  /** The node, or the comment. */
  id: string;
  kind: "node" | "comment";
  name: string;
}

const copyLink = (url: string) => void copyText(url).then((done) => (done ? toast(LINK_COPIED) : toast.error(LINK_FAILED)));

/** The phone's or the computer's own share sheet; where it has none, the link is copied. */
async function share(title: string, url: string) {
  if (typeof navigator.share !== "function") return copyLink(url);
  try {
    await navigator.share({ title, url });
  } catch (error) {
    // The reader closed the share sheet: nothing to say.
    if (!(error instanceof DOMException && error.name === "AbortError")) copyLink(url);
  }
}

export interface PieceActs {
  save: ViewerAction[];
  share: ViewerAction[];
  copyLink: ViewerAction[];
}

export function usePieceActs(build: { id: string; slug: string; published: boolean }): (piece: ViewedPiece) => PieceActs {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const saved = useSavedPieces(build.id, build.published);
  return ({ id, kind, name }) => {
    const address = build.published ? pieceAddress(build.slug, { kind, id }) : null;
    if (!address) return { save: [], share: [], copyLink: [] };
    const url = `${window.location.origin}${address}`;
    const on = saved?.isSaved("step", id) ?? false;
    const onSave = () => (saved ? saved.toggle("step", id) : isLoggedIn ? undefined : navigate(`/login?redirect=${encodeURIComponent(address)}`));
    return {
      // A comment is not a piece of the build, so its output is not saved.
      save: kind === "comment" ? [] : [{ key: "piece-save", label: on ? VIEWER_COPY.unsave : VIEWER_COPY.save, icon: on ? "savef" : "save", pressed: on, onPress: onSave }],
      share: [{ key: "piece-share", label: VIEWER_COPY.share, icon: "share", onPress: () => void share(name, url) }],
      copyLink: [{ key: "piece-copy-link", label: PIECE_MENU_COPY.copyLink, icon: "link", onPress: () => copyLink(url) }],
    };
  };
}

/** The phone's first: the comments, in their sheet. */
export const commentPill = (onComment: (from: HTMLElement) => void): ViewerAction => ({ key: "piece-comment", label: STEP_WINDOW_COPY.comment, icon: "reply", onPress: onComment });
