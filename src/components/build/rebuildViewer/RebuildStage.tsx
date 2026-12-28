// RebuildStage: a step in the original and in the rebuild, each marked against the other (VW-06). Side by side on the desktop, each
// under its name and builder; in tabs with a sideways swipe on the phone and in a stage too narrow for two, opening on Rebuild.

import type { CSSProperties } from "react";

import { treatmentWords } from "@/components/compose/rebuildTreatment";
import { MarkedText } from "@/components/build/pieceParts";
import { PICTURE_INK } from "@/components/post/media/shade";
import { REBUILD, STEP, SUGGESTION } from "@/components/post/media/viewerRecipe";
import { BETWEEN, useMinWidth } from "@/components/shell/useMinWidth";
import type { RebuildItem } from "@/lib/build/rebuildItems";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";
import { QUIET_LINE } from "@/pages/site/compose/tileRecipes";

import type { StageHow } from "../pieceViewer/PieceViewer";
import { VersionTabs } from "../pieceViewer/VersionTabs";
import { useOverflow } from "../stepViewer/StepCard";
import { REBUILD_VIEWER_COPY as COPY } from "./rebuildViewerCopy";

type Name = "original" | "rebuild";
const NAMES: readonly [Name, Name] = ["original", "rebuild"];
const WORDS: Record<Name, string> = { original: COPY.original, rebuild: COPY.rebuild };
const F = STEP.frame;
const NAME = SUGGESTION.name;

function VersionCard({ item, name, phone, live, maxHeight }: { item: RebuildItem; name: Name; phone: boolean; live: boolean; maxHeight?: number }) {
  const size = phone ? REBUILD.phone : REBUILD.desktop;
  const version = item[name];
  const { el, over, end, read } = useOverflow();
  const fade = over && !end ? `linear-gradient(to bottom, black calc(100% - ${STEP.cardFade}px), transparent)` : undefined;
  const words: CSSProperties = { fontFamily: FIGTREE, fontSize: size.textSize, lineHeight: `${size.textLine}px` };
  const quiet = (line: string) => <p style={{ ...QUIET_LINE, flexShrink: 0 }}>{line}</p>;
  return (
    <div
      {...(name === "rebuild" ? { "data-viewer-media": "" } : null)}
      data-version-card=""
      style={{ display: "flex", flexDirection: "column", boxSizing: "border-box", width: "100%", minHeight: 0, maxHeight, flex: "1 1 auto", padding: size.padding, borderRadius: SUGGESTION.radius, background: t.surface, color: t.text, overflow: "hidden" }}
    >
      <div
        ref={el}
        data-viewer-rest=""
        data-viewer-scroll="edge"
        {...(live ? { "data-viewer-item-scroll": "" } : null)}
        tabIndex={over && live ? 0 : undefined}
        role={over && live ? "group" : undefined}
        aria-label={over && live ? WORDS[name] : undefined}
        onScroll={read}
        style={{ flex: "0 1 auto", minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", display: "flex", flexDirection: "column", gap: SUGGESTION.phone.gap, touchAction: over ? "pan-y" : "none", outlineOffset: 2, maskImage: fade, WebkitMaskImage: fade }}
      >
        {item.sure ? null : (
          <p data-version-unsure="" style={{ ...QUIET_LINE, flexShrink: 0, color: t.lit }}>
            {treatmentWords({ kind: "unsure", sourceNodeId: item.id, sourceTitle: null })}
          </p>
        )}
        {!version ? quiet(name === "original" ? COPY.notInOriginal : COPY.notInRebuild) : null}
        {version && version.words.length > 0 ? (
          <div data-version-words="" style={{ flexShrink: 0, boxSizing: "border-box", padding: `${REBUILD.boxPaddingY}px ${REBUILD.boxPaddingX}px`, borderRadius: F.radius, background: t.notepad, boxShadow: `inset 0 0 0 ${F.rule}px ${t.notepadEdge}` }}>
            <MarkedText words={version.words} style={words} />
          </div>
        ) : null}
        {version && item.notShared ? quiet(COPY.notShared) : null}
        {version?.facts.map((fact) => (
          <div key={fact.key} data-version-fact={fact.key} style={{ flexShrink: 0 }}>
            <p style={{ margin: 0, fontFamily: DM_MONO, fontSize: NAME.size, lineHeight: `${NAME.line}px`, color: t.label }}>{fact.label}</p>
            <MarkedText words={fact.words} style={words} />
          </div>
        ))}
        {version && item.also.length > 0 ? quiet(COPY.also(item.also)) : null}
        {version && !item.notShared && version.words.length === 0 && version.facts.length === 0 && item.also.length === 0 ? quiet(COPY.noWords) : null}
      </div>
    </div>
  );
}

export function RebuildStage({ item, by, phone, live }: StageHow & { item: RebuildItem; /** Each build's builder. */ by: Record<Name, string | null> }) {
  const wide = useMinWidth(BETWEEN.stack);
  if (phone || !wide)
    return (
      <div style={{ alignSelf: "stretch", width: "100%", minHeight: 0, display: "flex", flexDirection: "column" }}>
        <VersionTabs names={NAMES} words={WORDS} label={COPY.versions} phone={phone} live={live} card={(name, how) => <VersionCard item={item} name={name} phone={phone} {...how} />} />
      </div>
    );
  return (
    <div data-versions-stage="" role="group" aria-label={COPY.versions} style={{ width: "100%", maxHeight: "100%", minHeight: 0, display: "flex", gap: REBUILD.columnGap }}>
      {NAMES.map((name) => (
        <section key={name} data-version={name} aria-label={WORDS[name]} style={{ flex: "1 1 0", minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", gap: REBUILD.nameGap }}>
          <h3 data-viewer-rest="" style={{ margin: 0, flexShrink: 0, fontFamily: DM_MONO, fontWeight: 400, fontSize: NAME.size, lineHeight: `${NAME.line}px`, color: PICTURE_INK, opacity: 0.64 }}>{COPY.by(WORDS[name], by[name])}</h3>
          <VersionCard item={item} name={name} phone={false} live={live} />
        </section>
      ))}
    </div>
  );
}
