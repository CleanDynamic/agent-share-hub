// BP-01: Save and Share on a build, written once. The engagement row's Save and Share and the build page's
// Save and Share pills both call this hook, so a save, its "Saved." toast with Add to a collection, the share
// sheet and the copied link behave the same wherever they are pressed.

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { updateEngagement } from "@/hooks/useEngagement";
import { LIBRARY_SAVED_KEY, requestAddToCollection } from "@/components/library/addToCollection";
import { copyToClipboard } from "@/lib/deepLink";
import { finishAfterSignIn, useFinishAction } from "@/lib/auth/finishAction";
import { isPermissionError } from "@/lib/errors/permission";
import { SocialError, saveBuild, unsaveBuild } from "@/lib/social";
import { siteUrl } from "@/lib/site";

export interface SaveAndShareBuild {
  id: string;
  slug: string;
  title: string;
}

export function useSaveAndShare(build: SaveAndShareBuild, saved: boolean) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  /** What Save shows ahead of the database: set on a press, cleared when the list's own answer changes or the write fails. */
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setOptimistic(null), [saved]);
  const shownSaved = optimistic ?? saved;

  const signIn = () => {
    const here = `${location.pathname}${location.search}${location.hash}`;
    navigate(`/login?redirect=${encodeURIComponent(here)}`);
  };

  /** A refused write: back to sign-in on a 401, otherwise say so. */
  const refused = (error: unknown) => {
    if (error instanceof SocialError && error.status === 401) {
      signIn();
      return;
    }
    toast(isPermissionError(error) ? "You don't have access to this." : "Something went wrong.");
  };

  const toggleSave = async (to?: boolean) => {
    if (!isLoggedIn) {
      finishAfterSignIn("save", build.id);
      return signIn();
    }
    if (busy) return;
    const next = to ?? !shownSaved;
    setBusy(true);
    setOptimistic(next);
    try {
      await (next ? saveBuild(build.id) : unsaveBuild(build.id));
      updateEngagement(queryClient, build.id, { saved: next });
      void queryClient.invalidateQueries({ queryKey: [LIBRARY_SAVED_KEY] });
      // RC-P18: one text action, the next step a saver is most likely to take.
      if (next) {
        toast("Saved.", {
          action: { label: "Add to a collection", onClick: () => requestAddToCollection(build.id) },
        });
      }
    } catch (error) {
      setOptimistic(null);
      refused(error);
    } finally {
      setBusy(false);
    }
  };

  // CN-12: a Save pressed signed out is finished after signing in.
  useFinishAction("save", build.id, isLoggedIn, () => void toggleSave(true));

  const share = async () => {
    const url = siteUrl(`/b2/${build.slug}`);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: build.title, url });
        return;
      } catch (error) {
        // The reader closed the share sheet: nothing to say.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const copied = await copyToClipboard(url);
    toast(copied ? "Link copied" : "The link could not be copied.");
  };

  return { saved: shownSaved, busy, toggleSave, share, signIn, refused };
}
