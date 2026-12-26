// useSessionActions: what the session's own row does (RP-07 Part 4): Comment, Repost while reposts are live, Copy and Save, all for the
// whole session. One set, for the panel from 768 and the foot of the phone. RP-08: and what stands under each of its steps.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import type { ViewerAction } from "@/components/post/media/viewerItem";
import type { RepostThing } from "@/components/reposts/repostsContext";
import { useRepostActions } from "@/components/reposts/useRepostActions";
import { useAuth } from "@/contexts/AuthContext";
import { usePartCommentCounts } from "@/hooks/useBuildComments";
import { useSavedPieces } from "@/hooks/useSavedPieces";
import { pieceAddress } from "@/lib/build/addresses";
import type { ReadSession } from "@/lib/build/readSession";
import { copyText } from "@/lib/connect/copyText";
import { DONE } from "@/lib/copy/copy";
import { REPOST_COPY } from "@/lib/reposts/copy";
import { useRepostsLive } from "@/lib/reposts/live";
import { copyTextOf } from "@/pages/site/build/BuildSteps";

import type { StepViewerBuild } from "../stepViewer/stepViewerSource";
import { SESSION_VIEWER_COPY } from "./sessionViewerCopy";
import type { StepFeet } from "./StepFoot";

export interface SessionActions {
  /** The panel's: its comment box is open under them, so there is no Comment. */
  panel: ViewerAction[];
  /** The phone's. */
  pills: (onComment: (from: HTMLElement) => void) => ViewerAction[];
  /** One step's: how many comments, and its Repost. Null for a build only its builder can read. */
  steps: Pick<StepFeet, "comments" | "repost"> | null;
}

const NONE: readonly RepostThing[] = [];

export function useSessionActions(build: StepViewerBuild, session: ReadSession | undefined): SessionActions {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const { id, slug, published } = build;
  const key = session?.key ?? "";
  const target = useMemo(() => ({ kind: "session", buildId: id, sessionKey: key }) as const, [id, key]);
  const steps = session?.steps;
  const things = useMemo(() => (published && steps ? [{ target, slug }, ...steps.map((entry) => ({ target: { kind: "step", buildId: id, nodeId: entry.step.id } as const, slug }))] : NONE), [published, steps, target, id, slug]);
  const live = useRepostsLive();
  const actionOf = useRepostActions(things);
  const repost = live ? actionOf(target) : undefined;
  const saved = useSavedPieces(id, published);
  const counts = usePartCommentCounts(id, published).data;
  const under = useMemo<SessionActions["steps"]>(
    () => (published ? { comments: (step) => counts?.node[step]?.comments ?? 0, repost: (step) => (live ? actionOf({ kind: "step", buildId: id, nodeId: step }) : undefined) } : null),
    [published, counts, live, actionOf, id],
  );

  const copy: ViewerAction = {
    key: "session-copy",
    label: SESSION_VIEWER_COPY.copy,
    icon: "copy",
    onPress: () => void copyText((session?.steps ?? []).map(copyTextOf).filter(Boolean).join("\n\n")).then((done) => (done ? toast(DONE.copied) : toast.error(REPOST_COPY.copyFailed))),
  };
  if (!published || !session) return { panel: [copy], pills: () => [copy], steps: null };
  const name = REPOST_COPY.session(session.number);
  const on = saved?.isSaved("session", key) ?? false;
  const panel: ViewerAction[] = [
    ...(repost ? [{ key: "session-repost", label: repost.on ? REPOST_COPY.undoOf(name) : REPOST_COPY.repostOf(name), icon: "repost", count: repost.count, noun: REPOST_COPY.noun, pressed: repost.on, onPress: repost.onPress } as const] : []),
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
    steps: under,
  };
}
