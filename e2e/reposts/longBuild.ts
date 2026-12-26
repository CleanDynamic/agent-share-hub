// RP-07: a build with long sessions, for the session viewer's checks: one step with six pictures; three steps, one of which printed 5,000
// lines and wrote a file of 260; and eighty steps. Rows as the database holds them, laid over the sample community's. All of it made up.

export const LONG = { slug: "meter-readings", id: "b7000000-0000-4000-8000-000000000001" } as const;
export const LONG_SESSION = { pictures: "rp07-pictures", output: "rp07-output", eighty: "rp07-eighty" } as const;
const T = "2026-12-20T09:00:00Z";
const id = (kind: number, n: number) => `b7000000-0000-4000-800${kind}-${String(n).padStart(12, "0")}`;
/** The steps, by their number on the page: 1, then 2 to 4, then 5 to 84. */
export const longStep = (number: number) => id(1, number);
export const PRINTED = 5000;
export const WROTE = 260;

type Row = Record<string, unknown>;
const TITLES = ["Read the meter's log", "Find the gap in the readings", "Fill the gap from the meter beside it", "Say why the reading jumped", "Write the note for the engineer"];

export function longBuild(owner: string): { build: Row; nodes: Row[]; media: Row[]; sessions: Row[] } {
  const nodes: Row[] = [];
  const row = (nodeId: string, type: string, title: string | null, session: string, payload: Row) =>
    nodes.push({ id: nodeId, build_id: LONG.id, parent_id: null, position: nodes.length, type, title, note: null, payload: { session, ...payload }, source_ref: null, event_id: null, is_gap: false, created_at: T, contributor_id: null });

  // Session 1: one step, six pictures.
  const pictures = Array.from({ length: 6 }, (_, at) => ({ node: id(2, at + 1), media: id(3, at + 1), name: `meter-${at + 1}.jpg` }));
  row(longStep(1), "prompt", "Read the numbers off six photographs", LONG_SESSION.pictures, {
    text: "Here are six photographs of our gas meters. Read the five black digits off each one and leave the red ones out. If a digit is between two numbers, take the lower one and say so.",
    reply: "Read all six. Meter 4's last digit is between 7 and 8, so I took 7.",
    model: "Opus 5.5",
    uses: pictures.map(({ node }) => ({ kind: "file", node_id: node })),
  });
  for (const { node, media, name } of pictures) row(node, "document", null, LONG_SESSION.pictures, { title: name, media_id: media, mime: "image/jpeg", size: 240_000, attached: true });

  // Session 2: three steps, one with 5,000 lines printed and a file of 260 lines.
  row(longStep(2), "prompt", "Load a year of readings", LONG_SESSION.output, { text: "Load every reading in readings-2025.csv into the table. Print each one as it goes in, so I can see where it stops if it stops.", reply: "All 5,000 are in.", model: "Opus 5.5" });
  row(id(4, 1), "command", "npm run load", LONG_SESSION.output, {
    made_by: longStep(2), order: 1, command: "npm run load -- readings-2025.csv", requested_by: "harness", harness: "claude-code", end: { kind: "exit", code: 0 }, duration_ms: 41_000,
    output: { text: Array.from({ length: PRINTED }, (_, at) => `reading ${String(at + 1).padStart(4, "0")}  meter ${(at % 62) + 1}  ${(1000 + at * 3).toLocaleString("en-GB")} m3  stored`).join("\n"), lines: PRINTED },
  });
  row(id(4, 2), "code", "src/load.ts", LONG_SESSION.output, { made_by: longStep(2), order: 2, filename: "src/load.ts", language: "ts", tool: "claude-code", source: Array.from({ length: WROTE }, (_, at) => `export const METER_${at + 1} = { floor: ${(at % 9) + 1}, serial: "GB-${1000 + at}", readings: "readings-2025.csv", since: "2025-01-01" };`).join("\n") });
  row(longStep(3), "eval_run", "Every meter has twelve months", LONG_SESSION.output, { tested: "Counts the months each meter has a reading for", passing: "Every meter has twelve", on_fail: "Meters 9 and 31 had eleven. Their December came in January's file.", status: "pass", passed: 62, total: 62 });
  row(longStep(4), "prompt", "Say what was left out", LONG_SESSION.output, { text: "Which rows did you leave out, and why?", reply: "None.", model: "Opus 5.5" });

  // Session 3: eighty steps.
  for (let at = 0; at < 80; at += 1) {
    const meter = Math.floor(at / TITLES.length) + 1;
    row(longStep(at + 5), "prompt", `${TITLES[at % TITLES.length]}, meter ${meter}`, LONG_SESSION.eighty, {
      text: `${TITLES[at % TITLES.length]} for meter ${meter}. ${"Keep the units in cubic metres and say which day each figure is from. ".repeat((at % 4) + 1)}`.trim(),
      reply: "Done. The figures are in the table, with the day beside each one.",
      model: "Sonnet 5.5",
    });
  }

  const meta = {
    [LONG_SESSION.pictures]: { tool: "claude", model: "Opus 5.5", date: "2026-12-18", title: "Six photographs" },
    [LONG_SESSION.output]: { tool: "claude-code", model: "Opus 5.5", date: "2026-12-19", title: "A year of readings" },
    [LONG_SESSION.eighty]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-12-20", title: "Meter by meter" },
  };
  const order = Object.values(LONG_SESSION);
  return {
    build: {
      id: LONG.id, creator_id: owner, slug: LONG.slug, title: "Gas meter readings, checked", outcome: null, shape: "app", status: "published", completeness: 0, hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null,
      made_with: ["claude", "claude-code"], created_at: T, updated_at: T, published_at: T, post_doc: null, rebuild_count: 0, like_count: 0, comment_count: 0, save_count: 0, allow_as_post_source: true,
      making: { sessions: [], session_order: order, sessions_meta: meta, session_tools: Object.fromEntries(order.map((key) => [key, meta[key].tool])) },
    },
    nodes,
    media: pictures.map(({ node, media }) => ({ id: media, build_id: LONG.id, node_id: node, bucket: "build-media", path: `${LONG.id}/print.jpg`, kind: "image", mime: "image/jpeg", bytes: 240_000, width: 1191, height: 1685, duration: null, poster_path: null, created_at: T, post_position: null, post_text: null })),
    sessions: order.map((session_key, position) => ({ build_id: LONG.id, session_key, import_id: null, position, collapsed: false })),
  };
}
