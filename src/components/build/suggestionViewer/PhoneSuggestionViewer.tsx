// PhoneSuggestionViewer: the suggestion viewer below 768 (VW-02). The two versions in tabs, a sideways swipe between them, over the
// one block of every viewer. For the builder the decision stands in place of the pills. The replies come up in the sheet.

import { useState } from "react";

import { ConversationSheet } from "@/components/post/media/ConversationSheet";
import { PhoneFrame } from "@/components/post/media/PhoneFrame";
import { ViewerBlock } from "@/components/post/media/ViewerBlock";
import { BLOCK, SUGGESTION } from "@/components/post/media/viewerRecipe";
import { pieceHash } from "@/lib/build/addresses";

import { useDrawn } from "../stepViewer/PhoneStepViewer";
import { VersionsInTabs } from "./SuggestionVersions";
import type { SuggestionLayoutProps } from "./SuggestionViewer";
import { UseThisDecision } from "./UseThisBar";
import { contextOf, describeSuggestion, suggestionPills, whoOf } from "./describeSuggestion";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

export function PhoneSuggestionViewer({ build, items, index, onIndex, onClose, returnTo, title, place, stepHref, acts, decision, renderConversation }: SuggestionLayoutProps) {
  const [sheet, setSheet] = useState<HTMLElement | null>(null);
  const drawn = useDrawn(index);
  const now = items[index];
  return (
    <PhoneFrame
      count={items.length}
      index={index}
      onIndex={onIndex}
      onClose={onClose}
      returnTo={returnTo}
      grow="box"
      title={title}
      closeLabel={SUGGESTION_VIEWER_COPY.close}
      current={{ "data-viewer-item": "suggestion", "data-item-id": now.id }}
      over={
        sheet ? (
          <ConversationSheet title={title} focusBox={false} onClose={() => setSheet(null)} returnTo={sheet}>
            {renderConversation(now, { sheet: true })}
          </ConversationSheet>
        ) : null
      }
    >
      {() =>
        items.map((item, at) => {
          const live = at === index;
          if (!drawn(at)) return <section key={item.id} data-viewer-index={at} inert style={{ height: `${100 / items.length}%` }} />;
          const where = place(item);
          const act = acts(item);
          const href = stepHref(item);
          const choose = decision(item);
          return (
            <section
              key={item.id}
              aria-label={`${contextOf(item, where)}, ${whoOf(item).name}`}
              data-viewer-index={at}
              inert={!live}
              style={{ height: `${100 / items.length}%`, position: "relative", boxSizing: "border-box", paddingTop: BLOCK.itemTop, display: "flex", flexDirection: "column", overflow: "hidden" }}
            >
              <div style={{ flex: "1 1 0", minHeight: 0, display: "flex", padding: `0 ${SUGGESTION.phone.side}px` }}>
                <VersionsInTabs item={item} place={where} phone live={live} />
              </div>
              <ViewerBlock
                item={describeSuggestion(item, where, href && act.onOpenStep ? { href, onGo: act.onOpenStep } : null)}
                pills={suggestionPills(item, where, act, setSheet)}
                decision={choose ? <UseThisDecision {...choose} replies={item.replies.length} onReplies={setSheet} /> : undefined}
                box={{ build, parentId: item.id, label: SUGGESTION_VIEWER_COPY.replyTo(whoOf(item).at), back: pieceHash({ kind: "comment", id: item.id }) }}
                current={live}
              />
            </section>
          );
        })
      }
    </PhoneFrame>
  );
}
