/* CS-05: what the piece menu does on an OpenBuilds post's step. Comment is the post's Reply (the post gives it to the menu); the
   rest is what a reader of the post's build can do: copy the step's text, copy its link, suggest an edit (on the build page, where the
   comment box is), add it to a draft, save it, rebuild from it. A build that is only a draft's copy has no address or Save. */

import { pieceAddress, pieceHash } from "@/lib/build/addresses";
import { useMemo, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { PieceActionsProvider, type PieceActions } from "@/components/build/pieceActions";
import { useAuth } from "@/contexts/AuthContext";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { copyText } from "@/lib/connect/copyText";
import type { CardNode } from "@/lib/openbuilds/cardWork";
import type { PieceToCopy } from "@/lib/openbuilds/addPieceToDraft";

export interface PostPieceBuild {
  /** The published build the post is about; null for a draft's copy. */
  buildId: string | null;
  slug: string | null;
  nodes: readonly CardNode[];
  /** What Add to a draft copies for a step. */
  toCopy: (nodeId: string) => PieceToCopy | null;
}

/** CM-10: `report` and `hide` give the piece's menu Report this work and, for a moderator, Hide this work. */
export function PostPieceActions({ build, report, hide, children }: { build: PostPieceBuild; report?: () => void; hide?: () => void; children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn } = useAuth();
  const saved = useSavedPieces(build.buildId, build.buildId !== null);
  const value = useMemo<PieceActions>(() => {
    const slug = build.slug;
    const loginBack = () => navigate(`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
    return {
      ...(build.buildId ? { build: { id: build.buildId, slug } } : null),
      copy: (_size, piece) => {
        const text = build.nodes.find((node) => node.id === piece.id)?.text;
        if (text) void copyText(text);
      },
      suggest: slug ? (_size, piece) => navigate(pieceAddress(slug, { kind: "node", id: piece.id ?? "" }) ?? `/b2/${slug}`) : undefined,
      rebuild: slug ? (_size, piece) => { const to = `/rebuild/${slug}${pieceHash({ kind: "node", id: piece.id ?? "" })}`; navigate(isLoggedIn ? to : `/login?redirect=${encodeURIComponent(to)}`); } : undefined,
      save: build.buildId ? (saved ? { isSaved: (size, piece) => (size === "step" || size === "session") && saved.isSaved(size, (size === "step" ? piece.id : piece.key) ?? ""), toggle: (size, piece) => (size === "step" || size === "session") && saved.toggle(size, (size === "step" ? piece.id : piece.key) ?? "") } : null) : undefined,
      signIn: isLoggedIn ? undefined : loginBack,
      draft: (size, piece) => (size === "step" && piece.id ? build.toCopy(piece.id) : null),
      ...(report ? { report: () => report() } : null),
      ...(hide ? { hide: () => hide() } : null),
    };
  }, [build, saved, isLoggedIn, navigate, location.pathname, location.search, report, hide]);
  return <PieceActionsProvider value={value}>{children}</PieceActionsProvider>;
}
