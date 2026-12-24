// useViewerActions: the build's actions in the picture viewer, one set for both layouts (PV-02, shared by PV-04).
//
// Each goes through the hook the build page uses: Like through `useBuildLike`, Save and Share through `useSaveAndShare`, Rebuild
// to `/rebuild/<slug>` (or sign-in first), as the head's Rebuild does.

import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useBuildLike } from "@/components/social/useBuildLike";
import { useSaveAndShare } from "@/components/social/useSaveAndShare";
import { useAuth } from "@/contexts/AuthContext";

import type { ViewerBuildValue } from "./MediaViewer";
import { VIEWER_COPY } from "./viewerCopy";
import type { ViewerAction } from "./viewerItem";
import type { BuildViewerRequest } from "./viewerRequest";

/** What each item needs of the build's actions: one set for the whole viewer, so a press is the same on every item. */
export interface ViewerActions {
  commentCount: number | null;
  rebuildCount: number;
  likes: number | null;
  liked: boolean;
  saved: boolean;
  /** True when the reader may comment; false after sending them to sign in. */
  onComment: () => boolean;
  onRebuild: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
}

/** The build's actions, live; null where the build gives the viewer no engagement. */
export function useViewerActions(request: BuildViewerRequest, build: ViewerBuildValue | null): ViewerActions | null {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const live = build?.engagement ?? null;
  const own = { id: request.build?.id ?? "", slug: request.build?.slug ?? "", title: request.build?.title ?? "" };
  const saveShare = useSaveAndShare(own, live?.saved ?? false);
  const like = useBuildLike(own, live?.counts ?? null, live?.liked ?? false, saveShare.signIn, saveShare.refused);
  return useMemo<ViewerActions | null>(
    () =>
      live && request.build
        ? {
            commentCount: live.counts?.comments ?? null,
            rebuildCount: build?.rebuildCount ?? 0,
            likes: like.likes,
            liked: like.liked,
            saved: saveShare.saved,
            onComment: () => {
              if (!isLoggedIn) {
                saveShare.signIn();
                return false;
              }
              return true;
            },
            onRebuild: () => navigate(isLoggedIn ? `/rebuild/${own.slug}` : `/login?redirect=${encodeURIComponent(`/rebuild/${own.slug}`)}`),
            onLike: () => void like.toggleLike(),
            onSave: () => void saveShare.toggleSave(),
            onShare: () => void saveShare.share(),
          }
        : null,
    // The hooks' own functions change each render; what they show is what this depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live, build?.rebuildCount, like.likes, like.liked, saveShare.saved, isLoggedIn, own.slug, location.key],
  );
}

const N = VIEWER_COPY.nouns;
const rebuild = (actions: ViewerActions): ViewerAction => ({ key: "viewer-rebuild", label: VIEWER_COPY.rebuild, icon: "rebuild", count: actions.rebuildCount, noun: N.rebuild, onPress: actions.onRebuild });
const like = (actions: ViewerActions): ViewerAction => ({ key: "viewer-like", label: actions.liked ? VIEWER_COPY.unlike : VIEWER_COPY.like, icon: actions.liked ? "heartf" : "heart", count: actions.likes, noun: N.like, pressed: actions.liked, onPress: actions.onLike });
const save = (actions: ViewerActions): ViewerAction => ({ key: "viewer-save", label: actions.saved ? VIEWER_COPY.unsave : VIEWER_COPY.save, icon: actions.saved ? "savef" : "save", pressed: actions.saved, onPress: actions.onSave });

/** The panel's four: no Comment, because the comments are right under them. */
export const buildPanelActions = (actions: ViewerActions | null): ViewerAction[] => (actions ? [rebuild(actions), like(actions), save(actions), { key: "viewer-share", label: VIEWER_COPY.share, icon: "share", onPress: actions.onShare }] : []);
/** The phone's four. */
export const buildPills = (actions: ViewerActions | null, onComment: (from: HTMLElement) => void): ViewerAction[] =>
  actions ? [{ key: "viewer-comment", label: VIEWER_COPY.comment, icon: "reply", count: actions.commentCount, noun: N.comment, onPress: onComment }, rebuild(actions), like(actions), save(actions)] : [];
