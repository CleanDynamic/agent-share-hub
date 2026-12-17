// WD-00 — the step window build: the fixture every WD prompt shows its windows on (`/dev/kit/pages/sandbox?build=wd`).
//
// One session, Claude Code, 2 November 2026, nine steps, as `design/reference/step-windows/proposed/` draws them:
//
//   - Step 1, "Plan the ticket router", in the words of `source/proposed.py` (`PROMPT`; `LONG` is the second state), sent with
//     three tiles: 1.2 the dataset tickets.csv, 1.3 the repository owner/support-bot, 1.4 the image categories.png. Its response
//     is the builder's summary (`reply_kind: "summary"`, WD-05). It made routing-plan.md (`made_by`), which
//     Steps 2 and 5 take in (`uses`).
//   - Steps 2 to 9 give every other kind a window: a prompt, an agent, a check, a prompt sent with the second dataset, a manual
//     step, code, a decision and a tool. The result is the build's, at the end.
//   - The second dataset, help-articles, has a link for its source and a licence, and is used for retrieval, so WD-06 to WD-09
//     can show Not applicable and a public dataset.
//
// Both datasets store every WD-06 key (`datasetOf`, `sourceTiles.ts`): tickets.csv from a file, access and terms not shared, gaps
// not recorded, sample private; help-articles from a link, public, CC BY 4.0, role retrieval with chunking.
//
// Written like `grouped.ts`. DEV ONLY.

import type { Json } from "@/integrations/supabase/types";
import { buildSteps, sessionGroups, type SessionGroup, type Step } from "@/lib/build/graph";
import { sessionOrderOf, sessionsMetaOf, storedWorkstreamsOf, type Making } from "@/lib/build/making";
import type { NodeTree } from "@/lib/build/types";

/** The one session. */
export const WD_S = "typed-d0000000-0000-4000-8000-0000000000e1";

export const wdMaking: Making = {
  sessions: [],
  excluded_models: [],
  session_order: [WD_S],
  sessions_meta: {
    [WD_S]: { tool: "claude-code", model: "Opus 5.5", date: "2026-11-02", title: "Ticket router" },
  },
} as Making;

const BUILD = "wd-router";

function node(id: string, type: string, payload: Record<string, unknown>, position: number, title: string | null = null, children: NodeTree[] = [], parent?: string): NodeTree {
  return {
    id,
    build_id: BUILD,
    parent_id: parent ?? null,
    type,
    title,
    note: null,
    payload: { session: WD_S, ...payload } as Json,
    position,
    source_ref: null,
    event_id: null,
    is_gap: false,
    created_at: "2026-11-02T09:00:00Z",
    children,
  } as NodeTree;
}

const file = (id: string) => ({ kind: "file", node_id: id });
const out = (id: string) => ({ kind: "output", node_id: id });

/** Step 1's prompt, word for word (`PROMPT` in `source/proposed.py`): 35 words. */
export const WD_PROMPT =
  "Here is a sample of our support tickets and the repository for our current bot. Propose how to route tickets to billing, delivery or product, and say which categories in the screenshot we can drop.";

/** The long state of Step 1's prompt (`LONG` in `source/proposed.py`): 149 words (the picture labels it 163), for the window that grows (WD-03). */
export const WD_PROMPT_LONG = [
  WD_PROMPT,
  "The tickets are in tickets.csv: one row per ticket, with the subject, the body and the team a person picked by hand. Treat that team as the answer to beat.",
  "For each category in categories.png, say whether it still earns its place. If two categories always go to the same team, merge them. If a category is under 2% of the sample, say so and suggest where it goes.",
  "Then write the routing as a short table: the signal you look for, the team, and how sure you are. Keep it to rules a person could check by reading one ticket. Don’t write any code yet; Step 2 builds the router from your table.",
].join("\n\n");

/** Step 1's response: the builder's summary, not the model's words. */
export const WD_REPLY = "Route on the subject first, then the body. Three teams cover 96% of the sample; drop the Feedback and Other categories.";

/** The three sample rows of tickets.csv. */
export const WD_SAMPLE = [
  "1041,Refund not received,I returned the kettle on 12 October and have had nothing back.,billing",
  "1042,Parcel left outside,The courier left my parcel in the rain without knocking.,delivery",
  "1043,App logs me out,Every time I open the app I have to sign in again.,product",
];

/** What the drawn dataset says beyond its description; WD-06 stores these under their keys (version, preparation, access, role). */
export const WD_DATASET_LATER = {
  version: "Export of 1 Nov 2026 · 240 of 1,212",
  preparation: "Removed names and emails",
  access: "not_shared",
  role: "examples",
} as const;

/** The node ids, by the step number the List draws them with. */
export const WD_IDS = {
  prompt: "w1",
  dataset: "w2",
  repo: "w3",
  image: "w4",
  plan: "w5",
  build: "w6",
  agent: "w7",
  check: "w8",
  guide: "w9",
  dataset2: "w10",
  manual: "w11",
  code: "w12",
  decision: "w13",
  tool: "w14",
  result: "r1",
} as const;

/** The build's tree; `long` holds Step 1 in its 149 words. */
export function wdTree({ long = false }: { long?: boolean } = {}): NodeTree[] {
  const id = WD_IDS;
  return [
    /* Step 1 and what was sent with it. */
    node(
      id.prompt,
      "prompt",
      { text: long ? WD_PROMPT_LONG : WD_PROMPT, tool: "claude-code", model: "Opus 5.5", reply: WD_REPLY, reply_kind: "summary" },
      1,
      "Plan the ticket router",
      [
        node(
          id.dataset,
          "dataset",
          {
            step: true,
            description: "A sample of last month’s support tickets, 240 of the 1,212, with names and emails removed. Step 1 read it to propose which team each kind of ticket should go to.",
            source_kind: "file",
            file_name: "tickets.csv",
            file_size: 96_000,
            use: "examples",
            format: "CSV",
            record_count: 240,
            columns: ["id", "subject", "body", "team"],
            column_types: ["text", "text", "text", "category · inferred"],
            read_from_file: ["format", "record_count", "columns"],
            sample: WD_SAMPLE,
            sample_public: false,
            version: WD_DATASET_LATER.version,
            preparation: WD_DATASET_LATER.preparation,
            access: WD_DATASET_LATER.access,
            access_note: "Customer data",
            states: { terms: "not_shared", gaps: "not_recorded", chunking: "not_applicable" },
          },
          1,
          "tickets.csv",
          [],
          id.prompt,
        ),
        node(id.repo, "repo", { step: true, url: "https://github.com/owner/support-bot", ownership: "owned", usage: ["context"], description: "Our current support bot." }, 2, "owner/support-bot", [], id.prompt),
        node(id.image, "document", { step: true, title: "categories.png", mime: "image/png", size: 182_000, media_id: "dev-wd-categories" }, 3, "categories.png", [], id.prompt),
      ],
    ),
    /* What Step 1 made: taken in by Steps 2 and 5. */
    node(id.plan, "document", { title: "routing-plan.md", mime: "text/markdown", size: 4_200, made_by: id.prompt }, 2),
    /* Step 2. */
    node(
      id.build,
      "prompt",
      { text: "Build the router from routing-plan.md. Read each ticket's subject first, then its body.", tool: "claude-code", model: "Opus 5.5", uses: [file(id.plan)], reply: "Added router/route.py and the Ticket router agent." },
      3,
      "Build the router",
    ),
    /* Step 3. */
    node(id.agent, "agent_config", { system_prompt: "Read each new ticket and send it to billing, delivery or product. Ask a person when unsure.", harness: "claude-code", model: "Opus 5.5" }, 4, "Ticket router"),
    /* Step 4. */
    node(id.check, "eval_run", { tested: "The router sends each ticket to the right team", passing: "38 of 40 or better", passed: 38, total: 40, run_at: "2026-11-02" }, 5, "Routing accuracy"),
    /* Step 5, sent with the second dataset. */
    node(
      id.guide,
      "prompt",
      { text: "Write a one-page guide for the support team from routing-plan.md, quoting the help articles where they agree.", tool: "claude-code", model: "Opus 5.5", uses: [file(id.plan)] },
      6,
      "Write the team guide",
      [
        node(
          id.dataset2,
          "dataset",
          {
            step: true,
            description: "The public help centre: every article, split into passages for search.",
            use: "retrieval",
            source_kind: "link",
            source: "https://example.com/help/export.json",
            access: "public",
            terms: "CC BY 4.0",
            licence: "CC BY 4.0",
            sample_public: false,
            states: { version: "unknown", preparation: "not_recorded", gaps: "not_recorded" },
            format: "JSON",
            record_count: 312,
            chunk_strategy: "By heading",
            chunk_size: 400,
            chunk_overlap: 40,
            embedding_model: "text-embedding-3-small",
          },
          1,
          "help-articles.json",
          [],
          id.guide,
        ),
      ],
    ),
    /* Step 6. */
    node(id.manual, "manual_step", { tool: "notion", text: "Read the guide with the support lead and marked the two rules they disagreed with." }, 7, "Review the guide"),
    /* Step 7. */
    node(id.code, "code", { source: "export function route(subject: string): string {\n  if (/refund|charge/i.test(subject)) return \"billing\";\n  if (/parcel|courier/i.test(subject)) return \"delivery\";\n  return \"product\";\n}", language: "ts", filename: "router/route.ts", tool: "claude-code" }, 8, "router/route.ts"),
    /* Step 8. */
    node(id.decision, "decision", { name: "Route", questions: [{ id: "team", type: "choice", instructions: "Which team answers this ticket?", options: [{ key: "billing" }, { key: "delivery" }, { key: "product" }] }] }, 9),
    /* Step 9. */
    node(id.tool, "integration", { step: true, service: "Gmail", connection: "mcp", scopes: "Read the support inbox", permissions: "read" }, 10),
    /* The build's result. */
    node(id.result, "result", { summary: "The ticket router, routing 38 of 40 correctly", uses: [out(id.build)] }, 11, "Ticket router"),
  ];
}

/** Names the List shows for nodes that have no title of their own. */
export const WD_NAMES: Readonly<Record<string, string>> = { [WD_IDS.plan]: "routing-plan.md", [WD_IDS.image]: "categories.png" };

/** The build as the composer reads it. */
export function wdBuild(tree: NodeTree[] = wdTree()): { tree: NodeTree[]; steps: Step[]; groups: SessionGroup[]; making: Making } {
  const steps = buildSteps(tree);
  const groups = sessionGroups(steps, wdMaking.sessions, wdMaking.session_tools ?? {}, sessionsMetaOf(wdMaking), sessionOrderOf(wdMaking), storedWorkstreamsOf(wdMaking));
  return { tree, steps, groups, making: wdMaking };
}

/* ---------------------------------------------------------------------------------------------------------------------------
 * WD-11 Part 4: the four places code sits, as `design/reference/code/pictures/` draws them. Opt in (`wdCodeTree`): the nine-step
 * build above keeps its kinds, so every earlier WD test reads it as it did.
 *
 *   Step 1  a prompt that made Search.tsx version 1 (made code, `made_by`)
 *   Step 3  a prompt with router.ts sent with it from the repository (3.2, `repo_ref`), and Search.tsx version 2 made by it
 *           (3.3, `based_on` version 1, changed by a person)
 *   Step 4  a code prompt: part of Search.tsx, and the question that asked for it
 *   Step 6  a manual step holding deploy.sh, written by hand (6.1)
 * ------------------------------------------------------------------------------------------------------------------------- */

export const WD_CODE_IDS = {
  step1: "c1",
  searchV1: "c2",
  step2: "c3",
  step3: "c4",
  router: "c5",
  searchV2: "c6",
  step4: "c7",
  step5: "c8",
  step6: "c9",
  deploy: "c10",
} as const;

export function wdCodeTree(): NodeTree[] {
  const id = WD_CODE_IDS;
  return [
    node(id.step1, "prompt", { text: "Add a search box to the ticket list.", tool: "claude-code", model: "Opus 5.5" }, 1, "Add search"),
    node(id.searchV1, "code", { source: "export function Search() {\n  return <input placeholder=\"Search\" />;\n}", language: "tsx", filename: "Search.tsx", made_by: id.step1 }, 2, "Search.tsx"),
    node(id.step2, "prompt", { text: "Explain how the ticket list loads.", tool: "claude-code", model: "Opus 5.5" }, 3, "Explain loading"),
    node(
      id.step3,
      "prompt",
      { text: "Route the search by subject, and make the box filter as you type.", tool: "claude-code", model: "Opus 5.5" },
      4,
      "Route the search",
      [
        node(
          id.router,
          "code",
          {
            source: "export function route(subject: string): string {\n  return /refund/i.test(subject) ? \"billing\" : \"product\";\n}",
            language: "ts",
            filename: "router.ts",
            purpose: "The current router, so the new search can reuse its rules.",
            scope: "whole",
            repo_ref: { repo: "owner/support-bot", path: "src/router.ts", commit: "a1b2c3d" },
          },
          1,
          "router.ts",
          [],
          id.step3,
        ),
      ],
    ),
    node(
      id.searchV2,
      "code",
      {
        source: "export function Search({ onChange }: { onChange: (q: string) => void }) {\n  return <input placeholder=\"Search\" onChange={(e) => onChange(e.target.value)} />;\n}",
        language: "tsx",
        filename: "Search.tsx",
        made_by: id.step3,
        based_on: id.searchV1,
        earlier_effect: "replaces",
        changed_after: "person",
        changed_note: "Renamed the prop.",
      },
      5,
      "Search.tsx",
    ),
    node(
      id.step4,
      "code",
      { source: "const hits = tickets.filter((t) => t.subject.includes(q));", language: "tsx", filename: "Search.tsx", scope: "part", ask: "Why does this filter ignore case?", session: WD_S },
      6,
      "Search.tsx",
    ),
    node(id.step5, "prompt", { text: "Write the release note.", tool: "claude-code", model: "Opus 5.5" }, 7, "Release note"),
    node(
      id.step6,
      "manual_step",
      { tool: "terminal", text: "Deployed the build to staging." },
      8,
      "Deploy to staging",
      [node(id.deploy, "code", { source: "#!/usr/bin/env bash\nset -euo pipefail\nnpm run build\nnetlify deploy --dir=dist", language: "bash", filename: "deploy.sh" }, 1, "deploy.sh", [], id.step6)],
    ),
  ];
}
