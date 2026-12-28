// outputViewerCopy: every word the output viewer says that the site does not already say elsewhere (VW-03). Sentence case, no em dashes.

import type { OutputItem } from "@/lib/build/outputItems";
import { formatSize } from "@/lib/build/readerSteps";
import { WORK_COPY } from "@/lib/social/work";
import { metaLine } from "@/components/post/media/viewerCopy";

const KIND: Readonly<Record<string, string>> = {
  md: "Markdown", markdown: "Markdown", txt: "Text", log: "Text", csv: "CSV", tsv: "TSV", json: "JSON", yaml: "YAML", yml: "YAML", html: "HTML artifact", htm: "HTML artifact",
  pdf: "PDF", xlsx: "Spreadsheet", xls: "Spreadsheet", ods: "Spreadsheet", docx: "Word document", doc: "Word document", pptx: "Slides", zip: "ZIP archive",
};
const STAGE = { text: "Text", html: "HTML artifact", picture: "Picture", document: "Document", audio: "Audio", video: "Video", file: "File" } as const;

export const OUTPUT_VIEWER_COPY = {
  close: "Close",
  previous: "Previous output",
  next: "Next output",
  panel: "The output",
  download: "Download",
  step: (number: string) => `Step ${number}`,
  madeBy: (number: string) => `Made by Step ${number}`,
  /** In the context line, after the piece's own place. */
  andMadeBy: (number: string) => `made by Step ${number}`,
  noStep: "Not from a step",
  fromComment: "From a comment",
  worksHere: "works here",
  page: (n: number) => `Page ${n}`,
  pictureOf: (name: string) => `A picture of ${name}`,
  play: "Play",
  pause: "Pause",
  /** The range under the sound or the video. */
  position: "Position",
  time: (at: string, of: string) => `${at} / ${of}`,
  /** The file's card. */
  cardNoFile: "Only the name and size of this file were added.",
  cardNoStage: "This kind of file can't be shown here.",
  cardArtifact: "This artifact can't be shown here.",
  cardSecret: "This file holds something that looks like a key, so it isn't shown.",
  cardFailed: "The file couldn't be opened.",
  downloadFailed: "The file didn't download.",
  gone: "This output is no longer there.",
  failed: "Couldn't open the output. Try again.",
} as const;

/** "Markdown", "HTML artifact", "Picture". */
export const kindOfOutput = (item: Pick<OutputItem, "ending" | "stage">): string => KIND[item.ending] ?? STAGE[item.stage];

/** What an output is called: its file name, or a comment's "File · .pdf". */
export function nameOfOutput(item: OutputItem): string {
  if (item.name) return item.name;
  const kind = WORK_COPY.fileKind[item.stage === "picture" ? "image" : item.stage === "video" ? "video" : "file"];
  return item.ending ? `${kind} · .${item.ending}` : kind;
}

/** "HTML artifact · 93.8 KB · works here". */
export const metaOfOutput = (item: OutputItem, runs: boolean): string | null => metaLine([item.name ? kindOfOutput(item) : null, formatSize(item.size), runs ? OUTPUT_VIEWER_COPY.worksHere : null]);

/** "0:07", "12:04". */
export const clock = (seconds: number): string => {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};
