// viewerControls: the controls every full screen viewer is made of, written once (PV-02, PV-04; ST-02): the round buttons, and the
// site's comment box as the phone pins it to the foot. The actions are `ViewerPanel`'s and `ViewerBlock`'s (VW-01).

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

import { Glyph, type GlyphName } from "@/components/brand/Glyph";
import { AttachToComment, ChosenForComment } from "@/components/social/CommentOwnWork";
import { GrowingCommentBox } from "@/components/social/GrowingCommentBox";
import { useAsksForReposts, useOwnWorkInBox } from "@/components/social/useOwnWorkInBox";
import { useAuth } from "@/contexts/AuthContext";
import { COMMENTS_KEY, appendComment, bumpPartCount } from "@/hooks/useBuildComments";
import { updateEngagement } from "@/hooks/useEngagement";
import { signInButton } from "@/lib/copy/copy";
import { isPermissionError } from "@/lib/errors/permission";
import { postComment } from "@/lib/social/postComment";
import { buttonStyle } from "@/lib/theme/controls";
import { OverLayerContext } from "@/lib/theme/overLayer";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { LAYER } from "@/pages/site/compose/layers";

import { PICTURE_INK, PICTURE_SHADE } from "./shade";
import { VIEWER_COPY } from "./viewerCopy";
import { VIEWER_ROUND, VIEWER_ROUND_ICON } from "./viewerRecipe";

/* ── The comment box ──────────────────────────────────────────────────────────────────────────────────────────────── */

export interface CommentBoxProps {
  build: { id: string; slug: string };
  /** One step's comments; absent, the build's. */
  nodeId?: string | null;
  /** VW-02: the comment the box answers: its words are posted as a reply. */
  parentId?: string | null;
  /** What the box says: which step it posts to. */
  label?: string;
  /** The address signing in returns to. */
  back?: string;
  boxRef?: (el: HTMLTextAreaElement | null) => void;
  onGrown?: (grown: boolean) => void;
}

/**
 * The site's own comment box (`GrowingCommentBox`, and `Comments`' refusals) at the phone's foot, posting to the build's comments or
 * to one step's. RP-08: Attach work under it, and what is attached over it, on the window's own ground, scrolling past its height.
 */
export function CommentBox({ build, nodeId = null, parentId = null, label = VIEWER_COPY.commentBox, back = "#comments", boxRef, onGrown }: CommentBoxProps) {
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const own = useRef<HTMLTextAreaElement | null>(null);
  const work = useOwnWorkInBox("foot");
  useAsksForReposts(build.id);
  const [grown, setGrown] = useState(false);
  const holds = work.pieces.length > 0 || work.said !== null;
  const tall = grown || holds;
  useLayoutEffect(() => onGrown?.(tall), [tall, onGrown]);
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
  const ready = Boolean(text.trim()) || work.pieces.length > 0;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!ready || sending) return;
    setSending(true);
    work.say(null);
    try {
      const comment = await postComment({ buildId: build.id, body: text, ...(parentId ? { parentId } : nodeId ? { nodeId } : null) }, work.pieces.map((piece) => piece.input));
      if (comment) {
        appendComment(queryClient, build.id, comment);
        if (!comment.isHidden) updateEngagement(queryClient, build.id, { comments: 1 });
        bumpPartCount(queryClient, build.id, comment, 1);
      } else void queryClient.invalidateQueries({ queryKey: [COMMENTS_KEY, build.id] });
      setText("");
      work.clear();
    } catch (error) {
      if (!work.refused(error)) toast(isPermissionError(error) ? "You don't have access to this." : "Couldn't post that. Try again.");
    } finally {
      setSending(false);
    }
  };
  return (
    <form onSubmit={submit} data-viewer-comment-box="">
      <OverLayerContext.Provider value={LAYER.promptWindow}>
        {holds ? (
          <div data-viewer-scroll="" style={{ maxHeight: "40dvh", overflowY: "auto", overscrollBehavior: "contain", touchAction: "pan-y", boxSizing: "border-box", marginBottom: 8, padding: 12, borderRadius: r.window, background: t.window }}>
            <ChosenForComment box={work} phone />
          </div>
        ) : null}
        <GrowingCommentBox boxRef={own} label={label} value={text} onChange={setText} buildSlug={build.slug} ready={ready} sending={sending} foot onGrown={setGrown} />
        <AttachToComment box={work} phone style={{ color: PICTURE_INK, marginInlineStart: -2 }} />
      </OverLayerContext.Provider>
      {boxRef ? <RefHook box={own} to={boxRef} /> : null}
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

export function Round({ label, glyph, onPress, style, ...data }: { label: string; glyph: GlyphName; onPress: () => void; style: CSSProperties } & Readonly<Record<`data-${string}`, string>>) {
  return (
    <button type="button" aria-label={label} title={label} {...data} onClick={onPress} style={{ ...roundStyle, ...style }}>
      <Glyph name={glyph} size={VIEWER_ROUND_ICON} color="currentColor" />
    </button>
  );
}
