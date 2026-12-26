// useSessionActions: what the session's own row does (RP-07 Part 4): Comment, Repost while reposts are live, Copy and Save, all for the
// whole session. One set, for the panel from 768 and the foot of the phone.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import type { ViewerAction } from "@/components/post/media/viewerItem";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import { useAuth } from "@/contexts/AuthContext";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { pieceAddress } from "@/lib/build/addresses";
import type { ReadSession } from "@/lib/build/readSession";
import { copyText } from "@/lib/connect/copyText";
import { DONE } from "@/lib/copy/copy";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { useLiveRepost } from "@/lib/reposts/live";
import { copyTextOf } from "@/pages/site/build/BuildSteps";

import type { StepViewerBuild } from "../stepViewer/stepViewerSource";
import { SESSION_VIEWER_COPY } from "./sessionViewerCopy";

export interface SessionActions {
  /** The panel's: its comment box is open under them, so there is no Comment. */
  panel: ViewerAction[];
  /** The phone's. */
  pills: (onComment: (from: HTMLElement) => void) => ViewerAction[];
}

export function useSessionActions(build: StepViewerBuild, session: ReadSession | undefined): SessionActions {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const { id, slug, published } = build;
  const key = session?.key ?? "";
  const thing = useMemo(() => ({ target: { kind: "session", buildId: id, sessionKey: key } as const, slug }), [id, key, slug]);
  const things = useMemo(() => (published && key ? [thing] : []), [published, key, thing]);
  const repost = useLiveRepost(useRepostActions(things)(thing.target));
  const saved = useSavedPieces(id, published);
  const counts = usePartCommentCounts(id, published).data;

  const copy: ViewerAction = {
    key: "session-copy",
    label: SESSION_VIEWER_COPY.copy,
    icon: "copy",
    onPress: () => void copyText((session?.steps ?? []).map(copyTextOf).filter(Boolean).join("\n\n")).then((done) => (done ? toast(DONE.copied) : toast.error(REPOST_COPY.copyFailed))),
  };
  if (!published || !session) return { panel: [copy], pills: () => [copy] };
  const on = saved?.isSaved("session", key) ?? false;
  const panel: ViewerAction[] = [
    ...(repost ? [{ key: "session-repost", label: repost.on ? REPOST_COPY.undo : REPOST_COPY.repost, icon: "repost", count: repost.count, noun: REPOST_COPY.noun, pressed: repost.on, onPress: repost.onPress } as const] : []),
    copy,
    {
      key: "session-save",
      label: on ? SESSION_VIEWER_COPY.unsave : SESSION_VIEWER_COPY.save,
      icon: on ? "savef" : "save",
      pressed: on,
      onPress: () => (saved ? saved.toggle("session", key) : isLoggedIn ? undefined : navigate(`/login?redirect=${encodeURIComponent(pieceAddress(slug, { kind: "session", id: key }) ?? "/")}`)),
    },
  ];
  return {
    panel,
    pills: (onComment) => [{ key: "session-comment", label: SESSION_VIEWER_COPY.comment(session.number), icon: "reply", count: counts?.session[key]?.comments ?? 0, noun: SESSION_VIEWER_COPY.noun, onPress: onComment }, ...panel],
  };
}
