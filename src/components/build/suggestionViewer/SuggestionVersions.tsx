// SuggestionVersions: the step in its two versions, Current and Suggested, each marked against the step as it was when it was
// suggested (VW-02). Side by side on the desktop, each under its name; in tabs with a sideways swipe on the phone and in a stage too
// narrow for two, opening on Suggested. The words' box is the step viewer's: the notepad fill and edge.
// A version is as tall as its words, up to the room there is, and scrolls inside past that. The tabs are `VersionTabs`.

import type { CSSProperties, ReactNode } from "react";

import { MarkedText, kindWord } from "@/components/build/pieceParts";
import { PICTURE_INK } from "@/components/post/media/shade";
import { STEP, SUGGESTION } from "@/components/post/media/viewerRecipe";
import { GroupChangeMarks } from "@/components/social/GroupEditor";
import type { StepVersion, SuggestionItem } from "@/lib/build/suggestionViewer";
import { USE_THIS_COPY } from "@/lib/build/useThis";
import { WORK_COPY } from "@/lib/social/work";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { NumberBadge, QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import { VersionTabs } from "../pieceViewer/VersionTabs";
import { useOverflow } from "../stepViewer/StepCard";
import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

const S = SUGGESTION;
const F = STEP.frame;

export type VersionName = "current" | "suggested";
const NAMES: readonly [VersionName, VersionName] = ["current", "suggested"];
const WORD: Record<VersionName, string> = { current: USE_THIS_COPY.current, suggested: USE_THIS_COPY.column.suggestion };

/** Where the step is: "6", "Step 6". */
export interface VersionPlace {
  badge: string | null;
  name: string;
}

/** One version's card. `head`: the step's own line, where no name stands over the card. */
function VersionCard({ item, name, phone, head, live, maxHeight }: { item: SuggestionItem; name: VersionName; phone: boolean; head?: VersionPlace; live: boolean; maxHeight?: number | string }) {
  const size = phone ? S.phone : S.desktop;
  const version: StepVersion | null = item[name];
  const { el, over, end, read } = useOverflow();
  const fade = over && !end ? `linear-gradient(to bottom, black calc(100% - ${STEP.cardFade}px), transparent)` : undefined;
  const words: CSSProperties = { fontFamily: FIGTREE, fontSize: size.textSize, lineHeight: `${size.textLine}px` };
  return (
    <div
      {...(name === "suggested" ? { "data-viewer-media": "" } : null)}
      data-version-card=""
      style={{ display: "flex", flexDirection: "column", gap: S.phone.gap, boxSizing: "border-box", width: "100%", minHeight: 0, maxHeight, flex: "1 1 auto", padding: size.padding, borderRadius: S.radius, background: t.surface, color: t.text, overflow: "hidden" }}
    >
      {head ? (
        <div data-viewer-rest="" style={{ display: "flex", alignItems: "center", gap: S.desktop.nameGap, flexShrink: 0, minWidth: 0, fontFamily: FIGTREE, fontSize: S.name.size, lineHeight: `${S.name.line}px`, color: t.label }}>
          {head.badge ? <NumberBadge>{head.badge}</NumberBadge> : null}
          <span>{version ? `${head.name} · ${kindWord(version.type)}` : head.name}</span>
        </div>
      ) : null}
      <div
        ref={el}
        data-viewer-rest=""
        data-viewer-scroll="edge"
        {...(live ? { "data-viewer-item-scroll": "" } : null)}
        tabIndex={over && live ? 0 : undefined}
        role={over && live ? "group" : undefined}
        aria-label={over && live ? WORD[name] : undefined}
        onScroll={read}
        style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: S.phone.gap, touchAction: over ? "pan-y" : "none", outlineOffset: 2, maskImage: fade, WebkitMaskImage: fade }}
      >
        {version && version.words.length > 0 ? (
          <div data-version-words="" style={{ flexShrink: 0, boxSizing: "border-box", padding: `${S.boxPaddingY}px ${S.boxPaddingX}px`, borderRadius: F.radius, background: t.notepad, boxShadow: `inset 0 0 0 ${F.rule}px ${t.notepadEdge}` }}>
            <MarkedText words={version.words} style={words} />
          </div>
        ) : null}
        {!version ? <p style={{ ...QUIET_LINE, flexShrink: 0 }}>{WORK_COPY.gone}</p> : null}
        {version?.facts && version.facts.length > 0 ? (
          <div data-version-facts="" style={{ flexShrink: 0 }}>
            <MarkedText words={version.facts} style={{ ...words, color: t.text2 }} />
          </div>
        ) : null}
        {name === "suggested" && item.tiles.length > 0 ? <GroupChangeMarks changes={item.tiles} snapshot={item.snapshot} /> : null}
      </div>
    </div>
  );
}

/** The desktop's two columns, with what the builder can do under them. */
export function VersionsBeside({ item, live, children }: { item: SuggestionItem; live: boolean; children?: ReactNode }) {
  const D = S.desktop;
  return (
    <div data-versions-stage="" style={{ width: "100%", maxWidth: 2 * D.columnMax + D.columnGap, maxHeight: "100%", minHeight: 0, display: "flex", flexDirection: "column", gap: D.groupGap }}>
      <div role="group" aria-label={SUGGESTION_VIEWER_COPY.versions} style={{ flex: "0 1 auto", minHeight: 0, display: "flex", gap: D.columnGap }}>
        {NAMES.map((name) => (
          <section key={name} data-version={name} aria-label={WORD[name]} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: D.nameGap }}>
            <h3 data-viewer-rest="" style={{ margin: 0, flexShrink: 0, fontFamily: DM_MONO, fontWeight: 400, fontSize: S.name.size, lineHeight: `${S.name.line}px`, color: PICTURE_INK, opacity: 0.64 }}>{WORD[name]}</h3>
            <VersionCard item={item} name={name} phone={false} live={live} />
          </section>
        ))}
      </div>
      {children}
    </div>
  );
}

/** The two versions in tabs, opening on Suggested. */
export function VersionsInTabs({ item, place, phone, live, children }: { item: SuggestionItem; place: VersionPlace; phone: boolean; live: boolean; children?: ReactNode }) {
  return (
    <VersionTabs names={NAMES} words={WORD} label={SUGGESTION_VIEWER_COPY.versions} phone={phone} live={live} card={(name, how) => <VersionCard item={item} name={name} phone={phone} head={place} {...how} />}>
      {children}
    </VersionTabs>
  );
}
