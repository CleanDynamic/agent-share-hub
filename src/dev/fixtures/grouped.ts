// SW-00 — the ticket router build: the fixture every SW prompt shows its work on (`/dev/kit/pages/connected?build=grouped`).
//
// One part, "Router", three sessions. Each step is one instruction with the tiles sent with it and the tiles that came back
// from it, held only in the shapes the code has today (`design/audits/sw/inventory.md`, tables 2 to 4):
//
//   - a dataset and a repository sent with a prompt are tiles nested inside it (`parent_id`, CA-04 P2, `nestRefusal`);
//   - a picture sent with a prompt is an attachment: a File node at the top, `attached: true`, used by that prompt alone
//     (`attachmentOwners`); its role is the attachment's note, the only place a word about it is kept; its `media_id` names no
//     stored file, so the dev page draws its name and kind, never "Not imported";
//   - a reply is `payload.reply`; a file a step made is a File node with `made_by` (`madeByOf`);
//   - a commit is one of the session's output links (`sessions_meta[key].outputs`), because a step has no outputs of its own;
//   - an agent the session built names the prompt that built it (`made_by`, SW-05), so it is Built in this session;
//   - a repository installed as a dependency is setup by its Usage (SW-05), drawn in Session 2's Setup row;
//   - the repository a session worked in is its own copy (`ownCopy`), because setup has no kind for a repository; CLAUDE.md
//     is a setup item (`payload.setup`, setup.ts).
//
// Written like `connected.ts` (`connectedBuild()` is the model). DEV ONLY.

import type { Json } from "@/integrations/supabase/types";
import { buildSteps, sessionGroups, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import type { ThreadBlock, ThreadDoc, ThreadInline } from "@/lib/build/thread";
import type { NodeTree } from "@/lib/build/types";

const key = (n: number) => `typed-c0000000-0000-4000-8000-0000000000c${n}`;
/** The three sessions, in the build's order. */
export const GROUPED_S = [key(1), key(2), key(3)] as const;
/** The one part, Router, holds all three. */
export const GROUPED_PART = "ws-c0000000-0000-4000-8000-0000000000d1";

/** The commit Session 2 made, as its output link. */
export const GROUPED_COMMIT = { kind: "commit", repo: "owner/support-bot", sha: "4f2c9a1" } as const;

export const groupedMaking: Making = {
  sessions: [],
  excluded_models: [],
  session_order: [...GROUPED_S],
  workstreams: [{ key: GROUPED_PART, name: "Router" }],
  part_labels: "numbers",
  sessions_meta: {
    [GROUPED_S[0]]: { tool: "claude", model: "Opus 5.5", date: "2026-11-02", title: "Plan the router", workstream: GROUPED_PART },
    [GROUPED_S[1]]: {
      tool: "claude-code",
      model: "Sonnet 5.5",
      date: "2026-11-03",
      title: "Build the router",
      workstream: GROUPED_PART,
      ownCopy: "owner/support-bot",
      // SW-01: what the session holds for every step: its effort and its approvals.
      effort: "high",
      approval_mode: "risky",
      outputs: [GROUPED_COMMIT],
      showOutputs: true,
    },
    [GROUPED_S[2]]: { tool: "chatgpt", model: "GPT Image 2.5 Sunburst", date: "2026-11-04", title: "Hero photo", workstream: GROUPED_PART },
  },
} as Making;

const BUILD = "router";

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
    created_at: "2026-11-04T09:00:00Z",
    children,
  } as NodeTree;
}

const file = (id: string) => ({ kind: "file", node_id: id });
const out = (id: string) => ({ kind: "output", node_id: id });
const S = GROUPED_S;

/** The prompt of Step 1, word for word. */
export const GROUPED_PLAN_TEXT =
  "Here is a sample of our support tickets and the repository for our current bot. Propose how to route tickets to billing, delivery or product, and say which categories in the screenshot we can drop.";

/** The traceback pasted with Step 2. */
export const GROUPED_TRACEBACK = [
  "Traceback (most recent call last):",
  '  File "router/route.py", line 41, in route',
  "    team = TEAMS[ticket.category]",
  "KeyError: 'refund'",
].join("\n");

export const groupedTree: NodeTree[] = [
  /* Session 1, Claude: Step 1 and what was sent with it. */
  node(
    "g1",
    "prompt",
    {
      text: GROUPED_PLAN_TEXT,
      tool: "claude",
      model: "Opus 5.5",
      session: S[0],
      uses: [file("g4")],
      reply: "Route on the subject first, then the body. Three teams cover 96% of the sample; drop the Feedback and Other categories.",
    },
    1,
    "Plan the ticket router",
    [
      node(
        "g2",
        "dataset",
        { step: true, session: S[0], description: "A sample of last month's support tickets.", format: "CSV", record_count: 1200, columns: ["id", "subject", "body", "team"] },
        1,
        "tickets.csv",
        [],
        "g1",
      ),
      node("g3", "repo", { step: true, session: S[0], url: "https://github.com/owner/support-bot", ownership: "owned", usage: ["context"], description: "Our current support bot." }, 2, "owner/support-bot", [], "g1"),
    ],
  ),
  node("g4", "document", { attached: true, title: "categories.png", mime: "image/png", size: 182_000, media_id: "dev-grouped-categories" }, 2),
  node("g5", "document", { title: "routing-plan.md", mime: "text/markdown", size: 4_200, made_by: "g1" }, 3),

  /* Session 2, Claude Code: setup, Step 2 with the traceback sent with it, the agent it built, the check. */
  node("g6", "document", { title: "data/tickets.csv", mime: "text/csv", size: 96_000 }, 4),
  node("g7", "document", { title: "CLAUDE.md", mime: "text/markdown", setup: { session: S[1], kind: "instructions" } }, 5),
  // SW-05: a repository installed as a dependency is part of Session 2's setup by its Usage.
  node("g19", "repo", { step: true, session: S[1], url: "https://github.com/owner/ticket-tools", ownership: "third_party", author: "owner", usage: ["dependency"], description: "Helpers for reading tickets." }, 5.5, "owner/ticket-tools"),
  node(
    "g8",
    "prompt",
    {
      text: "Build the router from routing-plan.md. Read the categories from data/tickets.csv. It fails on refunds with the traceback below.",
      tool: "claude-code",
      model: "Sonnet 5.5",
      session: S[1],
      uses: [file("g5"), file("g6")],
      reply: "Added router/route.py and the Ticket router agent, mapped refunds to billing, and committed 4f2c9a1.",
    },
    6,
    "Build the router",
    [node("g9", "code", { source: GROUPED_TRACEBACK, language: "other", session: S[1] }, 1, "Traceback", [], "g8")],
  ),
  // SW-05: the agent Step 2 built: `made_by` names the prompt, so it is Built in this session, not a numbered step.
  node("g10", "agent_config", { system_prompt: "Read each new ticket and send it to billing, delivery or product. Ask a person when unsure.", harness: "claude-code", model: "Sonnet 5.5", session: S[1], made_by: "g8" }, 7, "Ticket router"),
  node(
    "g11",
    "eval_run",
    { tested: "The router sends each ticket to the right team", passing: "38 of 40 or better", passed: 38, total: 40, run_at: "2026-11-03", session: S[1] },
    8,
    "Routing accuracy",
  ),

  /* Session 3, ChatGPT: Step 5 with two pictures sent with it, and the four it made. */
  node("g12", "document", { attached: true, title: "oven.jpg", mime: "image/jpeg", size: 240_000, media_id: "dev-grouped-oven", note: "Thing to edit" }, 9),
  node("g13", "document", { attached: true, title: "logo.png", mime: "image/png", size: 18_000, media_id: "dev-grouped-logo", note: "Style reference" }, 10),
  node("g14", "prompt", { text: "Put the oven in a warm kitchen at dawn, in the style of the logo. Four versions.", tool: "chatgpt", model: "GPT Image 2.5 Sunburst", session: S[2], uses: [file("g12"), file("g13")] }, 11, "Hero photo"),
  node("g15", "document", { title: "hero-1.png", mime: "image/png", made_by: "g14" }, 12),
  node("g16", "document", { title: "hero-2.png", mime: "image/png", made_by: "g14" }, 13),
  node("g17", "document", { title: "hero-3.png", mime: "image/png", made_by: "g14", note: "Picked" }, 14),
  node("g18", "document", { title: "hero-4.png", mime: "image/png", made_by: "g14" }, 15),
  node("r1", "result", { summary: "The hero photo, version 3", uses: [out("g14")] }, 16),
];

/** Names the List shows for nodes that have no title of their own. */
export const GROUPED_NAMES: Readonly<Record<string, string>> = { g4: "categories.png", g5: "routing-plan.md", g6: "data/tickets.csv", g7: "CLAUDE.md" };

/** The four pictures Step 5 made, in order; the third was picked. */
export const GROUPED_PICTURES = ["g15", "g16", "g17", "g18"] as const;
export const GROUPED_PICKED = "g17";

/* ── the post and the comment ── */

const w = (text: string): ThreadInline => ({ type: "text", text });
const ref = (text: string, to: string): ThreadInline => ({ type: "text", text, marks: [{ type: "ref", attrs: { to } }] }) as ThreadInline;

/** The post's one reference: Step 1. */
export const GROUPED_REFS = ["node:g1"] as const;

export const groupedPost: ThreadDoc = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 1 }, content: [w("A ticket router in three sessions")] },
    { type: "paragraph", content: [w("The plan came from "), ref("one prompt with the tickets, the repository and a screenshot", GROUPED_REFS[0]), w(". Claude Code built it from there.")] },
  ] as unknown as ThreadBlock[],
};

/** A comment on the build that quotes Step 2. The dev page takes the quote's snapshot from the build's piece directory. */
export const GROUPED_COMMENTS = [{ id: "q1", nodeId: "g8", handle: "sam", workKind: "quote", body: "Pasting the traceback is what made this work.", at: "2026-11-20T09:00:00Z" }] as const;

/**
 * SW-02: the same build before Sent together: the dataset and the repository are steps of their own right after Step 1, as a
 * builder who added them one at a time had them. Choosing the three and Sent together gives `groupedTree` back.
 */
export function groupedLooseTree(): NodeTree[] {
  const [plan, ...rest] = groupedTree;
  const loose = (plan.children ?? []).map((child, i) => ({ ...child, parent_id: null, position: 1 + (i + 1) / 10 }));
  return [{ ...plan, children: [] }, ...loose, ...rest];
}

/** The build as the composer reads it, with its post. */
export function groupedBuild(tree: NodeTree[] = groupedTree): { tree: NodeTree[]; steps: Step[]; groups: SessionGroup[]; making: Making; post: ThreadDoc } {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, groupedMaking.sessions, groupedMaking.session_tools ?? {}, sessionsMetaOf(groupedMaking), sessionOrderOf(groupedMaking), storedWorkstreamsOf(groupedMaking));
  return { tree, steps, groups, making: groupedMaking, post: groupedPost };
}

/**
 * SW-05a: the grouped build with two more pieces for its pictures (`&extra=sw05a`): a repository Session 2 used as model context,
 * at the top and not yet answered, so it waits under "Not sent with a step"; a step started by an event (`payload.trigger`); and a skill
 * file of its own, to drag onto Step 2 for the drop menu's three choices.
 */
export function groupedSw05aTree(): NodeTree[] {
  return [
    ...groupedTree,
    node("g20", "repo", { step: true, session: S[1], url: "https://github.com/owner/routing-notes", ownership: "owned", usage: ["context"], description: "Notes on how tickets were routed by hand." }, 5.7, "owner/routing-notes"),
    node("g21", "prompt", { text: "Route the new ticket and say which team it went to.", tool: "claude-code", model: "Sonnet 5.5", session: S[1], trigger: { event: "A new ticket arrives in the inbox" } }, 8.5),
    node("g22", "document", { title: "SKILL.md", mime: "text/markdown", step: true, session: S[1] }, 6.5, "SKILL.md"),
  ];
}
