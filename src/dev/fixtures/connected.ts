// CS-00 — the bakery build: the fixture every CS prompt shows its work on (`/dev/kit/pages/connected`).
//
// Taken from `design/reference/connected/source/ProposalShots.tsx.txt`, the page that drew the boards in
// `design/reference/connected/`: two parts (Design, folded, and Build), four sessions with their harnesses, models, dates
// and titles, Session 4's colour, a prompt with a response, settings, context, variables and box titles, a code step with
// its colour, a check with runs, a tool, a result, and the post, which links to a part, a session and two steps and shows
// one picture. Written like `parts.ts` (`partsBuild()` is the model). DEV ONLY.

import type { Json } from "@/integrations/supabase/types";
import type { GalleryMedia } from "@/lib/build";
import { buildSteps, sessionGroups, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import type { ThreadBlock, ThreadDoc, ThreadInline } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";

const key = (n: number) => `typed-b0000000-0000-4000-8000-0000000000a${n}`;
/** The four sessions, in the build's order. */
export const CONNECTED_S = [key(1), key(2), key(3), key(4)] as const;
/** Part 1, Design (folded), holds Sessions 1 and 2. */
export const CONNECTED_A = "ws-b0000000-0000-4000-8000-0000000000b1";
/** Part 2, Build, holds Sessions 3 and 4. */
export const CONNECTED_B = "ws-b0000000-0000-4000-8000-0000000000b2";

/** The builder's colours: the two parts, Session 4 and the code step. */
export const CONNECTED_COLOURS = { a: "#8FBFB8", b: "#D98C8C", s4: "#7FA7D9", code: "#E8B86B" } as const;

export const connectedMaking: Making = {
  sessions: [],
  excluded_models: [],
  session_order: [...CONNECTED_S],
  workstreams: [
    { key: CONNECTED_A, name: "Design", colour: CONNECTED_COLOURS.a, collapsed: true },
    { key: CONNECTED_B, name: "Build", colour: CONNECTED_COLOURS.b },
  ],
  part_labels: "numbers",
  sessions_meta: {
    [CONNECTED_S[0]]: { tool: "chatgpt", model: "GPT-6 Astra", date: "2026-10-03", title: "Brand brief", workstream: CONNECTED_A },
    [CONNECTED_S[1]]: { tool: "claude", model: "Opus 5.5", date: "2026-10-04", title: "Copy and palette", workstream: CONNECTED_A },
    [CONNECTED_S[2]]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-10-05", title: "Set up the repo", workstream: CONNECTED_B },
    [CONNECTED_S[3]]: { tool: "claude-code", model: "Sonnet 5.5", date: "2026-10-06", title: "Build and deploy", colour: CONNECTED_COLOURS.s4, workstream: CONNECTED_B },
  },
} as Making;

const BUILD = "bakery";

function node(id: string, type: string, payload: Record<string, unknown>, position: number, title: string | null = null, children: NodeTree[] = [], parent?: string): NodeTree {
  return {
    id,
    build_id: BUILD,
    parent_id: parent ?? null,
    type,
    title,
    note: null,
    payload: payload as Json,
    position,
    source_ref: null,
    event_id: null,
    is_gap: false,
    created_at: "2026-10-06T09:00:00Z",
    children,
  } as NodeTree;
}

const out = (id: string) => ({ kind: "output", node_id: id });
const S = CONNECTED_S;

const CSS = ['@import "tailwindcss";', "", "@theme {", "  --color-crust: #3b2a1e;", "  --color-flour: #f6efe4;", "  --color-honey: #d9b98f;", '  --font-display: "Fraunces", serif;', "}", ""].join("\n");

/** The response of the homepage prompt (b4), in full: what the notepad shows. */
export const CONNECTED_RESPONSE = [
  "Built app/page.tsx with the hero, three sections and the opening hours, and the theme in app/globals.css.",
  "",
  'The hero line is set in the display font with the opening hours under it in a smaller line. One button, "See today\'s bakes", scrolls to the first section. The three sections are bread, pastries and coffee, each with its own photo and three items.',
  "",
  "The palette is in @theme: crust, flour and honey. No other UI libraries were added.",
].join("\n");

export const connectedTree: NodeTree[] = [
  node("b1", "prompt", { text: "Write a one-page brand brief for a neighbourhood bakery called Crumb. Warm, plain, no clichés.", tool: "chatgpt", model: "GPT-6 Astra", session: S[0] }, 1, "Brand brief"),
  node(
    "b2",
    "prompt",
    {
      text: "Write homepage copy for {bakery name} from this brief: a hero line, three sections and opening hours.",
      tool: "claude",
      model: "Opus 5.5",
      session: S[1],
      uses: [out("b1")],
      variables: [{ name: "bakery name", description: "The shop's name as it appears on the sign" }],
    },
    2,
    "Homepage copy",
  ),
  node("b3", "prompt", { text: "Set up a Next.js app with the App Router and Tailwind 4, and add CLAUDE.md.", tool: "claude-code", model: "Sonnet 5.5", session: S[2] }, 3, "Set up the repo"),
  node(
    "b4",
    "prompt",
    {
      text: "Build the homepage from this copy and this palette. Stack: Next.js with the App Router and Tailwind 4. Put the theme in app/globals.css with @theme.",
      tool: "claude-code",
      model: "Sonnet 5.5",
      session: S[3],
      uses: [out("b2"), out("b3")],
      reply: "Built app/page.tsx with the hero, three sections and the opening hours, and the theme in app/globals.css.",
      settings: { model: "Sonnet 5.5", effort: "high", instructions: "Follow CLAUDE.md. No other UI libraries." },
      context: { from: "harness", from_name: "Claude Code", project_files: true, connectors: ["Vercel"] },
      box_titles: { Response: "What it built", "Model settings": "Project rules" },
    },
    4,
    "Build the homepage",
  ),
  node("b7", "code", { source: CSS, language: "css", filename: "app/globals.css", tool: "claude-code", session: S[3], colour: CONNECTED_COLOURS.code }, 5, "app/globals.css"),
  node("b5", "prompt", { text: "Put the palette in app/globals.css with @theme. Don't create tailwind.config.js.", tool: "claude-code", model: "Sonnet 5.5", session: S[3], reply: "Moved the palette into @theme and removed tailwind.config.js." }, 6, "Write the Tailwind 4 config"),
  node(
    "b8",
    "eval_run",
    {
      tested: "The homepage builds and loads on a phone",
      passing: "No layout shift; Lighthouse 90 or more",
      passed: 3,
      total: 3,
      run_at: "2026-10-06",
      session: S[3],
      cases: [
        { input: "iPhone 15", expected: "90+", actual: "96", passed: true },
        { input: "Pixel 8", expected: "90+", actual: "94", passed: true },
        { input: "Desktop", expected: "90+", actual: "99", passed: true },
      ],
    },
    7,
    "Homepage loads on a phone",
  ),
  node("b9", "integration", { step: true, service: "Vercel", connection: "mcp", scopes: "Created the project and deployed main", permissions: "write", plan: "Hobby", session: S[3] }, 8),
  node("b6", "prompt", { text: "Deploy it to Vercel and give me the link.", tool: "claude-code", model: "Sonnet 5.5", session: S[3], uses: [out("b4")], reply: "Deployed: crumb-bakery.vercel.app" }, 9, "Deploy"),
  node("r1", "result", { summary: "crumb-bakery.vercel.app", url: "https://crumb-bakery.vercel.app", kind: "deployed", uses: [out("b6")] }, 10),
];

/** Names the List shows for steps that have no title of their own (the tool step). */
export const CONNECTED_NAMES: Readonly<Record<string, string>> = { b9: "Vercel" };

/* ── the post ── */

/** The post's one picture: the finished homepage, drawn from `design/reference/connected/source/bakery-home.html`. */
export const CONNECTED_MEDIA: readonly GalleryMedia[] = [
  { id: "home", node_id: null, bucket: "build-media", path: "dev/connected/home.png", kind: "image", width: 1600, height: 900, poster_path: null, duration: null, post_position: null, post_text: null } as GalleryMedia,
];
export const CONNECTED_MEDIA_BY_ID: ReadonlyMap<string, GalleryMedia> = new Map(CONNECTED_MEDIA.map((one) => [one.id, one]));
/** Each picture's path to the file served from `public/`, so nothing is signed or fetched. */
export const CONNECTED_SRC: ReadonlyMap<string, string> = new Map(CONNECTED_MEDIA.map((one) => [one.path, `/${one.path}`] as const));

const pic = (id: string, alt = "") => {
  const one = CONNECTED_MEDIA_BY_ID.get(id);
  return { type: "postMedia", attrs: { mediaId: id, width: 100, w: one?.width ?? null, h: one?.height ?? null, alt, crop: null, aspect: null, zoom: null, warn: [], caption: "" } };
};
const w = (text: string): ThreadInline => ({ type: "text", text });
const ref = (text: string, to: string): ThreadInline => ({ type: "text", text, marks: [{ type: "ref", attrs: { to } }] }) as ThreadInline;

/** Every reference the post makes, in the order it makes them: a part, a session and two steps. */
export const CONNECTED_REFS = [`workstream:${CONNECTED_A}`, `session:${S[3]}`, "node:b4", "node:b5"] as const;

/** The builder's post: a heading, references to a part, a session and two steps, and one picture under a linked step. */
export const connectedPost: ThreadDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [w("From a brand brief to a live site in four chats")] },
    {
      type: "paragraph",
      content: [w("Crumb is a neighbourhood bakery. I planned it in "), ref("the design part", CONNECTED_REFS[0]), w(" and built it in "), ref("one Claude Code session", CONNECTED_REFS[1]), w(". "), ref("The homepage prompt", CONNECTED_REFS[2]), w(" does most of the work.")],
    },
    { type: "postMediaGrid", attrs: { step: "node:b6" }, content: [pic("home", "The finished homepage.")] },
    { type: "postBreak" },
    { type: "paragraph", content: [w("Kofi's suggestion fixed "), ref("the Tailwind 4 config", CONNECTED_REFS[3]), w(", so it deploys first time now.")] },
  ] as unknown as ThreadBlock[],
};

/** The build as the composer reads it, with its post. */
export function connectedBuild(): { tree: NodeTree[]; steps: Step[]; groups: SessionGroup[]; making: Making; post: ThreadDoc } {
  const steps = buildSteps(connectedTree);
  const groups = sessionGroups(steps, connectedMaking.sessions, connectedMaking.session_tools ?? {}, sessionsMetaOf(connectedMaking), sessionOrderOf(connectedMaking), storedWorkstreamsOf(connectedMaking));
  return { tree: connectedTree, steps, groups, making: connectedMaking, post: connectedPost };
}

/* ── CS-01: one step of every kind, for the dev page's `?shot=tiles` ── */

const kindNode = (id: string, type: string, payload: Record<string, unknown>, position: number, title: string | null = null): NodeTree => node(id, type, payload, position, title);

/** One step of every kind the List draws, from the bakery, in the List's order. */
export const connectedKindsTree: NodeTree[] = [
  kindNode("k1", "prompt", { text: "Build the homepage from this copy and this palette. Stack: Next.js with the App Router and Tailwind 4.", reply: "Built app/page.tsx with the hero, three sections and the opening hours." }, 1, "Build the homepage"),
  kindNode("k2", "prompt", { text: "This session is being continued from a previous conversation that ran out of context. The homepage is built and deployed." }, 2),
  kindNode("k3", "system_prompt", { step: true, text: "You write for {bakery name} in plain British English, and never use buzzwords.", scope: "all" }, 3, "House voice"),
  kindNode("k4", "agent_config", { system_prompt: "Every Monday, write this week's menu from what is in stock.", model: "Sonnet 5.5", runs: { how: "event", detail: "a new row is added to the stock sheet" } }, 4, "Weekly menu writer"),
  kindNode("k5", "manual_step", { text: "Open the stock sheet\nMark the sold-out loaves\nExport the sheet as CSV", tool: "Google Sheets" }, 5, "Update the stock sheet"),
  kindNode("k6", "code", { source: CSS, language: "css", filename: "app/globals.css", tool: "claude-code", colour: CONNECTED_COLOURS.code }, 6, "app/globals.css"),
  kindNode("k7", "eval_run", { tested: "The homepage builds and loads on a phone", passing: "No layout shift; Lighthouse 90 or more", passed: 3, total: 3, run_at: "2026-10-06" }, 7, "Homepage loads on a phone"),
  kindNode("k8", "integration", { step: true, service: "Vercel", connection: "mcp", scopes: "Created the project and deployed main", permissions: "write", plan: "Hobby" }, 8),
  kindNode("k9", "document", { step: true, title: "menu.pdf", size: 220_000 }, 9),
  kindNode("k10", "decision", { provider: "typesafe-jev", model: "jev-1.13.0", via: "api", questions: [{ id: "team", type: "choice", instructions: "Which counter?", options: [{ key: "bread" }, { key: "cakes" }] }], answer: { team: { value: "bread", sure: 92 } } }, 10, "Route the order"),
  kindNode("k11", "repo", { step: true, url: "github.com/crumb/bakery-site", ownership: "own", description: "The bakery's site.", usage: ["source"], language: "TypeScript", licence_spdx: "MIT" }, 11),
  kindNode("k12", "dataset", { step: true, description: "Orders by day", use: "evaluation", format: "CSV", columns: ["day", "loaves", "cakes"] }, 12, "Orders"),
];

/** The steps of `connectedKindsTree`, as the composer reads them. */
export const connectedKinds = (): Step[] => buildSteps(connectedKindsTree);
