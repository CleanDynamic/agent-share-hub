/* RE-13: the step viewer's bar while a build is being made on its page (`design/reference/your-ai/pictures/10-follow-on-a-phone.jpg`).

   One thing at a time: what to fill in, once; then a step to copy, or to do by hand; at a Check, what the builder saw beside what they
   got; and when that wasn't as expected, the nearest steps and help. On a phone it is a panel at the foot, over the block. From 768 it
   stands under the card, in the stage. It writes nothing itself: `useFollow` does. */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";

import { Button, type ButtonProps } from "@/components/brand/Button";
import { VISUALLY_HIDDEN } from "@/components/brand/VisuallyHidden";
import { useKeyboardInset } from "@/components/phone/useKeyboardInset";
import { VIEWER_DESKTOP } from "@/components/post/media/viewerRecipe";
import { copyText } from "@/lib/connect/copyText";
import { pieceAddress } from "@/lib/build/addresses";
import { signInButton } from "@/lib/copy/copy";
import { KEY_NAMED } from "@/lib/making/local";
import type { Outcome } from "@/lib/making/makings";
import { nearestSteps } from "@/lib/making/nearest";
import { SITE_URL } from "@/lib/site";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";
import { Field, NEW_TAB, label, sub } from "@/pages/site/drafts/hubPieces";
import { MAX_GOT_CHARS, MAX_VARIABLE_CHARS } from "../../../../supabase/functions/_shared/making/limits.ts";
import { checkWords, pasteText, stepIs } from "../../../../supabase/functions/_shared/making/text.ts";

import { MAKE_COPY } from "./makeModel";
import { useFollow, type Follow } from "./followContext";

export const MAKING_BAR_COPY = {
  region: "Making this build",
  place: (at: number, of: number) => `Step ${at} of ${of}`,
  /** Not the whole build: the step's number on the page, then its place in what is being made. */
  placeIn: (number: number, at: number, of: number) => `Step ${number}, ${at} of ${of}`,
  prompt: "Copy this into your AI, then come back.",
  byHand: "This one is yours to do. Come back when it's done.",
  piece: "Put this in place as it is, then come back.",
  gone: (title: string) => `${title}. The builder has taken this step out since you started. This is the copy you began with.`,
  doneAlready: "You've done this one.",
  saved: "Saved as you go. Stop when you like.",
  here: "Kept in this browser only.",
  signIn: signInButton("save"),
  copyPrompt: "Copy prompt",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Couldn't copy that. Try again.",
  next: "Done, next",
  away: "You're looking at another part of the build.",
  backTo: (number: number) => `Back to step ${number}`,
  fillHead: "What to fill in",
  fillLine: "It goes into every prompt that uses it. Leave one blank and it stays as it is.",
  fillUses: (steps: number) => `Used in ${steps} ${steps === 1 ? "step" : "steps"}`,
  fillKey: "Not kept. It is gone when you close this page.",
  fill: "Start",
  fillAgain: "Save",
  change: "Change what you filled in",
  saw: "The builder saw",
  right: "It is right when",
  sawNothing: "The builder didn't say what they saw.",
  got: "What did you get?",
  gotHint: "In a few words, if you like",
  asExpected: "As expected",
  notAsExpected: "Not as expected",
  skip: "Skip",
  helpHead: "Not as expected",
  onFail: "The builder says",
  nearest: "The nearest steps in other builds",
  nearestNone: "No other step holds those words.",
  nearestFailed: "Couldn't look for other steps.",
  by: (build: string, handle: string | null) => (handle ? `${build}, by @${handle}` : build),
  newTab: "opens in a new tab",
  askHelp: "Ask for help with this step",
  tryAgain: "Check it again",
  goOn: "Go on anyway",
  finishedHead: "Every step is done",
  finishedLine: "It is in the builds you're making, in Library.",
  finishedHere: "It is kept in this browser only.",
  post: "Post your version",
  announce: (place: string, title: string) => `${place}. ${title}.`,
} as const;

/** The room the bar takes at the foot, which the step's card stands above. */
export const MAKING_BAR = { desktop: 104, phone: 168, /** "Change what you filled in" has a row of its own. */ phoneChange: 44, panel: VIEWER_DESKTOP.panelWidth, maxWidth: 720 } as const;

const head: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: 17, fontWeight: 600, lineHeight: "24px", color: t.text, outline: "none" };
const words: CSSProperties = { margin: 0, fontFamily: FIGTREE, fontSize: 14, lineHeight: "20px", color: t.text, whiteSpace: "pre-wrap", overflowWrap: "anywhere" };
const quiet: CSSProperties = { ...sub, margin: 0, fontFamily: FIGTREE };

function Actions({ phone, children }: { phone: boolean; children: ReactNode }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: phone ? "stretch" : "flex-end" }}>{children}</div>;
}
function Act({ phone, ...rest }: ButtonProps & { phone: boolean }) {
  return <Button {...rest} size={phone ? 44 : 32} style={{ ...(phone ? { flex: "1 1 0", minWidth: "max-content" } : null), ...rest.style }} />;
}

/** Where it is kept: said, never assumed. */
function KeptLine({ follow }: { follow: Follow }) {
  if (follow.kept === "account") return <>{MAKING_BAR_COPY.saved}</>;
  return (
    <>
      {MAKING_BAR_COPY.here}{" "}
      <button type="button" onClick={follow.signIn} style={{ font: "inherit", color: t.text2, background: "transparent", border: 0, padding: "4px 0", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}>
        {MAKING_BAR_COPY.signIn}
      </button>
    </>
  );
}

function Fill({ follow, phone, again, onDone }: { follow: Follow; phone: boolean; again: boolean; onDone: () => void }) {
  const id = useId();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(follow.asks.map((ask) => [ask.name, follow.values[ask.name] ?? ""])));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    follow.fill(values);
    onDone();
  };
  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p style={quiet}>{MAKING_BAR_COPY.fillLine} <KeptLine follow={follow} /></p>
      <div style={{ display: "grid", gridTemplateColumns: phone || follow.asks.length === 1 ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 16 }}>
        {follow.asks.map((ask, index) => (
          <div key={ask.name}>
            <Field id={`${id}-${index}`} label={ask.name} value={values[ask.name] ?? ""} max={MAX_VARIABLE_CHARS} onChange={(value) => setValues((was) => ({ ...was, [ask.name]: value }))} />
            <p style={{ ...quiet, marginTop: 4 }}>{[KEY_NAMED.test(ask.name) ? MAKING_BAR_COPY.fillKey : ask.description, MAKING_BAR_COPY.fillUses(ask.steps)].filter(Boolean).join(" · ")}</p>
          </div>
        ))}
      </div>
      <Actions phone={phone}>
        <Act phone={phone} type="submit">{again ? MAKING_BAR_COPY.fillAgain : MAKING_BAR_COPY.fill}</Act>
      </Actions>
    </form>
  );
}

function Lines({ title, lines }: { title: string; lines: readonly string[] }) {
  return (
    <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
      <p style={label}>{title}</p>
      {lines.map((line, at) => <p key={at} style={words}>{line}</p>)}
    </div>
  );
}

function Check({ follow, phone, onSaid }: { follow: Follow; phone: boolean; onSaid: () => void }) {
  const id = useId();
  const [got, setGot] = useState(follow.step.got ?? "");
  const facts = checkWords(follow.copy?.payload);
  const say = (outcome: Outcome) => {
    follow.said(outcome, got);
    onSaid();
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div data-testid="making-check" style={{ display: "grid", gridTemplateColumns: phone ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 16 }}>
        {facts.saw.length > 0 ? <Lines title={MAKING_BAR_COPY.saw} lines={facts.saw} /> : facts.passing ? <Lines title={MAKING_BAR_COPY.right} lines={[facts.passing]} /> : <p style={quiet}>{MAKING_BAR_COPY.sawNothing}</p>}
        <Field id={`${id}-got`} label={MAKING_BAR_COPY.got} value={got} max={MAX_GOT_CHARS} rows={phone ? 2 : 3} placeholder={MAKING_BAR_COPY.gotHint} onChange={setGot} />
      </div>
      <Actions phone={phone}>
        <Act phone={phone} onClick={() => say("as_expected")}>{MAKING_BAR_COPY.asExpected}</Act>
        <Act phone={phone} variant="secondary" onClick={() => say("not_as_expected")}>{MAKING_BAR_COPY.notAsExpected}</Act>
        <Act phone={phone} variant="secondary" onClick={() => say("skipped")}>{MAKING_BAR_COPY.skip}</Act>
      </Actions>
    </div>
  );
}

function Help({ follow, phone, onAgain }: { follow: Follow; phone: boolean; onAgain: () => void }) {
  const facts = checkWords(follow.copy?.payload);
  const asked = [follow.step.got, facts.tested ?? follow.step.title].filter(Boolean).join(" ");
  const near = useQuery({ queryKey: ["nearest-steps", follow.step.stepId, asked], queryFn: () => nearestSteps(asked, follow.step.stepId), enabled: asked !== "", staleTime: 300_000, retry: false, refetchOnWindowFocus: false });
  return (
    <div data-testid="making-help" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {facts.onFail ? <Lines title={MAKING_BAR_COPY.onFail} lines={[facts.onFail]} /> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }} aria-busy={near.isPending || undefined}>
        <p style={label}>{MAKING_BAR_COPY.nearest}</p>
        {near.isError ? <p style={quiet}>{MAKING_BAR_COPY.nearestFailed}</p> : near.data?.length === 0 ? <p style={quiet}>{MAKING_BAR_COPY.nearestNone}</p> : null}
        {near.data?.map((step) => (
          <a key={step.id} href={step.to} {...NEW_TAB} style={{ display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 44, color: t.text, fontFamily: FIGTREE, textDecoration: "none" }}>
            <span style={{ fontSize: 14, lineHeight: "20px", textDecoration: "underline", textUnderlineOffset: 3, overflowWrap: "anywhere" }}>{step.title}<span style={VISUALLY_HIDDEN}>, {MAKING_BAR_COPY.newTab}</span></span>
            <span style={quiet}>{MAKING_BAR_COPY.by(step.build, step.by)}</span>
          </a>
        ))}
      </div>
      <Actions phone={phone}>
        <Act phone={phone} onClick={onAgain}>{MAKING_BAR_COPY.tryAgain}</Act>
        <Act phone={phone} variant="secondary" onClick={follow.help}>{MAKING_BAR_COPY.askHelp}</Act>
        <Act phone={phone} variant="secondary" onClick={follow.goOn}>{MAKING_BAR_COPY.goOn}</Act>
      </Actions>
    </div>
  );
}

function Step({ follow, phone, onChange }: { follow: Follow; phone: boolean; onChange: () => void }) {
  const { step, copy } = follow;
  const is = stepIs(step);
  const [copied, setCopied] = useState(false);
  const linkOf = (piece: { id: string }) => `${SITE_URL}${pieceAddress(follow.slug, { kind: "node", id: piece.id })}`;
  const onCopy = async () => {
    if (copy && (await copyText(pasteText(copy, follow.values, linkOf)))) setCopied(true);
    else toast.error(MAKING_BAR_COPY.copyFailed);
  };
  const asked = follow.asks.length > 0 ? (
    <Act phone={phone} variant="ghost" style={phone ? { flex: "1 1 100%" } : undefined} onClick={onChange}>{MAKING_BAR_COPY.change}</Act>
  ) : null;
  return (
    <Actions phone={phone}>
      {phone ? null : asked}
      {is === "by_hand" ? null : (
        <Act phone={phone} variant="secondary" disabled={!copy} onClick={() => void onCopy()}>{copied ? MAKING_BAR_COPY.copied : is === "prompt" ? MAKING_BAR_COPY.copyPrompt : MAKING_BAR_COPY.copy}</Act>
      )}
      <Act phone={phone} onClick={follow.done}>{MAKING_BAR_COPY.next}</Act>
      {phone ? asked : null}
    </Actions>
  );
}

/** The bar, or nothing when the build isn't being made. */
export function MakingBar({ phone, onPage }: { phone: boolean; /** Whether the viewer has the step: the builder may have taken it out. */ onPage: (stepId: string) => boolean }) {
  const follow = useFollow();
  const keyboard = useKeyboardInset();
  const title = useRef<HTMLHeadingElement | null>(null);
  const bar = useRef<HTMLElement | null>(null);
  const [changing, setChanging] = useState(false);
  /** The Check being tried again. */
  const [again, setAgain] = useState<number | null>(null);
  const at = follow?.step.at;
  useEffect(() => {
    setChanging(false);
    setAgain(null);
  }, [at]);
  const is = follow ? stepIs(follow.step) : null;
  const view = !follow ? null : follow.finished ? "finished" : follow.away ? "away" : follow.asksFirst || changing ? "fill" : is === "check" ? (follow.step.outcome === "not_as_expected" && !follow.step.wentOn && again !== at ? "help" : "check") : "step";
  useKeepFocus(bar, title, `${view}:${at}`);
  const place = follow ? (follow.whole ? MAKING_BAR_COPY.place(follow.step.at, follow.of) : MAKING_BAR_COPY.placeIn(follow.step.number, follow.step.at, follow.of)) : "";
  const line = useMemo<ReactNode>(() => {
    if (!follow) return null;
    if (view === "finished") return follow.kept === "account" ? MAKING_BAR_COPY.finishedLine : MAKING_BAR_COPY.finishedHere;
    if (view === "away") return MAKING_BAR_COPY.away;
    if (view === "fill" || view === "help") return null;
    const what = !onPage(follow.step.stepId) ? MAKING_BAR_COPY.gone(follow.step.title) : follow.step.done ? MAKING_BAR_COPY.doneAlready : is === "prompt" ? MAKING_BAR_COPY.prompt : is === "by_hand" ? MAKING_BAR_COPY.byHand : is === "check" ? null : MAKING_BAR_COPY.piece;
    return <>{what ? `${what} ` : null}<KeptLine follow={follow} /></>;
  }, [follow, view, is, onPage]);
  if (!follow || !view) return null;
  const heading = view === "finished" ? MAKING_BAR_COPY.finishedHead : view === "fill" ? MAKING_BAR_COPY.fillHead : view === "help" ? `${place}. ${MAKING_BAR_COPY.helpHead}` : place;
  /** The step and the finished line stand beside their buttons on a desktop; the rest stands over them. */
  const beside = !phone && (view === "step" || view === "away" || view === "finished");
  return (
    <div
      style={phone
        ? { position: "absolute", left: 0, right: 0, bottom: keyboard, zIndex: 4 }
        : { position: "absolute", left: 0, right: MAKING_BAR.panel, bottom: 16, zIndex: 4, padding: "0 16px", display: "flex", justifyContent: "center", pointerEvents: "none" }}
    >
      <section
        ref={bar}
        aria-label={MAKING_BAR_COPY.region}
        data-testid="making-bar"
        data-view={view}
        style={{
          pointerEvents: "auto", boxSizing: "border-box", width: "100%", maxWidth: phone ? undefined : MAKING_BAR.maxWidth, maxHeight: "70vh", overflowY: "auto", overscrollBehavior: "contain",
          background: t.module, borderRadius: phone ? "16px 16px 0 0" : r.card, padding: phone ? "16px 16px calc(16px + env(safe-area-inset-bottom))" : 16,
          display: "flex", flexDirection: beside ? "row" : "column", alignItems: beside ? "center" : undefined, justifyContent: "space-between", gap: phone ? 12 : 16,
        }}
      >
        <div style={{ minWidth: 0, flex: beside ? "1 1 0" : undefined }}>
          <h2 ref={title} tabIndex={-1} style={head}>{heading}</h2>
          {line ? <p style={quiet}>{line}</p> : null}
        </div>
        {view === "fill" ? <Fill follow={follow} phone={phone} again={!follow.asksFirst} onDone={() => setChanging(false)} /> : null}
        {view === "step" ? <Step key={follow.step.at} follow={follow} phone={phone} onChange={() => setChanging(true)} /> : null}
        {view === "check" && follow.copy ? <Check key={follow.step.at} follow={follow} phone={phone} onSaid={() => setAgain(null)} /> : null}
        {view === "help" ? <Help key={follow.step.at} follow={follow} phone={phone} onAgain={() => setAgain(follow.step.at)} /> : null}
        {view === "away" ? <Actions phone={phone}><Act phone={phone} onClick={() => follow.goTo(follow.step.at)}>{MAKING_BAR_COPY.backTo(follow.step.number)}</Act></Actions> : null}
        {view === "finished" ? (
          <Actions phone={phone}>
            {follow.kept === "browser" ? <Act phone={phone} variant="secondary" onClick={follow.signIn}>{MAKING_BAR_COPY.signIn}</Act> : null}
            <Act phone={phone} onClick={follow.post}>{MAKING_BAR_COPY.post}</Act>
          </Actions>
        ) : null}
        <span role="status" style={VISUALLY_HIDDEN}>{view === "step" || view === "check" ? MAKING_BAR_COPY.announce(place, follow.step.title) : heading}</span>
      </section>
    </div>
  );
}

/** A button that went with its step leaves the focus nowhere: the bar's own heading takes it, so Tab goes on from there. */
function useKeepFocus(bar: RefObject<HTMLElement | null>, title: RefObject<HTMLElement | null>, changed: string): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const now = document.activeElement;
    if (now && now !== document.body && now.isConnected && (bar.current?.contains(now) || !now.matches('[role="dialog"]'))) return;
    title.current?.focus({ preventScroll: true });
  }, [bar, title, changed]);
}
