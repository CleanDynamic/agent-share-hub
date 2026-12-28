// OutputStage: one output on the stage, by its kind (VW-03 Part 2). Words read in a column, an artifact runs, a picture is the picture
// viewer's, a document shows its page, a sound its waveform, a video plays. What nothing here can draw is the file's card.

import { useRef, type CSSProperties, type ReactNode } from "react";

import { MobileIcon } from "@/components/brand/MobileIcon";
import { PICTURE_INK, PICTURE_SHADE, PROGRESS_TRACK } from "@/components/post/media/shade";
import { OUTPUT, STEP } from "@/components/post/media/viewerRecipe";
import { ARTIFACT_SANDBOX, artifactFrameUrl, artifactMessage } from "@/lib/build/artifactFrame";
import type { OutputItem } from "@/lib/build/outputItems";
import { WAVE_BARS } from "@/lib/build/outputSource";
import { ring } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { DM_MONO, FIGTREE } from "@/lib/theme/type";

import type { StageHow } from "../pieceViewer/PieceViewer";
import { useRoom } from "../pieceViewer/useRoom";
import { useOverflow } from "../stepViewer/StepCard";
import { MarkdownText } from "./MarkdownText";
import { OUTPUT_VIEWER_COPY as COPY, clock, nameOfOutput } from "./outputViewerCopy";
import { useOutputWords, useSignedOutput, useWave } from "./useOutputSource";
import { usePlayer } from "./usePlayer";

type Props = StageHow & { item: OutputItem };

const card = (phone: boolean): CSSProperties => ({ boxSizing: "border-box", borderRadius: (phone ? STEP.phoneCard : STEP.desktopCard).radius, background: t.surface, color: t.text, fontFamily: FIGTREE });
const mono = (size: number): CSSProperties => ({ fontFamily: DM_MONO, fontSize: size, lineHeight: "20px", color: t.label, fontVariantNumeric: "tabular-nums" });

/** The file's card: why it is not drawn. Its name, kind and size are the panel's, and Download is there. */
function FileCard({ phone, words, poster }: { phone: boolean; words: string; poster?: ReactNode }) {
  if (poster) return poster;
  return (
    <div data-viewer-media="" data-output-card="" style={{ ...card(phone), width: "100%", maxWidth: 420, padding: OUTPUT.audio.padding, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, textAlign: "center", fontSize: 14, lineHeight: "20px" }}>
      <span aria-hidden="true" style={{ color: t.label, display: "inline-flex" }}>
        <MobileIcon name="file" size={32} strokeWidth={1.5} />
      </span>
      <p style={{ margin: 0, color: t.text2 }}>{words}</p>
    </div>
  );
}

/** A picture as large as there is room for. */
function Fitted({ src, alt, onFail }: { src: string; alt: string; onFail?: () => void }) {
  return <img data-viewer-media="" src={src} alt={alt} draggable={false} onError={onFail} style={{ display: "block", maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />;
}

/** While a file is read, and where it cannot be. */
const Waiting = ({ phone, failed }: { phone: boolean; failed: boolean }) => (failed ? <FileCard phone={phone} words={COPY.cardFailed} /> : null);

function TextStage({ item, phone, live }: Props) {
  const words = useOutputWords(item.source);
  const { el, over, end, read } = useOverflow();
  if (!words.data) return <Waiting phone={phone} failed={words.isError} />;
  const markdown = item.ending === "md" || item.ending === "markdown";
  const prose = markdown || item.ending === "txt" || item.ending === "";
  const T = OUTPUT.text;
  const fade = over && !end ? `linear-gradient(to bottom, black calc(100% - ${STEP.cardFade}px), transparent)` : undefined;
  return (
    <div data-viewer-media="" style={{ ...card(phone), width: "100%", maxWidth: T.maxWidth, maxHeight: "100%", display: "flex", overflow: "hidden" }}>
      <div
        ref={el}
        data-viewer-scroll="edge"
        {...(live ? { "data-viewer-item-scroll": "" } : null)}
        tabIndex={over && live ? 0 : undefined}
        role={over && live ? "group" : undefined}
        aria-label={over && live ? nameOfOutput(item) : undefined}
        onScroll={read}
        style={{ flex: "1 1 0", minWidth: 0, boxSizing: "border-box", overflowY: "auto", overscrollBehavior: "contain", touchAction: over ? "pan-y" : "none", padding: phone ? T.phonePadding : `${T.paddingY}px ${T.paddingX}px`, fontSize: phone ? 14 : 15, lineHeight: 1.5, overflowWrap: "anywhere", outlineOffset: -2, maskImage: fade, WebkitMaskImage: fade }}
      >
        {markdown ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <MarkdownText text={words.data.text} />
          </div>
        ) : (
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", ...(prose ? { fontFamily: FIGTREE } : { fontFamily: DM_MONO, fontSize: 13 }) }}>{words.data.text}</pre>
        )}
      </div>
    </div>
  );
}

/**
 * An HTML artifact, running in the page at `VITE_ARTIFACT_FRAME_URL`. Its words are posted to that page once it has loaded, once:
 * a page that goes somewhere else afterwards is told nothing. The target is `*` because a sandboxed page has no origin to name.
 */
function ArtifactFrame({ html, name, page, phone }: { html: string; name: string; page: string; phone: boolean }) {
  const H = OUTPUT.html;
  const { el, width, height } = useRoom<HTMLDivElement>();
  const sent = useRef(false);
  const across = phone ? H.phoneWidth : H.desktopWidth;
  const scale = width > 0 ? Math.min(1, width / across) : 1;
  return (
    <div ref={el} data-viewer-media="" style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", borderRadius: (phone ? STEP.phoneCard : STEP.desktopCard).radius, background: t.surface }}>
      <iframe
        src={page}
        title={name}
        sandbox={ARTIFACT_SANDBOX}
        referrerPolicy="no-referrer"
        onLoad={(event) => {
          if (sent.current) return;
          sent.current = true;
          event.currentTarget.contentWindow?.postMessage(artifactMessage(html), "*");
        }}
        style={{ display: "block", border: 0, width: Math.max(across, width / scale), height: height > 0 ? height / scale : "100%", transform: `scale(${scale})`, transformOrigin: "0 0" }}
      />
    </div>
  );
}

function HtmlStage({ item, phone }: Props) {
  const page = artifactFrameUrl();
  // Not read at all where it cannot run.
  const words = useOutputWords(page ? item.source : null);
  const poster = useSignedOutput(item.poster);
  if (page && !words.data) return <Waiting phone={phone} failed={words.isError} />;
  if (words.data?.secret) return <FileCard phone={phone} words={COPY.cardSecret} />;
  if (page && words.data) return <ArtifactFrame html={words.data.text} name={nameOfOutput(item)} page={page} phone={phone} />;
  if (poster.isLoading) return null;
  return <FileCard phone={phone} words={COPY.cardArtifact} poster={poster.data ? <Fitted src={poster.data} alt={COPY.pictureOf(nameOfOutput(item))} /> : undefined} />;
}

function PictureStage({ item, phone }: Props) {
  const signed = useSignedOutput(item.source);
  if (!signed.data) return <Waiting phone={phone} failed={signed.isError} />;
  return <Fitted src={signed.data} alt={item.words ?? nameOfOutput(item)} />;
}

/** A document's first page, as wide as an A4 page fitted to the height, paging down where it is taller than the stage. */
function DocumentStage({ item, phone, live }: Props) {
  const D = OUTPUT.document;
  const { el, height } = useRoom<HTMLDivElement>();
  const poster = useSignedOutput(item.poster);
  if (!item.poster || poster.isError) return <FileCard phone={phone} words={COPY.cardNoStage} />;
  return (
    <div ref={el} style={{ position: "relative", width: "100%", height: "100%", display: "flex", justifyContent: "center" }}>
      <div data-viewer-media="" data-viewer-scroll="edge" {...(live ? { "data-viewer-item-scroll": "" } : null)} style={{ width: Math.round((height * D.pageWidth) / D.pageHeight) || undefined, maxWidth: "100%", maxHeight: "100%", overflowY: "auto", overscrollBehavior: "contain", borderRadius: r.chip, alignSelf: "center" }}>
        {poster.data ? <img src={poster.data} alt={COPY.pictureOf(nameOfOutput(item))} draggable={false} style={{ display: "block", width: "100%", height: "auto" }} /> : null}
      </div>
      <span data-viewer-rest="" style={{ position: "absolute", bottom: D.labelUp, left: "50%", transform: "translateX(-50%)", padding: `${D.labelPaddingY}px ${D.labelPaddingX}px`, borderRadius: r.full, background: PICTURE_SHADE, color: PICTURE_INK, fontFamily: FIGTREE, fontSize: D.labelSize, lineHeight: "20px" }}>{COPY.page(1)}</span>
    </div>
  );
}

/** The browser's own range over the bars or the track, unseen until it has the focus: its keys, its press and its name are the browser's. */
function Position({ player, height }: { player: { at: number; length: number; seek: (to: number) => void }; height: number }) {
  const { state, handlers } = useInteractive<HTMLInputElement>();
  return (
    <span style={{ position: "absolute", left: 0, right: 0, top: "50%", height, marginTop: -height / 2, borderRadius: r.chip, ...ring(state.focusVisible) }}>
      <input
        type="range"
        aria-label={COPY.position}
        aria-valuetext={COPY.time(clock(player.at), clock(player.length))}
        min={0}
        max={player.length || 1}
        step="any"
        value={player.at}
        onChange={(event) => player.seek(Number(event.target.value))}
        {...handlers}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, opacity: 0, cursor: "pointer" }}
      />
    </span>
  );
}

function PlayButton({ playing, onPress, size, icon, style }: { playing: boolean; onPress: () => void; size: number; icon: number; style: CSSProperties }) {
  const { state, handlers } = useInteractive<HTMLButtonElement>();
  const label = playing ? COPY.pause : COPY.play;
  return (
    <button type="button" aria-label={label} title={label} data-hit="" onClick={onPress} {...handlers} style={{ appearance: "none", border: 0, margin: 0, padding: 0, width: size, height: size, flexShrink: 0, borderRadius: r.full, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", ...style, ...ring(state.focusVisible) }}>
      <MobileIcon name={playing ? "pause" : "play"} size={icon} />
    </button>
  );
}

const FLAT: readonly number[] = Array.from({ length: WAVE_BARS }, () => 0);
/** How many of the bars the phone has room for. */
const PHONE_BARS = 72;

function AudioStage({ item, phone, live }: Props) {
  const A = OUTPUT.audio;
  const signed = useSignedOutput(item.source);
  const wave = useWave(item.source);
  const player = usePlayer<HTMLAudioElement>(live);
  if (signed.isError) return <FileCard phone={phone} words={COPY.cardFailed} />;
  const all = wave.data ?? FLAT;
  const count = phone ? PHONE_BARS : all.length;
  // The phone's bar is the loudest of those it stands for.
  const bars = Array.from({ length: count }, (_, at) => Math.max(...all.slice(Math.floor((at * all.length) / count), Math.floor(((at + 1) * all.length) / count))));
  const tall = phone ? A.phoneWave : A.wave;
  const played = player.length > 0 ? player.at / player.length : 0;
  return (
    <div data-viewer-media="" style={{ ...card(phone), width: "100%", maxWidth: A.maxWidth, padding: phone ? A.phonePadding : A.padding, display: "flex", flexDirection: "column", gap: 18 }}>
      <audio ref={player.el} src={signed.data} preload="metadata" {...player.on} />
      <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
        <PlayButton playing={player.playing} onPress={player.toggle} size={A.play} icon={22} style={{ background: t.action, color: t.onAction }} />
        <div style={{ minWidth: 0 }}>
          {item.words ? <p style={{ margin: 0, fontSize: 15, lineHeight: "20px", fontWeight: 600, overflowWrap: "anywhere" }}>{item.words}</p> : null}
          <span style={mono(13)}>{COPY.time(clock(player.at), clock(player.length))}</span>
        </div>
      </div>
      <div style={{ position: "relative", height: tall }}>
        <div aria-hidden="true" data-wave={wave.data ? "read" : ""} style={{ display: "flex", alignItems: "center", height: "100%", gap: phone ? A.phoneBarGap : A.barGap }}>
          {bars.map((bar, at) => {
            const past = at < played * count;
            return <span key={at} style={{ flex: "1 1 0", minWidth: 1, height: Math.max(2, Math.round(bar * tall)), borderRadius: 2, background: past ? t.action : t.label, opacity: past ? 1 : 0.55 }} />;
          })}
        </div>
        <Position player={player} height={tall} />
      </div>
    </div>
  );
}

function VideoStage({ item, phone, live }: Props) {
  const V = OUTPUT.video;
  const signed = useSignedOutput(item.source);
  const poster = useSignedOutput(item.poster);
  const player = usePlayer<HTMLVideoElement>(live);
  if (!signed.data) return <Waiting phone={phone} failed={signed.isError} />;
  const played = player.length > 0 ? player.at / player.length : 0;
  return (
    <div data-viewer-media="" style={{ position: "relative", display: "flex", maxWidth: "100%", maxHeight: "100%", overflow: "hidden", borderRadius: V.radius, color: PICTURE_INK }}>
      <video ref={player.el} src={signed.data} poster={poster.data} playsInline preload="metadata" aria-label={item.words ?? nameOfOutput(item)} onClick={player.toggle} {...player.on} style={{ display: "block", maxWidth: "100%", maxHeight: "100%", minHeight: 0 }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: `${V.controlsTop}px ${V.controlsX}px ${V.controlsBottom}px`, background: `linear-gradient(to top, ${PICTURE_SHADE}, transparent)`, display: "flex", alignItems: "center", gap: 12 }}>
        <PlayButton playing={player.playing} onPress={player.toggle} size={28} icon={20} style={{ background: "transparent", color: "inherit" }} />
        <span style={{ position: "relative", flex: "1 1 auto", height: V.track, borderRadius: r.full, background: PROGRESS_TRACK }}>
          <span aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${played * 100}%`, borderRadius: r.full, background: PICTURE_INK }} />
          <Position player={player} height={24} />
        </span>
        <span style={{ ...mono(12), color: "inherit" }}>{COPY.time(clock(player.at), clock(player.length))}</span>
      </div>
    </div>
  );
}

const STAGES = { text: TextStage, html: HtmlStage, picture: PictureStage, document: DocumentStage, audio: AudioStage, video: VideoStage } as const;

export function OutputStage(props: Props) {
  const { item, phone } = props;
  if (item.stage === "file") return <FileCard phone={phone} words={item.source ? COPY.cardNoStage : COPY.cardNoFile} />;
  const Stage = STAGES[item.stage];
  return (
    <div data-output-stage={item.stage} style={{ width: "100%", height: "100%", minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Stage {...props} />
    </div>
  );
}
