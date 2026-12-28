// OnlyRebuildViewer: the rebuild viewer from a count of one, where the page knows the build and not its rebuild (VW-08). It reads the
// list the build page reads. A count is an estimate: with none, or more than one, the press goes where its link goes.

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { listRebuilds } from "@/lib/build/rebuild";

import { BuildRebuildViewer } from "./BuildRebuildViewer";

export function OnlyRebuildViewer({ of, returnTo, onClose, onNone }: { of: string; returnTo: HTMLElement | null; onClose: () => void; onNone: () => void }) {
  const rebuilds = useQuery({ queryKey: ["build", "listRebuilds", of], queryFn: () => listRebuilds(of), staleTime: 60_000, refetchOnWindowFocus: false, retry: false });
  const only = rebuilds.data?.length === 1 ? rebuilds.data[0].slug : null;
  const none = !rebuilds.isPending && !only;
  useEffect(() => {
    if (none) onNone();
  }, [none, onNone]);
  return only ? <BuildRebuildViewer slug={only} returnTo={returnTo} onClose={onClose} onNone={onNone} /> : null;
}

export default OnlyRebuildViewer;
