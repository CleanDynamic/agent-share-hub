/**
 * VW-03: an output's file: its signed address, its words, its bytes, and its download.
 *
 * AN ARTIFACT IS NEVER GIVEN A PAGE OF THE SITE'S OWN (README Decision 5). Its words are read as text here, and only the page at
 * `VITE_ARTIFACT_FRAME_URL`, on another origin and in a sandbox, runs them. What is downloaded is always plain bytes to the browser, so
 * nothing here makes an address that would open as a page.
 */

import { saveBlob } from "@/lib/saveText";
import { scanForSecrets } from "@/lib/secrets/scan";
import { signedMediaUrl, type MediaRef } from "./media";

/** The file's own address, signed for an hour. */
export const signOutput = (source: MediaRef): Promise<string> => signedMediaUrl(source, { width: "original" });

async function fetchOutput(source: MediaRef): Promise<Response> {
  const response = await fetch(await signOutput(source));
  if (!response.ok) throw new Error(`The file answered ${response.status}`);
  return response;
}

export interface OutputWords {
  text: string;
  /** It holds something that looks like a key. An artifact that does is not shown and not handed on. */
  secret: boolean;
}

export async function readOutputWords(source: MediaRef): Promise<OutputWords> {
  const text = await (await fetchOutput(source)).text();
  return { text, secret: scanForSecrets(text).length > 0 };
}

export const readOutputBytes = async (source: MediaRef): Promise<ArrayBuffer> => (await fetchOutput(source)).arrayBuffer();

export async function downloadOutput(source: MediaRef, name: string): Promise<void> {
  saveBlob(new Blob([await readOutputBytes(source)], { type: "application/octet-stream" }), name);
}

/** How many bars a waveform is worked out in; a narrower one is drawn from the same bars. */
export const WAVE_BARS = 180;

/** Each bar's height, 0 to 1, from the loudest moment in its share of the sound; the loudest bar is 1. PURE. */
export function waveOf(samples: ArrayLike<number>, bars: number = WAVE_BARS): number[] {
  const share = samples.length / bars;
  const out = Array.from({ length: bars }, (_, bar) => {
    let most = 0;
    for (let i = Math.floor(bar * share); i < Math.floor((bar + 1) * share); i++) most = Math.max(most, Math.abs(samples[i]));
    return most;
  });
  const top = Math.max(...out);
  return top > 0 ? out.map((bar) => bar / top) : out;
}

/** The waveform of an audio file, worked out in the browser. Throws where the browser cannot read the file. */
export async function readWave(source: MediaRef): Promise<number[]> {
  const bytes = await readOutputBytes(source);
  // 8 kHz is plenty for the bars, and keeps a long call small once decoded.
  const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(bytes);
  return waveOf(sound.getChannelData(0));
}
