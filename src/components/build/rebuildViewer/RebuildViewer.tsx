// RebuildViewer: what a rebuild changed, full screen, one changed step at a time (VW-06). The items are `rebuildReadingOf`'s. The whole of
// both builds, unchanged steps and all, stays the Compare page's.
//
// It is the rebuild's: its title, its builder's note, its Save and Share, and its comments.

import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { buildPanelActions, buildPills } from "@/components/post/media/useViewerActions";
import { metaLine } from "@/components/post/media/viewerCopy";
import type { ViewerAction } from "@/components/post/media/viewerItem";
import { REBUILD, SUGGESTION } from "@/components/post/media/viewerRecipe";
import type { PieceDirectory } from "@/components/social/pieces";
import type { RebuildReading } from "@/lib/build/rebuildItems";
import type { BuildRecord } from "@/lib/build/types";
import { dayOf } from "@/lib/reposts/ownWork";

import { PieceViewer } from "../pieceViewer/PieceViewer";
import { useBuildActs } from "../pieceViewer/useBuildActs";
import type { StepViewerSource } from "../stepViewer/stepViewerSource";
import { RebuildStage } from "./RebuildStage";
import { REBUILD_VIEWER_COPY as COPY } from "./rebuildViewerCopy";

export interface RebuildViewerProps {
  source: BuildRecord;
  rebuild: BuildRecord;
  /** The rebuild's changes: at least one item. */
  reading: RebuildReading;
  pieces: PieceDirectory | null;
  returnTo: HTMLElement | null;
  onClose: () => void;
}

const NO_STEP = () => null;
const ROOM = { side: REBUILD.stageSide, end: SUGGESTION.desktop.stageEnd };
const trimmed = (value: string | null | undefined): string | null => value?.trim() || null;

export function RebuildViewer({ source, rebuild, reading, pieces, returnTo, onClose }: RebuildViewerProps) {
  const { items, lines, steps } = reading;
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const { build, maker } = rebuild;
  const title = trimmed(build.title) ?? COPY.untitled;
  /* The credit as the rebuild froze it, so the original's builder keeps it whatever their build says now. */
  const handle = trimmed(build.source_handle_at_fork) ?? trimmed(source.maker?.username);
  const about: StepViewerSource["build"] = { id: build.id, slug: build.slug, title: build.title, builderId: build.creator_id, published: build.status !== "draft", rebuildCount: build.rebuild_count ?? 0 };
  const acts = useBuildActs({ build: about }, returnTo);
  const sourceHref = `/b2/${source.build.slug}`;
  const open: ViewerAction = { key: "rebuild-open", label: COPY.open, icon: "expand", onPress: () => navigate(`/b2/${build.slug}`) };
  const compare: ViewerAction = { key: "rebuild-compare", label: COPY.compare, icon: "compare", onPress: () => navigate(`${sourceHref}/compare/${build.slug}`) };
  const only = (list: readonly ViewerAction[], key: string) => list.filter((action) => action.key === key);
  const panel = buildPanelActions(acts);
  const note = trimmed(build.rebuild_note);
  return (
    <PieceViewer
      source={{ build: about, pieces }}
      name="rebuild"
      ids={items.map((item) => item.id)}
      index={index}
      onIndex={setIndex}
      onClose={onClose}
      returnTo={returnTo}
      title={title}
      labels={COPY}
      commentLabel={COPY.comment}
      describe={(at) => ({
        context: { words: COPY.from(handle, trimmed(build.source_title_at_fork) ?? trimmed(source.build.title)), to: { href: sourceHref, onGo: () => navigate(sourceHref) } },
        title,
        meta: metaLine([trimmed(maker?.displayName) ?? (maker?.username ? `@${maker.username}` : null), build.published_at ? dayOf(build.published_at) : null, COPY.changed(steps.changed, steps.of)]),
        story: {
          text: note ? <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note}</p> : undefined,
          list: lines.map((line) => ({ key: line.key, badge: line.number, words: line.words, current: line.at === at, onPress: line.at === null ? undefined : () => setIndex(line.at as number) })),
        },
      })}
      stepOf={NO_STEP}
      panelActions={[open, compare, ...only(panel, "viewer-save"), ...only(panel, "viewer-share")]}
      pills={(_at, onComment) => {
        const pills = buildPills(acts, onComment);
        return [...only(pills, "viewer-comment"), open, compare, ...only(pills, "viewer-save")];
      }}
      roomOf={() => ({ ...ROOM, phoneSide: SUGGESTION.phone.side })}
      stage={(at, how) => <RebuildStage key={items[at].id} {...how} item={items[at]} by={{ original: handle, rebuild: trimmed(maker?.username) }} />}
    />
  );
}

export default RebuildViewer;
