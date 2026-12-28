// useOpensRebuild: a link to a rebuild whose press opens the rebuild viewer (VW-06, VW-08). It stays a link: a press with a modifier, a
// middle press and a copy are the browser's, and a rebuild with nothing to walk is followed to where the link goes.

import { Suspense, lazy, useCallback, useState, type MouseEvent, type ReactNode } from "react";

import { useGo } from "@/lib/routing/go";
import { useNavigate } from "react-router-dom";

const BuildRebuildViewer = lazy(() => import("./BuildRebuildViewer"));

export interface OpensRebuild {
  onClick: (event: MouseEvent<HTMLElement>) => void;
  /** The viewer, once it is pressed. Drawn beside the link, never in it. */
  viewer: ReactNode;
}

/** `slug`: the rebuild's. Null: nothing opens and the link is a link. `to`: where the link goes. */
export function useOpensRebuild(slug: string | null | undefined, to: string): OpensRebuild {
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const go = useGo();
  const navigate = useNavigate();
  const close = useCallback(() => setFrom(null), []);
  const follow = useCallback(() => {
    setFrom(null);
    if (go) go(to);
    else navigate(to);
  }, [go, navigate, to]);
  return {
    onClick: (event) => {
      if (!slug || event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      setFrom(event.currentTarget);
    },
    viewer:
      slug && from ? (
        <Suspense fallback={null}>
          <BuildRebuildViewer slug={slug} returnTo={from} onClose={close} onNone={follow} />
        </Suspense>
      ) : null,
  };
}
