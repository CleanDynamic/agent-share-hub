// DesktopSuggestionViewer: the suggestion viewer from 768 (VW-02). The two versions side by side in the middle of the stage, the Use
// this bar under them for the builder, and the panel of every viewer. Under 1024 the stage has no room for two columns, so they stand
// in the phone's tabs.

import type { CSSProperties } from "react";

import { DesktopFrame } from "@/components/post/media/DesktopFrame";
import { viewerCounter } from "@/components/post/media/viewerCopy";
import { ViewerPanel } from "@/components/post/media/ViewerPanel";
import { SUGGESTION } from "@/components/post/media/viewerRecipe";
import { BETWEEN, useMinWidth } from "@/components/shell/useMinWidth";

import { VersionsBeside, VersionsInTabs } from "./SuggestionVersions";
import type { SuggestionLayoutProps } from "./SuggestionViewer";
import { UseThisBar } from "./UseThisBar";
import { describeSuggestion, suggestionActions } from "./describeSuggestion";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

const D = SUGGESTION.desktop;
const STAGE: CSSProperties = { position: "absolute", inset: `${D.stageEnd}px ${D.stageSide}px`, display: "flex", alignItems: "center", justifyContent: "center" };

export function DesktopSuggestionViewer({ items, index, onIndex, onClose, returnTo, title, place, acts, decision, renderConversation, registerClose }: SuggestionLayoutProps & { registerClose: (close: (() => void) | null) => void }) {
  const beside = useMinWidth(BETWEEN.stack);
  const now = items[index];
  return (
    <DesktopFrame
      count={items.length}
      index={index}
      onIndex={onIndex}
      onClose={onClose}
      registerClose={registerClose}
      returnTo={returnTo}
      grow="box"
      title={title}
      labels={SUGGESTION_VIEWER_COPY}
      counter={viewerCounter(index, items.length)}
      current={{ "data-viewer-item": "suggestion", "data-item-id": now.id }}
      renderSlide={(at) => {
        const item = items[at];
        const live = at === index;
        const choose = decision(item);
        const bar = choose ? <UseThisBar {...choose} /> : null;
        return (
          <div style={STAGE}>
            {beside ? (
              <VersionsBeside key={item.id} item={item} live={live}>
                {bar}
              </VersionsBeside>
            ) : (
              <VersionsInTabs key={item.id} item={item} place={place(item)} phone={false} live={live}>
                {bar}
              </VersionsInTabs>
            )}
          </div>
        );
      }}
    >
      <ViewerPanel index={index} count={items.length} describe={(at) => describeSuggestion(items[at], place(items[at]))} actions={suggestionActions(place(now), acts(now))} conversation={renderConversation(now, { sheet: false })} />
    </DesktopFrame>
  );
}
