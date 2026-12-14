// MV-00: three more builds for the Map, each its own shape and colours, from design/prompts/mv-series/source/builds.ts.txt.
// Hypothetical data only. `map_lines` is dropped (the MV README has no thicker lines). No Playwright import: the dev page reads
// this file too.
import { ME } from "./build";

type Kind = "prompt" | "document" | "code" | "dataset" | "eval_run" | "manual_step" | "integration" | "agent_config" | "system_prompt";
/** One step: its kind, title, words, moment, what it made (outputs, no moment of their own) and which earlier outputs it uses. */
interface StepSpec { kind: Kind; title: string; text?: string; moment: number; makes?: [Kind, string][]; uses?: string[]; extra?: Record<string, unknown> }
interface SessionSpec { tool: string; model: string; date: string; title: string; part: string; withAbove?: boolean; description?: string; picture?: string; layout?: "stack" | "centre" | "picture" | "picture-left"; align?: "left" | "centre" | "right" | "full"; fill?: string; steps: StepSpec[] }
interface BuildSpec { n: number; slug: string; title: string; outcome: string; parts: [string, string][]; canvas: string; sessions: SessionSpec[] }

const T = "2026-11-20T09:00:00Z";
const pad = (n: number) => String(n).padStart(12, "0");

export function makeBuild(spec: BuildSpec) {
  const buildId = `10000000-0000-4000-8000-0000000000b${spec.n}`;
  const key = (i: number) => `typed-2000000${spec.n}-0000-4000-8000-${pad(i + 1)}`;
  let seq = 0;
  const nid = () => `3000000${spec.n}-0000-4000-8000-${pad(++seq)}`;
  const nodes: Record<string, unknown>[] = [];
  const named = new Map<string, string>(); // output title -> node id
  const moments: Record<string, number> = {};
  const boxes: Record<string, unknown> = {};
  const meta: Record<string, unknown> = {};
  spec.sessions.forEach((s, i) => {
    const k = key(i);
    meta[k] = { tool: s.tool, model: s.model, date: s.date, title: s.title, workstream: s.part, ...(s.withAbove ? { withAbove: true } : null), messages: 6 + i };
    boxes[k] = { description: s.description, picture: s.picture, layout: s.layout, align: s.align, fill: s.fill };
    for (const st of s.steps) {
      const id = nid();
      moments[id] = st.moment;
      const uses = (st.uses ?? []).map((name) => named.get(name)).filter(Boolean).map((node_id) => ({ kind: "output", node_id }));
      const payload: Record<string, unknown> = { session: k, ...(st.extra ?? {}) };
      if (st.kind === "prompt" || st.kind === "system_prompt") Object.assign(payload, { model: s.model, text: st.text ?? st.title, uses });
      // MV-01 answer 1: a system prompt added from Add is a tile (`step: true`, CA-15 P9), so the List and the Map both draw it,
      // even in a session that holds nothing else (the newsletter's House style).
      if (st.kind === "system_prompt") payload.step = true;
      if (st.kind === "eval_run") Object.assign(payload, { tested: st.text ?? st.title, passing: "Every case passes", status: "pass", uses });
      if (st.kind === "manual_step") Object.assign(payload, { text: st.text ?? st.title, tool: s.tool });
      if (st.kind === "dataset") Object.assign(payload, { step: true, description: st.text ?? st.title, format: "csv", columns: ["id", "value"] });
      if (st.kind === "integration") Object.assign(payload, { step: true, service: st.title, connection: "mcp", scopes: st.text ?? "" });
      if (st.kind === "agent_config") Object.assign(payload, { model: s.model, system_prompt: st.text ?? st.title, uses, trigger: { kind: "event", detail: "a new item arrives" } });
      nodes.push({ id, build_id: buildId, parent_id: null, position: nodes.length, type: st.kind, title: st.title, note: null, payload, source_ref: null, event_id: null, is_gap: false, created_at: T });
      for (const [kind, name] of st.makes ?? []) {
        const oid = nid();
        named.set(name, oid);
        const op: Record<string, unknown> = { session: k, made_by: id };
        if (kind === "code") Object.assign(op, { filename: name, language: "ts", source: `// ${name}\nexport {};\n`, tool: s.tool });
        else Object.assign(op, { step: true, title: name, size: 24_000, summary: `Made by ${st.title}` });
        nodes.push({ id: oid, build_id: buildId, parent_id: null, position: nodes.length, type: kind, title: kind === "code" ? name : null, note: null, payload: op, source_ref: null, event_id: null, is_gap: false, created_at: T });
      }
    }
  });
  const order = spec.sessions.map((_, i) => key(i));
  const making = {
    sessions: [],
    workstreams: spec.parts.map(([k, name]) => ({ key: k, name })),
    part_labels: "numbers",
    session_order: order,
    sessions_meta: meta,
    map_moments: moments,
    map_boxes: boxes,
    map_canvas: spec.canvas,
  };
  const build = {
    id: buildId, creator_id: ME, slug: spec.slug, title: spec.title, outcome: spec.outcome, shape: "app", status: "published", completeness: 0,
    hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null, made_with: [...new Set(spec.sessions.map((s) => s.tool))],
    created_at: T, updated_at: T, published_at: "2026-12-01T10:00:00Z", making,
  };
  const sessions = order.map((k, i) => ({ build_id: buildId, session_key: k, import_id: null, position: i, collapsed: false }));
  return { build, nodes, sessions };
}

/* A newsletter made from a podcast every week: automation, a light canvas in amber. */
export const newsletter = makeBuild({
  n: 2, slug: "podcast-to-newsletter", title: "Podcast to weekly newsletter", canvas: "paper",
  outcome: "Every Friday's episode becomes Monday's newsletter: transcript, draft, cover art, an editor's read, then sent.",
  parts: [["c", "Capture"], ["w", "Write"], ["s", "Send"]],
  sessions: [
    { tool: "n8n", model: "Workflow", date: "2026-11-17", title: "Episode watcher", part: "c", fill: "amber", align: "left", description: "Watches the feed and starts the week's run when a new episode lands.", steps: [
      { kind: "integration", title: "Podcast RSS feed", text: "Polls the feed every hour", moment: 1 },
      { kind: "prompt", title: "Pull the new episode and its show notes", moment: 2, makes: [["document", "episode-142.mp3"]] },
    ] },
    { tool: "claude", model: "Opus 5.5", date: "2026-11-17", title: "House style", part: "c", withAbove: true, fill: "amber", align: "left", description: "The voice every issue is written in, kept once.", steps: [
      { kind: "system_prompt", title: "The newsletter's voice", text: "Write like the hosts talk: warm, concrete, no hype. British English. 600 words at most.", moment: 1 },
    ] },
    { tool: "elevenlabs", model: "Scribe", date: "2026-11-18", title: "Transcript", part: "w", fill: "none", description: "Speaker-labelled transcript with timestamps.", steps: [
      { kind: "prompt", title: "Transcribe with both speakers named", moment: 3, uses: ["episode-142.mp3"], makes: [["document", "transcript-142.md"]] },
    ] },
    { tool: "claude", model: "Sonnet 5.5", date: "2026-11-19", title: "Draft the issue", part: "w", fill: "amber", layout: "picture", picture: "newsletter.jpg", description: "Three ideas from the episode, each with the line it came from.", steps: [
      { kind: "prompt", title: "Pick three ideas and draft the issue", moment: 4, uses: ["transcript-142.md"], makes: [["document", "issue-142.md"]] },
      { kind: "eval_run", title: "Under 600 words, every quote checked", moment: 5, uses: ["issue-142.md"] },
    ] },
    { tool: "chatgpt", model: "GPT Image 2", date: "2026-11-19", title: "Cover art", part: "w", withAbove: true, fill: "none", layout: "picture", picture: "cover.jpg", description: "One square cover in the show's colours.", steps: [
      { kind: "prompt", title: "A square cover from the episode title", moment: 4, makes: [["document", "cover-142.png"]] },
    ] },
    { tool: "notion", model: "Review", date: "2026-11-20", title: "Editor's read", part: "s", fill: "amber", align: "centre", description: "A person reads it before it goes.", steps: [
      { kind: "manual_step", title: "Read, fix and approve in Notion", text: "Open the draft page\nFix anything that sounds wrong\nTick Approved", moment: 6 },
    ] },
    { tool: "n8n", model: "Workflow", date: "2026-11-24", title: "Send", part: "s", fill: "amber", align: "centre", description: "Sends at 7am on Monday to the list.", steps: [
      { kind: "prompt", title: "Send the approved issue with its cover", moment: 7, uses: ["issue-142.md", "cover-142.png"] },
    ] },
  ],
});

/* A long coding build: a CLI moved to typed config. Slate canvas, blue boxes. */
const cliSessions: SessionSpec[] = [
  { tool: "claude-code", model: "Opus 5.5", date: "2026-11-03", title: "Read the codebase", part: "a", fill: "blue", description: "Map every place config is read today.", steps: [
    { kind: "prompt", title: "List every config read and its default", moment: 1, makes: [["document", "config-audit.md"]] },
    { kind: "prompt", title: "Group the reads by command", moment: 2, uses: ["config-audit.md"], makes: [["document", "config-by-command.md"]] },
  ] },
  { tool: "cursor", model: "GPT-5.5", date: "2026-11-03", title: "Old issues", part: "a", withAbove: true, fill: "none", description: "What users have tripped over.", steps: [
    { kind: "prompt", title: "Summarise the 40 config issues", moment: 1, makes: [["document", "config-issues.md"]] },
  ] },
  { tool: "claude-code", model: "Opus 5.5", date: "2026-11-04", title: "The schema", part: "b", fill: "blue", align: "full", description: "One zod schema, every key typed and documented.", steps: [
    { kind: "prompt", title: "Write the schema from the audit", moment: 3, uses: ["config-by-command.md", "config-issues.md"], makes: [["code", "src/config/schema.ts"]] },
    { kind: "prompt", title: "Add the migration from v1 files", moment: 4, uses: ["src/config/schema.ts"], makes: [["code", "src/config/migrate.ts"]] },
    { kind: "eval_run", title: "Every v1 fixture loads", moment: 5, uses: ["src/config/migrate.ts"] },
  ] },
  { tool: "codex", model: "GPT-5.3-Codex", date: "2026-11-05", title: "Wire the commands", part: "b", fill: "blue", description: "Each command reads the typed config.", steps: [
    { kind: "prompt", title: "Replace reads in build and serve", moment: 6, uses: ["src/config/schema.ts"], makes: [["code", "src/commands/build.ts"]] },
    { kind: "prompt", title: "Replace reads in deploy and init", moment: 7, uses: ["src/config/schema.ts"], makes: [["code", "src/commands/deploy.ts"]] },
  ] },
  { tool: "cursor", model: "GPT-5.5", date: "2026-11-05", title: "Tests", part: "b", withAbove: true, fill: "none", description: "Tests written alongside the commands.", steps: [
    { kind: "prompt", title: "Tests for build and serve", moment: 6, uses: ["src/config/schema.ts"], makes: [["code", "test/build.test.ts"]] },
    { kind: "prompt", title: "Tests for deploy and init", moment: 7, makes: [["code", "test/deploy.test.ts"]] },
    { kind: "eval_run", title: "312 tests pass", moment: 8, uses: ["test/build.test.ts", "test/deploy.test.ts"] },
  ] },
  { tool: "claude-code", model: "Sonnet 5.5", date: "2026-11-06", title: "Errors people can read", part: "c", fill: "blue", align: "centre", description: "A wrong key says which file, which line and what to write.", steps: [
    { kind: "prompt", title: "Turn schema errors into plain messages", moment: 9, uses: ["src/config/schema.ts"], makes: [["code", "src/config/errors.ts"]] },
    { kind: "eval_run", title: "Every error names the file and line", moment: 10, uses: ["src/config/errors.ts"] },
  ] },
  { tool: "codex", model: "GPT-5.3-Codex", date: "2026-11-07", title: "Docs", part: "c", fill: "none", description: "The reference page made from the schema.", steps: [
    { kind: "prompt", title: "Generate the config reference", moment: 11, uses: ["src/config/schema.ts"], makes: [["document", "docs/config.md"]] },
  ] },
  { tool: "claude", model: "Opus 5.5", date: "2026-11-08", title: "Release notes", part: "c", fill: "none", description: "What changes for people upgrading.", steps: [
    { kind: "prompt", title: "Write the upgrade notes", moment: 12, uses: ["src/config/migrate.ts", "docs/config.md"], makes: [["document", "UPGRADING.md"]] },
  ] },
  { tool: "claude-code", model: "Haiku 5.5", date: "2026-11-10", title: "Release", part: "d", fill: "blue", align: "centre", description: "Version, changelog, tag.", steps: [
    { kind: "prompt", title: "Bump to 3.0 and write the changelog", moment: 13, uses: ["UPGRADING.md"], makes: [["document", "CHANGELOG.md"]] },
    { kind: "manual_step", title: "Tag and publish to npm", text: "git tag v3.0.0\nnpm publish", moment: 14 },
  ] },
];
export const cli = makeBuild({
  n: 3, slug: "cli-typed-config", title: "Typed config for an open-source CLI", canvas: "slate",
  outcome: "A CLI's 60 loose config reads replaced by one typed schema, with a migration, readable errors and generated docs.",
  parts: [["a", "Understand"], ["b", "Schema and commands"], ["c", "Errors and docs"], ["d", "Release"]],
  sessions: cliSessions,
});

/* Launch visuals for a coffee roaster: images in parallel, a plum canvas in violet. */
export const launch = makeBuild({
  n: 4, slug: "roaster-spring-launch", title: "Spring launch visuals for a coffee roaster", canvas: "#1D1922",
  outcome: "A moodboard, three label designs, a poster and six social posts for a single-origin spring release.",
  parts: [["m", "Direction"], ["d", "Designs"], ["o", "Out"]],
  sessions: [
    { tool: "claude", model: "Opus 5.5", date: "2026-11-11", title: "The brief", part: "m", fill: "violet", align: "left", description: "Tasting notes, audience and the three words the release should feel like.", steps: [
      { kind: "prompt", title: "Turn the roaster's notes into a brief", moment: 1, makes: [["document", "brief.md"]] },
    ] },
    { tool: "midjourney", model: "v8", date: "2026-11-11", title: "Moodboard", part: "m", withAbove: true, fill: "none", layout: "picture", picture: "mood.jpg", description: "Spring light, paper textures, pale greens.", steps: [
      { kind: "prompt", title: "Twelve images for the mood", moment: 1, makes: [["document", "moodboard.png"]] },
      { kind: "prompt", title: "Four more in the chosen direction", moment: 2, makes: [["document", "direction.png"]] },
    ] },
    { tool: "chatgpt", model: "GPT-5.5", date: "2026-11-12", title: "Names and lines", part: "d", fill: "violet", align: "right", description: "A name for the release and a line for each post.", steps: [
      { kind: "prompt", title: "Ten names, then the short list", moment: 3, uses: ["brief.md"], makes: [["document", "names.md"]] },
    ] },
    { tool: "figma", model: "Figma Make", date: "2026-11-12", title: "Labels", part: "d", withAbove: true, fill: "violet", layout: "picture-left", picture: "labels.jpg", description: "Three label designs on the bag's dieline.", steps: [
      { kind: "prompt", title: "Three labels from the direction", moment: 3, uses: ["direction.png", "brief.md"], makes: [["document", "labels.fig"]] },
      { kind: "manual_step", title: "Print and pick one with the roaster", text: "Print all three\nPick one at the roastery", moment: 4 },
    ] },
    { tool: "canva", model: "Magic Design", date: "2026-11-14", title: "Poster and posts", part: "o", fill: "none", layout: "picture", picture: "poster.jpg", description: "One A2 poster and six square posts in the chosen label's style.", steps: [
      { kind: "prompt", title: "The A2 poster", moment: 5, uses: ["labels.fig", "names.md"], makes: [["document", "poster-a2.pdf"]] },
      { kind: "prompt", title: "Six square posts", moment: 6, uses: ["labels.fig", "names.md"], makes: [["document", "posts.zip"]] },
    ] },
    { tool: "claude", model: "Sonnet 5.5", date: "2026-11-14", title: "Captions", part: "o", withAbove: true, fill: "violet", align: "left", description: "A caption for each post, in the brief's voice.", steps: [
      { kind: "prompt", title: "Six captions with alt text", moment: 6, uses: ["brief.md", "names.md"], makes: [["document", "captions.md"]] },
    ] },
  ],
});

export const extraBuilds = [newsletter, cli, launch];
