// TEST ONLY (VW-00 Part 2). None of this is real and none of it belongs in the product: only the walks in this folder read it.
//
// What the five-viewers walk adds to the BP fixture (`e2e/build-page/build.ts`), which has no video, audio or PDF, no second
// version of a file, no address on its result and no rebuild. The words and rows are the films' own
// (design/reference/viewers/source/assets/five-viewers-data.json). The prompt that builds a viewer may shape its rows here
// to what its reader settles on.
import { readFileSync } from "node:fs";

import { AMARA, BUILD, N, PRIYA, S, media, nodes, posted } from "../build-page/build";

export const ASSETS = "design/reference/viewers/source/assets";

interface FilmData {
  engine: string;
  earlier: string;
  rules: string[][];
  wave: number[];
  cols: string[];
  rows: string[][];
  rebuild: { was: string; now: string }[];
}
const data = JSON.parse(readFileSync(`${ASSETS}/five-viewers-data.json`, "utf8")) as FilmData;

type Row = (typeof nodes)[number];
const id = (n: number) => `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mediaId = (n: number) => `41000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const T = nodes[0].created_at;

/* ── Outputs ── */

/** The outputs in step order, by the kind of stage each needs. The first three are the BP fixture's own files. */
export const OUTPUTS = {
  text: { node: N[3], name: "iht-rules-2026-27.md", mime: "text/markdown" },
  // Stored as text/plain, as the site stores every page (`src/lib/build/media.ts`), so storage never serves one that runs.
  html: { node: N[18], name: "iht-desk-calculator.html", mime: "text/plain" },
  picture: { node: N[21], name: "waterfall-style-3.png", mime: "image/png" },
  document: { node: id(102), name: "estate-letter-C-0147.pdf", mime: "application/pdf" },
  audio: { node: id(103), name: "sign-off-call.wav", mime: "audio/wav" },
  video: { node: id(104), name: "desk-walkthrough.mp4", mime: "video/mp4" },
} as const;
export type OutputKey = keyof typeof OUTPUTS;
export const OUTPUT_ORDER: readonly OutputKey[] = ["text", "html", "picture", "document", "audio", "video"];

const kindOf = (mime: string) => (/^(image|video|audio)\//.exec(mime)?.[1] ?? "file");
const outputMedia = OUTPUT_ORDER.map((key, i) => ({
  id: mediaId(i + 1), build_id: BUILD, node_id: OUTPUTS[key].node, bucket: "build-media", path: `${BUILD}/${OUTPUTS[key].name}`,
  kind: kindOf(OUTPUTS[key].mime), mime: OUTPUTS[key].mime, bytes: 100_000, width: key === "picture" ? 1520 : null, height: key === "picture" ? 802 : null,
  duration: key === "audio" || key === "video" ? 8 : null, poster_path: key === "document" ? `${BUILD}/letter/page-1.png` : null, created_at: T, post_position: null, post_text: null,
}));
export const viewerMedia = [...media, ...outputMedia];

/* ── The nodes ── */

const made = (n: number, session: string, payload: Record<string, unknown>, type = "document"): Row => ({
  ...nodes[0], id: id(n), type, title: type === "code" ? String(payload.filename) : null, position: 200 + n, payload: { ...payload, session },
});

/** `iht.ts` as it stood when Step 6 made it is the BP fixture's own node; "Find the edge cases a banker will meet" makes this one from it. */
export const ENGINE_BEFORE = N[10];
export const ENGINE_NOW = id(101);

/** Another origin, answered by the walk (`serveViewerAssets`): the live result is somebody's deployed page, never the site's. */
export const LIVE_URL = "https://desk.example/iht-desk-calculator.html";

const changes: Record<string, Record<string, unknown>> = {
  [ENGINE_BEFORE]: { source: data.earlier },
  [N[4]]: { record_count: 240, columns: data.cols, sample: data.rows.map((row) => row.join(",")) },
  [N[26]]: { url: LIVE_URL, uses: [{ kind: "output", node_id: N[18] }] },
  ...Object.fromEntries(OUTPUT_ORDER.map((key, i) => [OUTPUTS[key].node, { media_id: mediaId(i + 1), mime: OUTPUTS[key].mime }])),
};

export const viewerNodes: Row[] = [
  ...nodes,
  made(101, S.edges, { source: data.engine, language: "ts", filename: "src/engine/iht.ts", tool: "cursor", made_by: N[13], based_on: ENGINE_BEFORE }, "code"),
  made(102, S.rollout, { step: true, title: OUTPUTS.document.name, size: 148_000, made_by: N[22], summary: "The first letter the agent drafted" }),
  made(103, S.rollout, { step: true, title: OUTPUTS.audio.name, size: 176_000, made_by: N[25], summary: "Sign-off call with the tax specialist" }),
  made(104, S.rollout, { step: true, title: OUTPUTS.video.name, size: 1_200_000, made_by: N[25], summary: "The calculator, walked through" }),
].map((node) => (changes[node.id] ? { ...node, payload: { ...node.payload, ...changes[node.id] } } : node));

/* ── The rebuild ── */

const REBUILD = "10000000-0000-4000-8000-000000000099";
/** The rebuild's own copy of a node. */
export const rebuiltId = (nodeId: string) => nodeId.replace(/^30000000/, "31000000");
/** A build's row or nodes as its rebuild holds them: each reference to a node points at the rebuild's own copy. */
const rebuilt = <V>(value: V): V => JSON.parse(JSON.stringify(value).replace(/30000000-0000/g, "31000000-0000")) as V;

/** The three steps Priya changed, first to last, and the payload key each changed. */
export const CHANGED = [
  { node: N[17], key: "text" },
  { node: N[20], key: "text" },
  { node: N[22], key: "system_prompt" },
] as const;

export const rebuild = { ...rebuilt(posted), id: REBUILD, slug: "iht-desk-calculator-edinburgh", title: "Inheritance tax desk calculator, Edinburgh desk", creator_id: PRIYA.id, maker: PRIYA, parent_build_id: posted.id, source_title_at_fork: posted.title, source_handle_at_fork: AMARA.username, rebuild_note: "Same rules; our desk's Excel export, sign-off and house colours.", published_at: "2026-12-09T10:00:00Z" };

export const rebuildNodes = rebuilt(viewerNodes).map((node) => {
  const at = CHANGED.findIndex((change) => rebuiltId(change.node) === node.id);
  return { ...node, build_id: REBUILD, payload: at < 0 ? node.payload : { ...node.payload, [CHANGED[at].key]: String(node.payload[CHANGED[at].key]).replace(data.rebuild[at].was, data.rebuild[at].now) } };
});

/* ── The bytes ── */

const rulesText = ["# Every inheritance tax rule a 2026/27 estate can meet", "", "| Rule | Figure | When | gov.uk page |", "| --- | --- | --- | --- |", ...data.rules.map((row) => `| ${row.join(" | ")} |`), "", "Flagged as uncertain: how the nil-rate band is shared between the free estate and a pension.", ""].join("\n");

/** Eight seconds of a quiet tone that follows the film's waveform: 8 kHz, mono, 16 bit. The film's own audio was never made. */
function toneOf(wave: readonly number[]): Buffer {
  const rate = 8000;
  const samples = rate * 8;
  const out = Buffer.alloc(44 + samples * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(36 + samples * 2, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) out.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 180 * i) / rate) * 8000 * wave[Math.floor((i / samples) * wave.length)]), 44 + i * 2);
  return out;
}

/**
 * What storage answers for each made-up output, by the end of its path. The PDF is not here: only its two pages exist, as
 * pictures (`assets/letter/`). The video is the recording `assets/record-walkthrough.mjs.txt` makes, encoded beside its
 * frames; it is not in the repository, so VW-03 makes it before it runs the walk.
 */
export const VIEWER_BYTES: Record<string, { type: string; body: () => Buffer | string }> = {
  "iht-rules-2026-27.md": { type: "text/markdown; charset=utf-8", body: () => rulesText },
  "iht-desk-calculator.html": { type: "text/plain; charset=utf-8", body: () => readFileSync(`${ASSETS}/iht-desk-calculator.html`) },
  "waterfall-style-3.png": { type: "image/png", body: () => readFileSync(`${ASSETS}/waterfall-style-3.png`) },
  "letter/page-1.png": { type: "image/png", body: () => readFileSync(`${ASSETS}/letter/page-1.png`) },
  "letter/page-2.png": { type: "image/png", body: () => readFileSync(`${ASSETS}/letter/page-2.png`) },
  "sign-off-call.wav": { type: "audio/wav", body: () => toneOf(data.wave) },
  "desk-walkthrough.mp4": { type: "video/mp4", body: () => readFileSync("design/audits/vw/walk/desk-walkthrough.mp4") },
};
