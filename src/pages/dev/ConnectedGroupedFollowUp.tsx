/* SW-03a: the six pieces SW-03 left over, on `?shot=everywhere&build=grouped`, after SW-03's places.

   - A suggestion on Step 1 that adds a dataset and takes out the screenshot, as posted (CS-09's marks).
   - Use this on it, with the screenshot's change left.
   - A rebuild draft in which Step 2.2 (the traceback) was moved into Step 1: Moved · From Step 2.2.
   - The attach picker, open at Step: each step, then its tiles indented.
   - The build page's Step 1 with comments on 1.1 and 1.3: "2 comments" in its foot.
   - `&link=g3`: Step 1.3's address at the window's width (900 for the picture): its window, "Back to Step 1". */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";

import { suggestionSnapshot, WorkTile } from "@/components/social/CommentWork";
import { PieceCountsProvider } from "@/components/social/pieceCounts";
import { groupedBuild, groupedTree } from "@/dev/fixtures/grouped";
import { flat, rebuildDraft } from "@/dev/fixtures/rebuildDraft";
import type { NodeTreatment } from "@/hooks/useRebuildDiff";
import { rebuildMarks } from "@/lib/build/rebuild";
import type { Build, BuildRecord, NodeTree } from "@/lib/build/types";
import { liveGroupOf, tileVersionsOf, versionsOf } from "@/lib/build/useThis";
import type { LabelledWork } from "@/lib/openbuilds";
import { emptyCounts } from "@/lib/social";
import { t } from "@/lib/theme/tokens";
import type { Making } from "@/lib/build/making";
import { buildPieceDirectory } from "@/pages/site/build/commentPieces";
import { StepsList } from "@/pages/site/build/BuildSteps";
import { UseThisPanel } from "@/pages/site/compose/UseThisPanel";
import { attachableKey } from "@/lib/openbuilds";
import { AttachPicker } from "@/pages/site/openbuilds/AttachPicker";

import { person, row } from "./ConnectedComments";
import { ComposerList, GROUPED_BUILD, Place, stepsViewOf } from "./ConnectedGrouped";

const none = () => undefined;
const attachOpen = (): boolean => typeof window === "undefined" || new URLSearchParams(window.location.search).get("attach") !== "closed";

/** Step 1, the screenshot taken out and a dataset added, as Kofi posted it. */
function useSuggestion(tree: NodeTree[], making: Making) {
  const view = useMemo(() => stepsViewOf(tree, making), [tree, making]);
  const directory = useMemo(() => buildPieceDirectory({ steps: view.steps, groups: view.groups ?? [], making, build: GROUPED_BUILD, files: view.map.files }), [view, making]);
  const live = directory.get({ kind: "step", id: "g1" });
  const snapshot = live
    ? suggestionSnapshot(live.snapshot, { kind: "suggestion", piece: { kind: "step", id: "g1" }, text: `${live.snapshot.payload.text ?? ""} Say which team each ticket goes to first.`, model: "", tool: "", added: [{ key: "dataset", type: "dataset", name: "labels.csv", text: "One team per ticket, from last month" }], takenOut: ["g4"] })
    : null;
  const comment = row("s1", { ...person("kofi", "Kofi"), buildId: GROUPED_BUILD.id, nodeId: "g1", workKind: "suggestion", snapshot: snapshot as unknown as Record<string, unknown>, body: "The screenshot is out of date; the labels say more." });
  return { directory, comment };
}

/** The picker's rows for the grouped draft, as `labelAttachable` names them. */
const pickerRows = (): LabelledWork[] => [
  { n: "g1", number: "1", label: "Step 1 · Prompt · Session 1 · Plan the ticket router", context: GROUPED_BUILD.title, partOf: null },
  { n: "g2", number: "1.1", label: "Step 1.1 · Dataset · tickets.csv", context: GROUPED_BUILD.title, partOf: "1" },
  { n: "g3", number: "1.2", label: "Step 1.2 · GitHub repository · owner/support-bot", context: GROUPED_BUILD.title, partOf: "1" },
  { n: "g8", number: "2", label: "Step 2 · Prompt · Session 2 · Fix the router", context: GROUPED_BUILD.title, partOf: null },
  { n: "g9", number: "2.1", label: "Step 2.1 · Code · Traceback", context: GROUPED_BUILD.title, partOf: "2" },
].map((entry) => ({ size: "step", origin: "draft", buildId: GROUPED_BUILD.id, buildTitle: GROUPED_BUILD.title, nodeId: entry.n, partKey: null, sessionKey: null, title: "", makerId: "me", handle: null, label: entry.label, context: entry.context, number: entry.number, partOf: entry.partOf }));

export function FollowUpPlaces({ phone, tree, making }: { phone: boolean; tree: NodeTree[]; making: Making }) {
  const { directory, comment } = useSuggestion(tree, making);
  const g1 = flat(tree).find((node) => node.id === "g1") as NodeTree;
  const tiles = useMemo(() => tileVersionsOf(comment, liveGroupOf(g1, tree, "1")), [comment, g1, tree]);
  const versions = useMemo(() => versionsOf(comment, g1), [comment, g1]);
  const draft = useMemo(rebuildDraft, []);
  const drafted = useMemo(() => groupedBuild(draft.tree), [draft]);
  const stepOne = useMemo(() => stepsViewOf(tree.filter((node) => ["g1", "g4", "g5"].includes(node.id)), { ...making, session_order: [making.session_order?.[0] ?? ""] } as Making), [tree, making]);
  const counts = useMemo(() => ({ ...emptyCounts(), node: { g1: { comments: 1, suggestions: 0 }, g3: { comments: 1, suggestions: 0 } } }), []);
  const client = useMemo(() => {
    const made = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity } } });
    made.setQueryData(attachableKey("me", "step", ""), pickerRows());
    return made;
  }, []);
  return (
    <>
      <Place name="Suggestion, adds a tile and takes one out">
        <WorkTile comment={comment} directory={directory} slug={GROUPED_BUILD.slug} phone={phone} />
      </Place>
      <Place name="Use this, one change left" wide>
        <UseThisPanel versions={versions} tiles={tiles} takes={{ g4: "leave" }} onTake={none} onUseTaken={none} place="Step 1" badge="1" who="kofi" phone={phone} onChoose={none} onClose={none} />
      </Place>
      <Place name="Rebuild draft, the composer's tiles with their marks" wide>
        <ComposerList steps={drafted.steps} groups={drafted.groups} making={drafted.making} phone={phone} selectedId={null} tree={draft.tree} rebuildMarks={draft.marks} />
      </Place>
      <Place name="Build page, a group's counts">
        <PieceCountsProvider counts={counts}>
          <StepsList view={stepOne} phone={phone} announce={none} />
        </PieceCountsProvider>
      </Place>
      <Place name="Attach picker, open at Step">
        <QueryClientProvider client={client}>
          {/* SW-03b P1: open from the start, unless `&attach=closed` (a full-page picture paints a phone's fixed sheet at the foot of its
              first screen, so the 390 pictures open it at the window's height instead). On a phone it is the bottom sheet. */}
          <div data-testid="attach-place" style={{ paddingTop: phone ? 0 : 380 }}>
            <AttachPicker userId="me" onPick={none} open={attachOpen()} size="step" />
          </div>
        </QueryClientProvider>
      </Place>
    </>
  );
}

/** `&link=g3`: the build page with Step 1.3's address, at the window's width. */
export function TileLinkShot({ phone, tree, making, id }: { phone: boolean; tree: NodeTree[]; making: Making; id: string }) {
  const view = useMemo(() => ({ ...stepsViewOf(tree, making), focus: { id, n: 1 } }), [tree, making, id]);
  return (
    <div data-testid="grouped-link" data-link={id}>
      <StepsList view={view} phone={phone} announce={none} />
    </div>
  );
}
