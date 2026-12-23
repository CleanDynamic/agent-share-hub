/* CA-13 P9 — /b2/:slug/compare/:otherSlug: the container. Reads both builds by slug, refuses a pair that does not share a root in the
   rebuild tree, and hands the view the matched steps, the totals and the difference in words. No Supabase call in this file. */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/brand/Button";
import { useAuth } from "@/contexts/AuthContext";
import { useCrumbTitle } from "@/components/shell/useBreadcrumb";
import { differenceSentence, matchSteps, shareRoot, totalsOf, totalsRows, type CompareSide } from "@/lib/build/compare";
import { stepUseId } from "@/lib/build/stepUse";
import { buildSteps, sessionGroups } from "@/lib/build/graph";
import { getBuildBySlug, type BuildRecord } from "@/lib/build";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf } from "@/lib/build/making";
import { asMaking } from "@/pages/site/build/buildModel";
import { modelLabel } from "@/lib/models/registry";

import { RebuildViewNotice, RebuildViewSkeleton, RebuildViewState } from "@/pages/site/rebuild/RebuildView";

import { CompareView } from "./CompareView";

const STALE_TIME = 300_000;

/** The build as a side: its steps, its sessions and the models they used. */
export function sideOf(record: BuildRecord): CompareSide {
  const steps = buildSteps(record.tree);
  const making = asMaking(record.build.making);
  const groups = sessionGroups(steps, making.sessions, making.session_tools ?? {}, sessionsMetaOf(record.build.making), sessionOrderOf(record.build.making), storedWorkstreamsOf(record.build.making));
  const models = [...groups.map((group) => group.model), ...steps.map((step) => step.model)].filter((name): name is string => Boolean(name)).map((name) => modelLabel(name) || name);
  return { title: (record.build.title ?? "").trim() || "Untitled build", steps, groups, models };
}

export function ComparePage() {
  const { slug = "", otherSlug = "" } = useParams<{ slug: string; otherSlug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const mine = useQuery<BuildRecord | null>({ queryKey: ["build", "getBuildBySlug", slug], queryFn: () => getBuildBySlug(slug), enabled: Boolean(slug), staleTime: STALE_TIME, refetchOnWindowFocus: false });
  const theirs = useQuery<BuildRecord | null>({ queryKey: ["build", "getBuildBySlug", otherSlug], queryFn: () => getBuildBySlug(otherSlug), enabled: Boolean(otherSlug), staleTime: STALE_TIME, refetchOnWindowFocus: false });
  useCrumbTitle(mine.data ? "Compare" : mine.isPending ? null : "Not found");

  const view = useMemo(() => {
    if (!mine.data || !theirs.data) return null;
    const a = sideOf(mine.data);
    const b = sideOf(theirs.data);
    const ta = totalsOf(a);
    const tb = totalsOf(b);
    return { a, b, rows: matchSteps(a.steps, b.steps), totals: totalsRows(ta, tb), sentence: differenceSentence(ta, tb) };
  }, [mine.data, theirs.data]);

  if ((mine.isPending && Boolean(slug)) || (theirs.isPending && Boolean(otherSlug))) return <RebuildViewSkeleton title="Compare" label="Loading the two builds" />;
  /* G4, G7: failed if either read failed; not found only when the server answered that one of them is not there. */
  if (mine.isError || theirs.isError || !mine.data || !theirs.data) {
    return <RebuildViewState title="Compare" read={[mine, theirs]} thing="this comparison" region="The comparison" missing={([a, b]) => a === null || b === null} />;
  }
  if (!shareRoot(mine.data.build, theirs.data.build)) {
    return <RebuildViewNotice line="These two are not builds of the same thing." detail="Compare is only offered for builds in the same family of rebuilds." action={<Link to={`/b2/${slug}`}><Button variant="secondary" size={36} fontSize={13}>Back to the build</Button></Link>} />;
  }
  if (!view) return null;
  /* CN-12: Use this puts the other build's step in place of the reader's matching one, through the composer's own panel. */
  const builds = { a: mine.data.build, b: theirs.data.build };
  const onUse = (side: "a" | "b", row: { a: { id: string } | null; b: { id: string } | null }) => {
    const own = side === "a" ? "b" : "a";
    const [taken, into] = [row[side], row[own]];
    if (!taken || !into || !user || builds[own].creator_id !== user.id) return null;
    return () => navigate(`/compose/${builds[own].id}?use=${encodeURIComponent(stepUseId(into.id, taken.id))}`);
  };
  return (
    <CompareView
      a={{ title: view.a.title, to: `/b2/${slug}`, buildId: builds.a.id }}
      b={{ title: view.b.title, to: `/b2/${otherSlug}`, buildId: builds.b.id }}
      rows={view.rows}
      totals={view.totals}
      sentence={view.sentence}
      onUse={onUse}
    />
  );
}

export default ComparePage;
