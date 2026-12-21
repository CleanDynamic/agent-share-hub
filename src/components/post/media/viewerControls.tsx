// viewerControls: the controls both full screen viewers are made of, written once (PV-02, PV-04; shared with the step viewer by
// ST-02): the phone's pill and its row, the desktop's bar button and its bar, the round buttons, and the site's comment box as the
// phone draws it on the scrim. Each viewer says which actions stand in them.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

import { Glyph, type GlyphName } from "@/components/brand/Glyph";
import { MobileIcon } from "@/components/brand/MobileIcon";
import type { MobileIconName } from "@/components/brand/mobileIcons";
import { TextBox } from "@/components/social/commentControls";
import { useAuth } from "@/contexts/AuthContext";
import { appendComment, bumpPartCount } from "@/hooks/useBuildComments";
import { updateEngagement } from "@/hooks/useEngagement";
import { signInButton } from "@/lib/copy/copy";
import { isPermissionError } from "@/lib/errors/permission";
import { addComment } from "@/lib/social";
import { buttonStyle } from "@/lib/theme/controls";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import { PICTURE_INK, PICTURE_SHADE } from "./shade";
import { VIEWER_COPY, actionName } from "./viewerCopy";
import { VIEWER_DESKTOP, VIEWER_PHONE, VIEWER_ROUND, VIEWER_ROUND_ICON } from "./viewerRecipe";

const P = VIEWER_PHONE;
const D = VIEWER_DESKTOP;

/* ── The comment box ──────────────────────────────────────────────────────────────────────────────────────────────── */

/**
 * The site's own comment box (`Comments`' text box, its Post button and its refusals), posting to the build's comments, or to one
 * step's (`nodeId`), whose box says which step it is (`label`). `back` is the address signing in returns to.
 */
export function CommentBox({ build, nodeId = null, label = VIEWER_COPY.commentBox, back = "#comments", boxRef }: { build: { id: string; slug: string }; nodeId?: string | null; label?: string; back?: string; boxRef?: (el: HTMLTextAreaElement | null) => void }) {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const own = useRef<HTMLTextAreaElement | null>(null);
  if (!isLoggedIn) {
    return (
      <Link
        to={`/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}${back}`)}`}
        data-viewer-comment-box=""
        style={{ ...buttonStyle("link"), color: PICTURE_INK, display: "inline-flex", alignItems: "center", minHeight: 44, fontFamily: FIGTREE, fontSize: 15 }}
      >
        {signInButton("comment")}
      </Link>
    );
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const comment = await addComment({ buildId: build.id, body: text, ...(nodeId ? { nodeId } : null) });
      appendComment(queryClient, build.id, comment);
      if (!comment.isHidden) updateEngagement(queryClient, build.id, { comments: 1 });
      bumpPartCount(queryClient, build.id, comment, 1);
      setText("");
    } catch (error) {
      toast(isPermissionError(error) ? "You don't have access to this." : "Couldn't post that. Try again.");
    } finally {
      setSending(false);
    }
  };
  return (
    <form onSubmit={submit} data-viewer-comment-box="" style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
      <TextBox boxRef={own} label={label} value={text} onChange={setText} placeholder={label} rows={1} />
      {boxRef ? <RefHook box={own} to={boxRef} /> : null}
      <button type="submit" disabled={!text.trim() || sending} style={{ ...buttonStyle("secondary"), minHeight: 44, padding: "0 16px", flexShrink: 0 }}>
        {VIEWER_COPY.post}
      </button>
    </form>
  );
}

/** Hands the box's element up, so the item's Comment pill can focus it. */
function RefHook({ box, to }: { box: React.MutableRefObject<HTMLTextAreaElement | null>; to: (el: HTMLTextAreaElement | null) => void }) {
  useEffect(() => {
    to(box.current);
    return () => to(null);
  }, [box, to]);
  return null;
}

/* ── The phone's pills ────────────────────────────────────────────────────────────────────────────────────────────── */

const pillBase: CSSProperties = {
  appearance: "none",
  border: 0,
  margin: 0,
  padding: 0,
  height: P.pillHeight,
  borderRadius: 999,
  background: t.control,
  color: t.text,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  cursor: "pointer",
  fontFamily: FIGTREE,
  fontSize: P.countSize,
  fontWeight: P.countWeight,
};

export interface ViewerActionProps {
  label: string;
  icon: MobileIconName;
  count?: number | null;
  noun?: readonly [string, string];
  pressed?: boolean;
  onPress: () => void;
  testId: string;
  ref?: Ref<HTMLButtonElement>;
}

export function Pill({ label, icon, count, noun, pressed, onPress, round = false, testId, ref }: ViewerActionProps & { round?: boolean }) {
  const shown = typeof count === "number" && count > 0 ? count : null;
  const name = actionName(label, count, noun);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-pressed={pressed}
      data-testid={testId}
      onClick={onPress}
      style={{ ...pillBase, ...(round ? { width: P.pillHeight, flex: "none" } : { flex: "1 1 0", minWidth: 0 }), color: pressed ? t.action : t.text }}
    >
      <MobileIcon name={icon} size={P.icon} />
      {shown !== null ? <span style={{ fontVariantNumeric: "tabular-nums" }}>{shown}</span> : null}
    </button>
  );
}

/** The row the pills stand in. */
export function PillGroup({ children }: { children: ReactNode }) {
  return (
    <div role="group" aria-label={VIEWER_COPY.actions} data-viewer-actions="" style={{ display: "flex", alignItems: "center", gap: P.pillGap }}>
      {children}
    </div>
  );
}

/* ── The desktop's bar ────────────────────────────────────────────────────────────────────────────────────────────── */

export function BarButton({ label, icon, count, noun, pressed, onPress, testId, ref }: ViewerActionProps) {
  const shown = typeof count === "number" && count > 0 ? count : null;
  const name = actionName(label, count, noun);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-pressed={pressed}
      data-testid={testId}
      onClick={onPress}
      style={{ appearance: "none", border: 0, margin: 0, padding: "0 8px", minWidth: D.barTarget, minHeight: D.barTarget, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, background: "transparent", color: pressed ? t.action : t.label, cursor: "pointer" }}
    >
      <MobileIcon name={icon} size={D.barIcon} />
      {shown !== null ? <span style={{ fontFamily: DM_MONO, fontSize: D.barCount, lineHeight: "20px", fontVariantNumeric: "tabular-nums" }}>{shown}</span> : null}
    </button>
  );
}

/** The bar: its actions spread evenly across the panel between two rules. */
export function BarGroup({ children }: { children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={VIEWER_COPY.actions}
      data-viewer-actions=""
      style={{ display: "flex", alignItems: "center", justifyContent: "space-around", marginTop: D.barBelow, marginLeft: -D.panelPadding, marginRight: -D.panelPadding, padding: `${D.barInset}px ${D.panelPadding}px`, borderTop: `${D.rule}px solid ${t.hairline}`, borderBottom: `${D.rule}px solid ${t.hairline}` }}
    >
      {children}
    </div>
  );
}

/* ── The round buttons ────────────────────────────────────────────────────────────────────────────────────────────── */

export const roundStyle: CSSProperties = {
  position: "absolute",
  width: VIEWER_ROUND,
  height: VIEWER_ROUND,
  padding: 0,
  boxSizing: "border-box",
  borderRadius: 999,
  border: 0,
  background: PICTURE_SHADE,
  color: PICTURE_INK,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  zIndex: 2,
};

export function Round({ label, glyph, onPress, style }: { label: string; glyph: GlyphName; onPress: () => void; style: CSSProperties }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onPress} style={{ ...roundStyle, ...style }}>
      <Glyph name={glyph} size={VIEWER_ROUND_ICON} color="currentColor" />
    </button>
  );
}
