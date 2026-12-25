// UseThisBar: what the builder can do with the suggestion on screen (VW-02). Under the versions on the desktop, and in place of the
// pills in the phone's block. The choices are `choicesOf`'s: Use this always; Keep my later edit only when the two edits merge; Keep
// mine only when the step changed. A reader sees none of it.

import { useId, type CSSProperties, type ReactNode } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { BLOCK, SUGGESTION } from "@/components/post/media/viewerRecipe";
import { actionName } from "@/components/post/media/viewerCopy";
import { Checkbox } from "@/components/ui/checkbox";
import { USE_THIS_COPY, type Choice } from "@/lib/build/useThis";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { SUGGESTION_VIEWER_COPY } from "./suggestionViewerCopy";

const B = SUGGESTION.bar;
const D = SUGGESTION.decision;
const TYPE: CSSProperties = { fontFamily: FIGTREE, fontSize: B.size, lineHeight: "20px", fontWeight: B.weight };

export interface UseThisBarProps {
  /** The step, as the page calls it: "Step 6". */
  place: string;
  /** The suggester's handle. */
  who: string;
  choices: readonly Choice[];
  keepLater: boolean;
  onKeepLater: (next: boolean) => void;
  onUse: () => void;
  onKeepMine: () => void;
}

function Press({ primary = false, label, onPress, style, children }: { primary?: boolean; label?: string; onPress: (from: HTMLElement) => void; style?: CSSProperties; children: ReactNode }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-hit=""
      onClick={(event) => onPress(event.currentTarget)}
      {...handlers}
      style={{ appearance: "none", border: 0, margin: 0, padding: `0 ${B.buttonPadding}px`, height: B.button, flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: r.full, background: primary ? t.brandAccent : t.control, color: primary ? t.onBrandAccent : t.text, whiteSpace: "nowrap", cursor: "pointer", ...TYPE, ...ring(state.focusVisible), ...style }}
    >
      {children}
    </button>
  );
}

function KeepLater({ keepLater, onKeepLater, style }: Pick<UseThisBarProps, "keepLater" | "onKeepLater"> & { style?: CSSProperties }) {
  const id = useId();
  return (
    <span style={{ display: "inline-flex", alignItems: "center", minWidth: 0, ...style }}>
      <Checkbox id={id} checked={keepLater} onCheckedChange={(next) => onKeepLater(next === true)} style={{ width: B.tick, height: B.tick, borderRadius: B.tickRadius, flexShrink: 0, ...(keepLater ? { background: t.brandAccent, borderColor: t.brandAccent, color: t.onBrandAccent } : null) }} />
      <label htmlFor={id} style={{ flex: "1 1 auto", display: "flex", alignItems: "center", minHeight: B.button, paddingLeft: B.tickGap, color: t.text, cursor: "pointer", whiteSpace: "nowrap", ...TYPE }}>
        {USE_THIS_COPY.keepLater}
      </label>
    </span>
  );
}

/** What comes first: that the step changed, or whose suggestion it is. */
const lineOf = ({ choices, place, who }: Pick<UseThisBarProps, "choices" | "place" | "who">): string => (choices.includes("mine") ? USE_THIS_COPY.changed(place, who) : USE_THIS_COPY.twoLine(place, who));

/** The desktop's. It wraps rather than cut a word where the stage is narrow. */
export function UseThisBar(props: UseThisBarProps) {
  const { choices } = props;
  return (
    <div role="group" aria-label={SUGGESTION_VIEWER_COPY.decide} data-use-this="" data-viewer-rest="" style={{ flexShrink: 0, boxSizing: "border-box", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: B.gap, padding: `${B.paddingY}px ${B.paddingEnd}px ${B.paddingY}px ${B.paddingStart}px`, borderRadius: (B.button + 2 * B.paddingY) / 2, background: t.surface }}>
      <p style={{ margin: 0, flex: "1 1 180px", minWidth: 0, fontFamily: DM_MONO, fontSize: B.lineSize, lineHeight: `${B.lineHeight}px`, color: t.label, overflowWrap: "anywhere" }}>{lineOf(props)}</p>
      {choices.includes("both") ? <KeepLater {...props} /> : null}
      {choices.includes("mine") ? <Press onPress={props.onKeepMine} style={{ padding: `0 ${D.paddingX}px` }}>{USE_THIS_COPY.keepMine}</Press> : null}
      <Press primary onPress={props.onUse}>{USE_THIS_COPY.button}</Press>
    </div>
  );
}

/** The phone's: the replies and the tick, then the two buttons; one row when the step has not changed. The meta line above has said that it did. */
export function UseThisDecision(props: UseThisBarProps & { replies: number; onReplies: (from: HTMLElement) => void }) {
  const { choices, replies, onReplies } = props;
  const use = (
    <Press primary onPress={props.onUse} style={{ flex: "1 1 auto" }}>
      {USE_THIS_COPY.button}
    </Press>
  );
  const count = (
    <Press label={actionName(SUGGESTION_VIEWER_COPY.replies, replies, SUGGESTION_VIEWER_COPY.nouns.reply)} onPress={onReplies} style={{ minWidth: D.replies, padding: `0 ${D.paddingX}px` }}>
      <MobileIcon name="reply" size={BLOCK.pills.icon} />
      {replies > 0 ? <span style={{ fontVariantNumeric: "tabular-nums" }}>{replies}</span> : null}
    </Press>
  );
  const row: CSSProperties = { display: "flex", alignItems: "center", gap: D.gap, minWidth: 0 };
  const mine = choices.includes("mine") ? <Press onPress={props.onKeepMine}>{USE_THIS_COPY.keepMine}</Press> : null;
  return (
    <div role="group" aria-label={lineOf(props)} data-use-this="" style={{ display: "flex", flexDirection: "column", gap: D.rowGap }}>
      {choices.includes("both") ? (
        <>
          <div style={row}>
            {count}
            <KeepLater {...props} style={{ flex: "1 1 auto", padding: `0 ${D.paddingX}px`, borderRadius: r.full, background: t.control }} />
          </div>
          <div style={row}>
            {use}
            {mine}
          </div>
        </>
      ) : (
        <div style={row}>
          {count}
          {use}
          {mine}
        </div>
      )}
    </div>
  );
}
