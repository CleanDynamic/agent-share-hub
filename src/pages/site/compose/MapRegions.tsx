/* MS-09 — sessions and parts as frames the maker can open, frame again and outline. The pure sums are `mapRegions.ts`
   (`framePlan`) and `mapLayout.ts` (`openRegion`, `setExplanation`); this is the editor's side of them.

   OPEN FRAME. A selected region's bar holds Open frame; a shared tab ("Part B · S3 Draft and send") names both regions in
   its ··· menu, so either can be opened. The boxes stay exactly where they are; the message says so and offers Outline,
   so membership can stay visible as a line.

   FRAME. In "On the map", each part and session row has Frame and Outline. Frame wraps the boxes at once when they are
   one rectangle. When they aren't, the canvas draws the proposal in place of the layout (the same preview MS-07b made) with
   a bar: "Frame Session 2 by moving 1 box?", Frame and Cancel. Nothing is stored until Frame. A proposal that would break
   the build's order has no Frame button: the bar gives the reason. Pressing Frame on a framed region opens it.

   Every action here goes through `editor.apply`, so the order check, undo and the live region are the editor's. */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/brand/Button";
import { fitsOf } from "@/lib/build/mapGeometry";
import { drawnFrames, nodeById, openRegion, setExplanation, type MapLayout, type MapRegion } from "@/lib/build/mapLayout";
import { framePlan, keyOf, regionFor, type RegionFacts } from "@/lib/build/mapRegions";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

import { RecipeButton } from "./modalRecipes";
import type { MoreItem } from "./MapShaping";
import { text } from "./refinedStyles";
import type { MapEditor } from "./useMapEditor";

type Of = MapRegion["of"];

/** Every sentence frames, outlines and explanations say. */
export const MAP_REGIONS_COPY = {
  openFrame: "Open frame",
  openNamed: (name: string) => `Open ${name}'s frame`,
  opened: (name: string) => `${name}'s frame is open. Its boxes stay where they are.`,
  framed: (name: string) => `${name} framed.`,
  frame: "Frame",
  outline: "Outline",
  frameOf: (name: string) => `Frame ${name}`,
  outlineOf: (name: string) => `Outline ${name}`,
  outlined: (name: string) => `${name} outlined.`,
  outlineOff: (name: string) => `Outline of ${name} removed.`,
  proposal: (name: string, moved: number) => `Frame ${name} by moving ${moved === 1 ? "1 box" : `${moved} boxes`}?`,
  cancel: "Cancel",
  addExplanation: "Add explanation",
  editExplanation: "Edit explanation",
  explained: (name: string) => `Explanation of ${name} saved.`,
  explanationCleared: (name: string) => `Explanation of ${name} removed.`,
  notice: "Open frame notice",
  proposalBar: "Frame proposal",
};

interface Proposal {
  name: string;
  /** Null: the proposal can't be applied, and `reason` says why. */
  layout: MapLayout | null;
  moved: number;
  reason: string | null;
}

export interface RegionsInput {
  editor: MapEditor;
  /** Which session a tile is in, which part a session is in, and their names, for `framePlan`. */
  facts: RegionFacts;
  /** What the bar calls a region ("Session 3", "Part B"). */
  nameOf: (id: string) => string;
  announce: (message: string) => void;
  /** Move the focus to the canvas column, so the keys act on what was just selected. */
  focusCanvas: () => void;
}

export interface Regions {
  /** The selected frame's bar buttons: Open frame. */
  bar: ReactNode;
  /** The selected frame's ··· items. */
  more: MoreItem[];
  /** A selected region, or null. */
  region: string | null;
  /** The message after a frame opened, and the bar of a frame proposal. Over the canvas, under the toolbar. */
  banner: ReactNode;
  /** The frame whose explanation is a field now. */
  explaining: string | null;
  explain: (id: string, text: string | null) => void;
  /** Sources: a row's Frame and Outline. */
  rowOf: (of: Of) => { framed: boolean; outlined: boolean; onFrame: () => void; onOutline: () => void; select: () => boolean };
}

export function useRegions({ editor, facts, nameOf, announce, focusCanvas }: RegionsInput): Regions {
  const { layout, selected } = editor;
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [notice, setNotice] = useState<{ of: Of; text: string; layout: MapLayout } | null>(null);
  const [explaining, setExplaining] = useState<string | null>(null);

  const region = selected.length === 1 && nodeById(layout, selected[0])?.kind === "region" ? selected[0] : null;
  const selectionKey = selected.join("|");

  const leaveProposal = useCallback(() => {
    setProposal(null);
    editor.setPreview(null);
  }, [editor]);

  // Any change the proposal wasn't worked out on, or a new selection, ends it; so does the notice's layout changing.
  useEffect(() => {
    setProposal(null);
    setExplaining(null);
  }, [layout, selectionKey]);
  useEffect(() => {
    if (notice && notice.layout !== layout) setNotice(null);
  }, [layout, notice]);

  /* ── open ── */
  const open = (id: string) => {
    const node = nodeById(layout, id);
    if (node?.kind !== "region") return;
    const name = nameOf(id);
    const result = openRegion(layout, id);
    if (!editor.apply(result, MAP_REGIONS_COPY.opened(name)) || !result.ok) return;
    setNotice({ of: node.of, text: MAP_REGIONS_COPY.opened(name), layout: result.layout });
    focusCanvas();
  };

  /* ── outline ── */
  const outline = (of: Of) => {
    const key = keyOf(of);
    const name = "part" in of ? facts.partName(of.part) : facts.sessionName(of.session);
    const on = layout.outlines.includes(key);
    const outlines = on ? layout.outlines.filter((each) => each !== key) : [...layout.outlines, key];
    editor.apply({ ok: true, layout: { ...layout, outlines }, changed: [] }, on ? MAP_REGIONS_COPY.outlineOff(name) : MAP_REGIONS_COPY.outlined(name));
  };

  /* ── frame ── */
  const frame = (of: Of) => {
    const existing = regionFor(layout, of);
    if (existing) return open(existing.id);
    const name = "part" in of ? facts.partName(of.part) : facts.sessionName(of.session);
    const plan = framePlan(layout, of, facts, { fits: fitsOf });
    if (plan.kind === "now") return void editor.apply({ ok: true, layout: plan.layout, changed: [] }, MAP_REGIONS_COPY.framed(name));
    if (plan.kind === "refused") {
      editor.setPreview(null);
      setProposal({ name, layout: null, moved: 0, reason: plan.reason });
      return announce(plan.reason);
    }
    // The proposal is drawn in place only when it keeps the build's order; else the bar says why and offers no Frame.
    const checked = editor.check({ ok: true, layout: plan.layout, changed: [] });
    if ("reason" in checked) {
      editor.setPreview(null);
      setProposal({ name, layout: null, moved: plan.moved, reason: checked.reason });
      return announce(checked.reason);
    }
    editor.setPreview(plan.layout);
    setProposal({ name, layout: plan.layout, moved: plan.moved, reason: null });
    announce(MAP_REGIONS_COPY.proposal(name, plan.moved));
  };
  const accept = () => {
    if (!proposal?.layout) return;
    const { layout: next, name } = proposal;
    setProposal(null);
    editor.apply({ ok: true, layout: next, changed: [] }, MAP_REGIONS_COPY.framed(name));
  };

  // Escape puts a proposal away from wherever the focus is.
  useEffect(() => {
    if (!proposal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      leaveProposal();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [proposal, leaveProposal]);

  /* ── explanation ── */
  const explain = (id: string, value: string | null) => {
    setExplaining(null);
    if (value === null) return;
    const was = (nodeById(layout, id) as MapRegion | null)?.explanation ?? "";
    if (value === was) return;
    editor.apply(setExplanation(layout, id, value), value ? MAP_REGIONS_COPY.explained(nameOf(id)) : MAP_REGIONS_COPY.explanationCleared(nameOf(id)));
  };

  /* ── what the selected frame's bar and ··· hold ── */
  const frameOfSelected = useMemo(() => (region ? drawnFrames(layout).frames.find((each) => each.regions.some((one) => one.id === region)) : undefined), [layout, region]);
  const regions = region ? (frameOfSelected?.regions ?? [nodeById(layout, region) as MapRegion]) : [];
  const bar = region ? (
    <Button variant="ghost" size={28} fontSize={13} data-testid="map-open-frame" onClick={() => open(region)} style={{ padding: "0 8px", color: t.text }}>
      {MAP_REGIONS_COPY.openFrame}
    </Button>
  ) : null;
  const more: MoreItem[] = [];
  if (region) {
    // A shared tab names both regions, so either can be opened.
    if (regions.length > 1) {
      for (const each of regions) more.push({ key: `open-${each.id}`, label: MAP_REGIONS_COPY.openNamed(nameOf(each.id)), testId: "map-open-named", reason: null, onSelect: () => open(each.id) });
    }
    const target = regions.find((each) => each.explanation) ?? regions[regions.length - 1];
    more.push({
      key: "explanation",
      label: target.explanation ? MAP_REGIONS_COPY.editExplanation : MAP_REGIONS_COPY.addExplanation,
      testId: "map-edit-explanation",
      reason: null,
      onSelect: () => setExplaining(target.id),
    });
  }

  const banner =
    proposal || notice ? (
      <>
        {proposal ? (
          <div role="group" aria-label={MAP_REGIONS_COPY.proposalBar} data-testid="map-frame-proposal" style={BANNER}>
            <p style={{ ...text(textStep.meta, 400, t.text), margin: 0, flex: "1 1 0", minWidth: 0 }}>{proposal.reason ?? MAP_REGIONS_COPY.proposal(proposal.name, proposal.moved)}</p>
            {proposal.layout ? (
              <RecipeButton small data-testid="map-frame-accept" onClick={accept}>
                {MAP_REGIONS_COPY.frame}
              </RecipeButton>
            ) : null}
            <RecipeButton small data-testid="map-frame-cancel" onClick={leaveProposal}>
              {MAP_REGIONS_COPY.cancel}
            </RecipeButton>
          </div>
        ) : null}
        {notice && !proposal ? (
          <div role="group" aria-label={MAP_REGIONS_COPY.notice} data-testid="map-region-notice" style={BANNER}>
            <p style={{ ...text(textStep.meta, 400, t.text), margin: 0, flex: "1 1 0", minWidth: 0 }}>{notice.text}</p>
            <RecipeButton small data-testid="map-notice-outline" aria-pressed={layout.outlines.includes(keyOf(notice.of))} onClick={() => outline(notice.of)}>
              {MAP_REGIONS_COPY.outline}
            </RecipeButton>
          </div>
        ) : null}
      </>
    ) : null;

  const rowOf: Regions["rowOf"] = (of) => ({
    framed: regionFor(layout, of) !== null,
    outlined: layout.outlines.includes(keyOf(of)),
    onFrame: () => frame(of),
    onOutline: () => outline(of),
    select: () => {
      const found = regionFor(layout, of);
      if (!found) return false;
      editor.select(found.id);
      focusCanvas();
      return true;
    },
  });

  return { bar, more, region, banner, explaining, explain, rowOf };
}

const BANNER = { display: "flex", alignItems: "center", gap: 12, minWidth: 0 } as const;
