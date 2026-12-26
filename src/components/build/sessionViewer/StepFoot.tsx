/* StepFoot: under each step of a session (RP-08), Comment and Repost on that step, each with its count when there is one. In words, because
   the session's own row is on the same screen with the same icons, and called by the step: "Comment on Step 4", "Repost Step 4".

   The counts and the presses come through a context, so a count that changes draws a foot again and never a step. */

import { createContext, useContext } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { STEP_WINDOW_COPY } from "@/components/build/stepWindowKit";
import { actionName } from "@/components/post/media/viewerCopy";
import { stepLabel } from "@/lib/build/graph";
import type { ReaderStep } from "@/lib/build/readerSteps";
import { REPOST_COPY } from "@/lib/reposts/copy";
import type { RepostAction } from "@/lib/reposts/live";
import { buttonStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { SESSION_VIEWER_COPY } from "./sessionViewerCopy";

export interface StepFeet {
  comments: (id: string) => number;
  /** Absent until reposts are live. */
  repost: (id: string) => RepostAction | undefined;
  onComment: (id: string, from: HTMLElement) => void;
  phone: boolean;
}

export const StepFeetContext = createContext<StepFeet | null>(null);

function Foot({ word, name, icon, count, pressed, phone, testId, onPress }: { word: string; name: string; icon: MobileIconName; count: number; pressed?: boolean; phone: boolean; testId: string; onPress: (from: HTMLElement) => void }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={name}
      aria-pressed={pressed}
      onClick={(event) => onPress(event.currentTarget)}
      {...handlers}
      style={{ ...buttonStyle("ghost", state), display: "inline-flex", alignItems: "center", gap: 8, minHeight: phone ? 44 : 36, padding: "0 10px", fontFamily: FIGTREE, fontSize: 14, lineHeight: "20px", fontWeight: 500, color: pressed ? t.action : t.text2 }}
    >
      <MobileIcon name={icon} size={16} />
      {word}
      {count > 0 ? <span style={{ marginInlineStart: -2, fontVariantNumeric: "tabular-nums" }}>{count}</span> : null}
    </button>
  );
}

export function StepFoot({ step }: { step: ReaderStep["step"] }) {
  const feet = useContext(StepFeetContext);
  if (!feet) return null;
  const { phone } = feet;
  const name = stepLabel(step.number);
  const comments = feet.comments(step.id);
  const repost = feet.repost(step.id);
  return (
    <div data-testid="step-foot" style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
      <Foot word={SESSION_VIEWER_COPY.under.comment} name={actionName(STEP_WINDOW_COPY.commentOn(name), comments, SESSION_VIEWER_COPY.noun)} icon="reply" count={comments} phone={phone} testId="step-comment" onPress={(from) => feet.onComment(step.id, from)} />
      {repost ? (
        <Foot word={SESSION_VIEWER_COPY.under.repost} name={actionName(repost.on ? REPOST_COPY.undoOf(name) : REPOST_COPY.repostOf(name), repost.count, REPOST_COPY.noun)} icon="repost" count={repost.count} pressed={repost.on} phone={phone} testId="step-repost" onPress={() => repost.onPress()} />
      ) : null}
    </div>
  );
}
