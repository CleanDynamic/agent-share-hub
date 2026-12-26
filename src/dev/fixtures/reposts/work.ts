// RP-00: the work the reposts sample passes on, as rows of `builds` and `build_nodes`: the inheritance tax calculator, Priya's rebuild
// of it, Kit's two drafts and one posted build, and the draft Priya shares a session of. DEV ONLY, all of it made up.
//
// The calculator is `e2e/build-page/build.ts`, which the build page's own walks read. Here Amara has her own id (there she is the
// signed-in member, and here that is Kit), and the words name no bank, as the pictures show.
import { BUILD, N, S, making, media, nodes as calculatorNodes, postDoc, posted } from "../../../../e2e/build-page/build";
import { AMARA, KIT, PRIYA } from "./people";

export { N as STEP, S as SESSION, BUILD as CALCULATOR_ID };

/** The day the sample is read. Every age in it is counted back from here. */
export const NOW = Date.parse("2026-12-24T14:30:00Z");
export const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString();
const HOUR = 60;
const DAY = 24 * HOUR;

export type NodeRow = {
  id: string; build_id: string; parent_id: string | null; position: number; type: string; title: string | null; note: string | null;
  payload: Record<string, unknown>; source_ref: null; event_id: null; is_gap: boolean; created_at: string; contributor_id: string | null;
};
export type BuildRow = Record<string, unknown> & { id: string; creator_id: string; slug: string; title: string; status: "draft" | "published"; published_at: string | null };

const noBank = <T,>(value: T): T => JSON.parse(JSON.stringify(value).replace(/at Coutts in London/g, "at a bank in London")) as T;

export const calculator = {
  ...noBank(posted), creator_id: AMARA.id, making, post_doc: noBank(postDoc), rebuild_count: 3, like_count: 41, comment_count: 5, save_count: 0, allow_as_post_source: true,
} as unknown as BuildRow;
export const calculatorMedia = media;

const SCOTTISH_ID = "b1000000-0000-4000-8000-000000000001";
/** Priya's rebuild, which Amara reposts. */
export const scottish: BuildRow = {
  ...calculator, id: SCOTTISH_ID, creator_id: PRIYA.id, slug: "iht-calculator-scotland", title: "Inheritance tax calculator for Scottish estates",
  parent_build_id: BUILD, source_title_at_fork: calculator.title, source_handle_at_fork: AMARA.username,
  rebuild_note: "Swapped in legal rights and prior rights, which take a share before the will does. Everything else is Amara's engine, untouched.",
  post_doc: null, cover_media_id: null, rebuild_count: 0, like_count: 7, comment_count: 1, created_at: ago(300), published_at: ago(300),
};

interface DraftStep { id: string; title: string; text: string; model?: string; type?: "code"; inside?: string }
interface DraftSession { key: string; title: string; tool: string; steps: DraftStep[] }

const node = (n: number) => `b2000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** The drafts' steps and sessions, by the names the prototype gave them. */
export const DRAFT_STEP = { d1n1: node(1), d1n2: node(2), d1n21: node(3), d1n3: node(4), d1n4: node(5), d1n5: node(6), d2n1: node(7), p1n1: node(8), x1n1: node(9), x1n2: node(10) } as const;
export const DRAFT_SESSION = { d1s1: "rp-d1-rules", d1s2: "rp-d1-engine", d1s3: "rp-d1-rounding", d1s4: "rp-d1-page", d2s1: "rp-d2-swaps", p1s1: "rp-p1-triage", x1s0: "rp-x1-desk", x1s1: "rp-x1-cases" } as const;

function made(o: { id: string; owner: string; slug: string; title: string; edited: number; posted?: number; sessions: DraftSession[] }): { build: BuildRow; nodes: NodeRow[] } {
  const rows: NodeRow[] = [];
  for (const session of o.sessions) {
    for (const step of session.steps) {
      const code = step.type === "code";
      rows.push({
        id: step.id, build_id: o.id, parent_id: step.inside ?? null, position: rows.length, type: step.type ?? "prompt", title: step.title, note: null,
        payload: { ...(code ? { source: step.text, language: "ts", filename: "src/payroll-figures.ts", made_by: step.inside } : { text: step.text, model: step.model }), session: session.key },
        source_ref: null, event_id: null, is_gap: false, created_at: ago(o.edited), contributor_id: null,
      });
    }
  }
  const meta = Object.fromEntries(o.sessions.map((session) => [session.key, { tool: session.tool, model: session.steps[0].model, date: "2026-12-15", title: session.title }]));
  return {
    build: {
      id: o.id, creator_id: o.owner, slug: o.slug, title: o.title, outcome: null, shape: "app", status: o.posted ? "published" : "draft", completeness: 0, hero_node_id: null, cover_media_id: null,
      parent_build_id: null, rebuild_note: null, made_with: [...new Set(o.sessions.map((session) => session.tool))], created_at: ago(o.edited + DAY), updated_at: ago(o.edited), published_at: o.posted ? ago(o.posted) : null,
      making: { sessions: [], session_order: o.sessions.map((session) => session.key), sessions_meta: meta, session_tools: Object.fromEntries(o.sessions.map((session) => [session.key, session.tool])) },
      post_doc: null, rebuild_count: 0, like_count: 0, comment_count: 0, save_count: 0, allow_as_post_source: true,
    },
    nodes: rows,
  };
}

/** Kit's draft the pictures attach from: four sessions, five steps, one of them with a tile inside. */
export const payroll = made({
  id: "b1000000-0000-4000-8000-000000000002", owner: KIT.id, slug: "draft-payroll-engine", title: "Payroll engine for a small charity", edited: HOUR,
  sessions: [
    { key: DRAFT_SESSION.d1s1, title: "The rules", tool: "claude", steps: [
      { id: DRAFT_STEP.d1n1, title: "Put this year's payroll rules in one table", model: "Opus 5.5", text: "Make one table of every UK payroll figure for 2026/27 that a charity with 14 staff needs: tax bands, National Insurance thresholds, student loan plans and the Employment Allowance. One row per figure, with its value, the date it starts and the gov.uk page it came from. Leave a figure blank if you can't find it." }] },
    { key: DRAFT_SESSION.d1s2, title: "The engine", tool: "claude-code", steps: [
      { id: DRAFT_STEP.d1n2, title: "Write the payslip engine", model: "Opus 5.5", text: "In src/payslip.ts, write one pure function that takes a month's pay and returns every line of the payslip. Read each figure from payroll-rules-2026-27.csv by name. Never type a rate into the code. Work in pence and round once, at the end of each line." },
      { id: DRAFT_STEP.d1n21, inside: DRAFT_STEP.d1n2, type: "code", title: "Name every figure with its tax year", text: "// Every figure carries its tax year in its name.\nexport const PERSONAL_ALLOWANCE_2026_27 = 1_257_000; // pence\nexport const BASIC_RATE_2026_27 = 0.2;\n\nexport const monthly = (pence: number) => Math.round(pence / 12);" },
      { id: DRAFT_STEP.d1n3, title: "Check it against 24 real payslips", model: "Sonnet 5.5", text: "Run the engine over payslips-2025.csv, which has 24 payslips our bureau worked out. List every line that differs by a penny or more, with both figures and the rule you think explains it. Don't change the engine yet." }] },
    { key: DRAFT_SESSION.d1s3, title: "Rounding", tool: "claude-code", steps: [
      { id: DRAFT_STEP.d1n4, title: "Break the rounding on purpose", model: "Sonnet 5.5", text: "Write property tests with fast-check for src/payslip.ts. The lines always add up to net pay. A penny more gross never means less net. Twelve months never differ from the yearly figure by more than 12p. Generate 2,000 payslips and show me the smallest one that fails." }] },
    { key: DRAFT_SESSION.d1s4, title: "The payslip page", tool: "cursor", steps: [
      { id: DRAFT_STEP.d1n5, title: "Lay out the payslip on one A4 page", model: "Sonnet 5.5", text: "Build a printable payslip from the engine's lines: pay on the left, deductions on the right, net pay largest. One A4 page, black on white, no logo." }] },
  ],
});

export const rota = made({
  id: "b1000000-0000-4000-8000-000000000003", owner: KIT.id, slug: "draft-rota-planner", title: "Rota planner", edited: 3 * DAY,
  sessions: [{ key: DRAFT_SESSION.d2s1, title: "Swaps", tool: "claude-code", steps: [
    { id: DRAFT_STEP.d2n1, title: "Let two people swap a shift", model: "Sonnet 5.5", text: "Two people can swap shifts when both are trained for the other's station and neither goes over 48 hours that week. Write the check first, then the button." }] }],
});

/** Kit's one posted build. */
export const inbox = made({
  id: "b1000000-0000-4000-8000-000000000004", owner: KIT.id, slug: "inbox-triage", title: "Inbox triage in one prompt", edited: 82 * DAY, posted: 82 * DAY,
  sessions: [{ key: DRAFT_SESSION.p1s1, title: "Triage", tool: "claude", steps: [
    { id: DRAFT_STEP.p1n1, title: "Sort the inbox into four piles", model: "Sonnet 5.5", text: "Sort these emails into four piles: reply today, reply this week, read later, archive. For each one in the first pile, draft a reply under 60 words in my voice." }] }],
});

/** Priya's draft. Nobody but Priya can open it; a copy of its second session is on Priya's reply to Ana's thread. */
export const checks = made({
  id: "b1000000-0000-4000-8000-000000000005", owner: PRIYA.id, slug: "draft-estate-checks", title: "Estate planning desk checks", edited: 9 * DAY,
  sessions: [
    { key: DRAFT_SESSION.x1s0, title: "The desk's rules", tool: "claude", steps: [
      { id: node(11), title: "Write down how the desk works a case", model: "Opus 5.5", text: "Ask me one question at a time until you can write our desk's method for an estate as numbered steps." },
      { id: node(12), title: "Turn the method into a checklist", model: "Opus 5.5", text: "Turn the method into a checklist a new planner can follow." }] },
    { key: DRAFT_SESSION.x1s1, title: "Worked cases", tool: "claude-code", steps: [
      { id: DRAFT_STEP.x1n1, title: "Keep the worked cases out of the engine's sight", model: "Opus 5.5", text: "Put the 30 cases our planners worked by hand in checks/cases.csv. Write a separate script that runs the engine over them and reports every difference. The engine must never read this folder, and you must not open it while you work on the engine." },
      { id: DRAFT_STEP.x1n2, title: "Explain each difference before fixing it", model: "Opus 5.5", text: "For each case that differs, say which rule you think is wrong and quote the row in the rules table. Wait for me to agree before you change anything." }] },
  ],
});

export const BUILDS: readonly BuildRow[] = [calculator, scottish, payroll.build, rota.build, inbox.build, checks.build];
export const NODES: readonly NodeRow[] = [...(calculatorNodes as unknown as NodeRow[]), ...payroll.nodes, ...rota.nodes, ...inbox.nodes, ...checks.nodes];
