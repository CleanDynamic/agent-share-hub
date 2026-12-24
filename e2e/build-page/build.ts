// BP-00: the example build (an inheritance tax desk calculator) every BP prompt draws and films. Hypothetical data only.
// Held in the shapes SW-02 to SW-05 store: the two datasets are tiles sent with Step 2 and the repository is sent with Step 3, so each is nested
// inside its prompt (`parent_id`); a file a step made names it (`made_by`).
/** The signed-in member the e2e network helper uses (`MEMBER.id` in e2e/pagestate/network.ts; the fixture test keeps the two together). */
export const ME = "00000000-0000-4000-8000-00000000beef";
export const BUILD = "10000000-0000-4000-8000-0000000000aa";
const T = "2026-11-24T09:00:00Z";
const K = (n: number) => `typed-20000000-0000-4000-8000-00000000000${n}`;
export const S = { rules: K(1), data: K(2), engine: K(3), edges: K(4), gifts: K(5), artifact: K(6), chart: K(7), rollout: K(8) };

let pos = 0;
const id = (n: number) => `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const N = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, id(i + 1)])) as Record<number, string>;
const node = (n: number, type: string, session: string, title: string | null, payload: Record<string, unknown>) => ({
  id: N[n], build_id: BUILD, parent_id: null as string | null, position: pos++, type, title, note: null,
  payload: { ...payload, session } as Record<string, unknown>, source_ref: null, event_id: null, is_gap: false, created_at: T,
});
const out = (n: number) => ({ kind: "output", node_id: N[n] });

const ENGINE = `// src/engine/iht.ts: UK inheritance tax for deaths from 6 April 2026
export const NIL_RATE_BAND = 325_000; // frozen to April 2031
export const RESIDENCE_BAND = 175_000;
export const TAPER_FROM = 2_000_000; // £1 lost for every £2 over
export const RELIEF_ALLOWANCE = 2_500_000; // 100% APR and BPR, then 50%
export const PENSIONS_FROM = "2027-04-06";

export function residenceBand(estate: number, home: number, toDescendants: boolean, transferredPct = 0): number {
  if (!toDescendants) return 0;
  const max = RESIDENCE_BAND * (1 + transferredPct / 100);
  const tapered = Math.max(0, max - Math.max(0, estate - TAPER_FROM) / 2);
  return Math.min(tapered, home);
}

export function reliefOn(qualifying: number, allowanceLeft = RELIEF_ALLOWANCE): number {
  const full = Math.min(qualifying, allowanceLeft);
  return full + (qualifying - full) * 0.5;
}

export function estateOf(c: ClientEstate, dateOfDeath: string): number {
  const pension = dateOfDeath >= PENSIONS_FROM ? c.pensionDc : 0;
  return c.residence + c.investments + pension + c.unlistedBpr + c.farmlandApr;
}

export const rateFor = (charityShareOfBaseline: number) => (charityShareOfBaseline >= 0.1 ? 0.36 : 0.4);
`;

const TAPER = `// src/engine/gifts.ts: gifts in the seven years before death
const BANDS: [years: number, chargeable: number][] = [
  [3, 1.0], // 40%
  [4, 0.8], // 32%
  [5, 0.6], // 24%
  [6, 0.4], // 16%
  [7, 0.2], //  8%
];

export function taperFactor(yearsBeforeDeath: number): number {
  for (const [upTo, factor] of BANDS) if (yearsBeforeDeath < upTo) return factor;
  return 0;
}

export function annualExemption(gifts: Gift[], taxYear: string): number {
  const used = gifts.filter((g) => g.taxYear === taxYear).reduce((s, g) => s + g.amount, 0);
  return Math.max(0, 3_000 - used);
}
`;

const EDGE = `// tests/edge-cases.test.ts
it("loses the whole residence band at £2.35m with one band", () => {
  expect(residenceBand(2_350_000, 900_000, true)).toBe(0);
});
it("keeps a transferred residence band on second death", () => {
  expect(residenceBand(1_330_000, 780_000, true, 100)).toBe(350_000);
});
it("adds a pension only for deaths from 6 April 2027", () => {
  expect(estateOf(C0147, "2027-04-05")).toBe(7_550_000);
  expect(estateOf(C0147, "2027-04-06")).toBe(9_200_000);
});
`;

export const nodes = [
  /* Part 1 · Rules and data */
  node(1, "system_prompt", S.rules, "Desk voice", { step: true, scope: "all", version: "v3", text: "You support a private banker on a London wealth planning desk. Write in plain British English. Quote every figure in pounds with its tax year, cite the gov.uk page it comes from, and never give a client-specific recommendation: say what the rules do, not what the client should do." }),
  node(2, "prompt", S.rules, "Every inheritance tax rule a 2026/27 estate can meet", { model: "Gemini 3.1 Pro", text: "List every UK inheritance tax rule an estate can meet for a death between 6 April 2026 and 5 April 2028. For each: the rule, the figure, the date it starts or ends, and the gov.uk page. Cover the nil-rate band and its freeze, the residence nil-rate band and its taper above £2m, transfers between spouses, the new £2.5m allowance for 100% agricultural and business relief and the 50% rate above it, unused pensions coming into the estate from 6 April 2027, gifts and taper relief, the annual exemption, the 36% charity rate and the ten-year instalment option. Table first, then any rule you are unsure of.", reply: "A table of 14 rules with figures, start dates and gov.uk sources. Flagged as uncertain: how the nil-rate band is shared between the free estate and a pension.", context: { from: "gemini_app", web_search: true, earlier: 0 } }),
  node(3, "document", S.rules, null, { step: true, title: "iht-rules-2026-27.md", size: 18_400, made_by: N[2], summary: "The 14 rules as a table, with sources" }),
  node(4, "dataset", S.data, "Client estates (hypothetical)", { step: true, description: "240 made-up client estates in the shape the desk's planning sheet uses. No real client is in it.", use: "testing", format: "CSV", rows: 240, source: "Synthetic, written for this build", licence: "Internal", columns: ["client_ref", "age", "marital_status", "residence_gbp", "to_descendants", "investments_gbp", "pension_dc_gbp", "unlisted_bpr_gbp", "farmland_apr_gbp", "charity_pct", "transferred_nrb_pct", "transferred_rnrb_pct"], sample: ["C-0147,78,widowed,2850000,yes,4100000,1650000,600000,0,10,100,100", "C-0212,64,married,1900000,yes,2250000,980000,0,3200000,0,0,0", "C-0389,83,single,1150000,no,760000,0,0,0,25,0,0", "C-0455,71,widowed,780000,yes,240000,310000,0,0,0,100,100"] }),
  node(5, "dataset", S.data, "Gift ledger (hypothetical)", { step: true, description: "Lifetime gifts for the same 240 estates, seven years back.", use: "testing", format: "CSV", rows: 612, source: "Synthetic, written for this build", columns: ["client_ref", "date", "recipient", "amount_gbp", "type"], sample: ["C-0147,2019-03-14,daughter,250000,PET", "C-0147,2023-12-01,grandson,3000,annual_exemption", "C-0212,2019-06-30,discretionary trust,400000,CLT"] }),
  node(6, "prompt", S.data, "Check both datasets against the rules", { model: "Opus 5.5", uses: [out(3)], text: "Here are two CSVs: client estates and their gift ledger, both made up for testing. Using the rules table, check every row: a residence passed to descendants needs a residence value; a transferred band can't exceed 100%; a gift older than seven years can be dropped; a CLT into a trust needs its own flag. Give me the rows you changed and why, then the cleaned files.", reply: "238 estates kept, 2 dropped (residence missing). 41 gifts older than seven years removed. 6 CLTs flagged for the trust rules.", attachments: [{ id: "a1", name: "client-estates.csv", kind: "spreadsheet" }, { id: "a2", name: "gift-ledger.csv", kind: "spreadsheet" }] }),
  node(7, "document", S.data, null, { step: true, title: "estates-clean.csv", size: 41_200, rows: 238, made_by: N[6], summary: "238 estates, checked" }),

  /* Part 2 · Engine */
  node(8, "repo", S.engine, null, { step: true, url: "github.com/planning-desk/iht-engine", ownership: "own", description: "The desk's calculation engine and its tests.", usage: ["dependency"], language: "TypeScript", licence_spdx: "UNLICENSED", author: "planning-desk" }),
  node(9, "prompt", S.engine, "Write the engine from the rules table", { model: "Opus 5.5", uses: [out(3), out(7)], text: "In iht-engine, write src/engine/iht.ts from iht-rules-2026-27.md. Pure functions only: residenceBand with the taper and a transferred band, reliefOn with the £2.5m allowance and 50% above it, estateOf that adds the pension only for deaths from 6 April 2027, and rateFor with the 36% charity rate. Every figure is a named constant with the tax year in a comment. Then run it over estates-clean.csv and show me five estates in full.", reply: "Wrote iht.ts with 5 constants and 4 functions. Ran 238 estates; C-0147 owes £2,575,800 for a death after 6 April 2027 and £2,041,200 before it." }),
  node(10, "code", S.engine, "src/engine/iht.ts", { source: ENGINE, language: "ts", filename: "src/engine/iht.ts", tool: "claude-code", made_by: N[9] }),
  node(11, "eval_run", S.engine, "Engine matches 40 worked cases", { tested: "Runs iht.ts over 40 estates worked by hand by the desk's tax specialist", passing: "Every tax figure matches to the pound", passed: 40, total: 40, run_at: "2026-11-26", uses: [out(10)], cases: [{ input: "C-0147, death 1 May 2027", expected: "£2,575,800", actual: "£2,575,800", passed: true }, { input: "C-0147, death 1 Dec 2026", expected: "£2,041,200", actual: "£2,041,200", passed: true }, { input: "C-0212, farmland £3.2m", expected: "£2,062,000", actual: "£2,062,000", passed: true }, { input: "C-0455, second death", expected: "£132,000", actual: "£132,000", passed: true }] }),
  node(12, "prompt", S.engine, "Property tests for the taper", { model: "Sonnet 5.5", uses: [out(10)], text: "Add property-based tests with fast-check: the residence band never rises as the estate grows; relief is never more than the qualifying value; moving a death across 6 April 2027 changes the estate by exactly the pension value.", reply: "3 properties, 1,000 runs each, all pass." }),

  node(13, "prompt", S.edges, "Find the edge cases a banker will meet", { model: "GPT-5.5", uses: [out(10)], text: "Read src/engine/iht.ts. List the estates where a banker's rough sum goes wrong: an estate over £2.35m with one residence band, a second death with both bands transferred, a pension that pushes an estate past the taper, farmland over £2.5m with a spouse's unused allowance. Write each as a failing test first.", reply: "7 edge cases; 2 failed first (transferred residence band, the pension date) and pass now." }),
  node(14, "code", S.edges, "tests/edge-cases.test.ts", { source: EDGE, language: "ts", filename: "tests/edge-cases.test.ts", tool: "cursor", made_by: N[13] }),

  node(15, "prompt", S.gifts, "The seven-year gift timeline", { model: "GPT-5.3-Codex", uses: [out(7), out(10)], text: "Write src/engine/gifts.ts: taperFactor for 3 to 7 years, the £3,000 annual exemption with one year carried forward, and a timeline for each client in gift-ledger.csv showing when each gift falls out of the estate.", reply: "gifts.ts with taper bands and the exemption; 612 gifts placed on 238 timelines." }),
  node(16, "code", S.gifts, "src/engine/gifts.ts", { source: TAPER, language: "ts", filename: "src/engine/gifts.ts", tool: "codex", made_by: N[15] }),

  /* Part 3 · The calculator */
  node(17, "prompt", S.artifact, "Build the desk calculator as an artifact", { model: "Sonnet 5.5", uses: [out(10), out(16), out(14)], variables: [{ name: "client ref", description: "The desk's reference, never a name" }], text: "Build a Claude artifact for the planning desk using iht.ts and gifts.ts. Left: the estate by asset (residence, investments, pension, unlisted company shares, farmland), marital status, transferred bands, charity share and date of death. Right: the bill, a waterfall from gross estate to tax, the residence band taper drawn as a line, and the gift timeline. A toggle compares a death before and after 6 April 2027. Header shows {client ref} only. A Print button makes one A4 page for the client file. Pounds with commas, no client names anywhere.", reply: "Built the artifact: two columns, a waterfall chart, the pension toggle and a one-page print view." }),
  node(18, "document", S.artifact, null, { step: true, title: "iht-desk-calculator.html", size: 96_000, made_by: N[17], summary: "The artifact, as published" }),
  node(19, "integration", S.artifact, null, { step: true, service: "Microsoft 365", connection: "mcp", scopes: "Save the printed summary as a PDF to the desk's client folder", permissions: "write", plan: "Business" }),

  node(20, "prompt", S.chart, "A waterfall chart style the client can read", { model: "GPT Image 2", text: "Draw a waterfall chart style for an estate summary: gross estate, reliefs, nil-rate band, residence band, charity, tax. Navy and stone on white, large numerals, no gradients, labels in sentence case.", reply: "Four versions; the third chosen." }),
  node(21, "document", S.chart, null, { step: true, title: "waterfall-style-3.png", size: 412_000, made_by: N[20], summary: "The chosen chart style" }),

  /* Part 4 · Checks and rollout */
  node(22, "agent_config", S.rollout, "Estate letter drafter", { model: "Haiku 5.5", uses: [out(18)], system_prompt: "When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English, lists each assumption, and ends with the line the compliance team requires. Never recommend an action.", runs: { how: "event", detail: "a calculation is saved in the calculator" } }),
  node(23, "decision", S.rollout, "Who reviews this estate", { provider: "anthropic", model: "Haiku 5.5", via: "api", questions: [{ id: "reviewer", type: "choice", instructions: "Who must review this estate before it goes to the client?", options: [{ key: "banker" }, { key: "tax specialist" }, { key: "legal" }] }], answer: { reviewer: { value: "tax specialist", sure: 88 } } }),
  node(24, "eval_run", S.rollout, "Letters pass the compliance wording", { tested: "Twelve draft letters from the agent", passing: "Each has the required line, no recommendation, every figure sourced", passed: 12, total: 12, run_at: "2026-12-01", uses: [out(22)] }),
  node(25, "manual_step", S.rollout, "Second-line review with the tax team", { text: "Book thirty minutes with the tax specialist\nWalk through the 40 worked cases\nSign off the letter wording\nRecord the sign-off in the desk log", tool: "Microsoft Teams" }),
  node(26, "result", S.rollout, null, { summary: "The calculator in daily use on the planning desk; a full estate takes four minutes instead of an afternoon.", kind: "deployed" }),
];

/* Sent with a prompt: nested inside it, as SW-02 stores them. */
const nest = (child: number, parent: number, at: number) => {
  const row = nodes[child - 1];
  row.parent_id = N[parent];
  row.position = at;
};
nest(4, 6, 1);
nest(5, 6, 2);
nest(8, 9, 1);

export const making = {
  sessions: [],
  workstreams: [{ key: "w1", name: "Rules and data" }, { key: "w2", name: "Engine" }, { key: "w3", name: "The calculator" }, { key: "w4", name: "Checks and rollout" }],
  part_labels: "numbers",
  session_order: [S.rules, S.data, S.engine, S.edges, S.gifts, S.artifact, S.chart, S.rollout],
  sessions_meta: {
    [S.rules]: { tool: "gemini", model: "Gemini 3.1 Pro", date: "2026-11-24", title: "The rules as at 2026/27", workstream: "w1", messages: 6 },
    [S.data]: { tool: "claude", model: "Opus 5.5", date: "2026-11-24", title: "Test data", workstream: "w1", withAbove: true, messages: 9 },
    [S.engine]: { tool: "claude-code", model: "Opus 5.5", model_id: "claude-opus-5-5", effort: "high", date: "2026-11-25", title: "The engine", workstream: "w2", messages: 24, compactions: 1, tokens: 1_840_000, cost: 18.4, currency: "GBP" },
    [S.edges]: { tool: "cursor", model: "GPT-5.5", date: "2026-11-26", title: "Edge cases", workstream: "w2", messages: 11 },
    [S.gifts]: { tool: "codex", model: "GPT-5.3-Codex", date: "2026-11-26", title: "Gift timeline", workstream: "w2", withAbove: true, messages: 8 },
    [S.artifact]: { tool: "claude", model: "Sonnet 5.5", date: "2026-11-27", title: "The artifact", workstream: "w3", messages: 14 },
    [S.chart]: { tool: "chatgpt", model: "GPT Image 2", date: "2026-11-27", title: "Chart style", workstream: "w3", withAbove: true, messages: 4 },
    [S.rollout]: { tool: "claude-code", model: "Haiku 5.5", date: "2026-12-01", title: "Letters and review", workstream: "w4", messages: 10 },
  },
};

export const build = {
  id: BUILD, creator_id: ME, slug: "iht-desk-calculator", title: "Inheritance tax desk calculator",
  outcome: "A Claude artifact a private banker uses to work out a client's inheritance tax bill under the 2026/27 rules, from hypothetical test data to a printed summary.",
  shape: "app", status: "draft", completeness: 0, hero_node_id: null, cover_media_id: null, parent_build_id: null, rebuild_note: null,
  made_with: ["gemini", "claude", "claude-code", "cursor", "codex", "chatgpt"], created_at: T, updated_at: T, published_at: null, making,
};

export const buildSessions = making.session_order.map((key, i) => ({ build_id: BUILD, session_key: key, import_id: null, position: i, collapsed: false }));

const TYPES = ["prompt", "system_prompt", "dataset", "document", "code", "repo", "eval_run", "integration", "agent_config", "decision", "manual_step", "result"];
export const nodeTypes = TYPES.map((key, i) => ({ key, label: key, category: key === "prompt" ? "instruction" : key === "result" ? "evidence" : "data", colour: null, icon: "Box", renderer: key, copyable: key === "prompt", is_active: true, sort: i, schema: { fields: [{ key: "text", label: "Text", type: "text" }] } }));

/* The post above the build: text, pictures and references. */
const PICS: [string, string, number, number][] = [
  ["calculator.jpg", "The desk calculator with client ref C-0147", 2160, 1530],
  ["bill.jpg", "The bill as a waterfall, and the same estate before and from 6 April 2027", 1920, 1080],
  ["print.jpg", "The one-page summary for the client file", 1191, 1685],
  ["timeline.jpg", "Gifts on the seven-year timeline, and the residence band taper", 1920, 1080],
];
export const media = PICS.map(([file, , w, h], i) => ({
  id: `40000000-0000-4000-8000-00000000000${i + 1}`, build_id: BUILD, node_id: null, bucket: "build-media", path: `${BUILD}/${file}`,
  kind: "image", mime: "image/jpeg", bytes: 100_000, width: w, height: h, duration: null, poster_path: null, created_at: T, post_position: i, post_text: null,
}));
const pic = (i: number) => ({ type: "postMedia", attrs: { mediaId: media[i].id, w: PICS[i][2], h: PICS[i][3], alt: PICS[i][1], crop: null, aspect: null, zoom: null, warn: [], width: 100, caption: "" } });
const t = (text: string) => ({ type: "text", text });
const ref = (text: string, to: string) => ({ type: "text", text, marks: [{ type: "ref", attrs: { to } }] });
const p = (...content: unknown[]) => ({ type: "paragraph", content });
const grid = (step: number | null, ...items: number[]) => ({ type: "postMediaGrid", attrs: { step: step ? `node:${N[step]}` : null }, content: items.map(pic) });

export const postDoc = {
  type: "doc",
  content: [
    p(t("A desk calculator for UK inheritance tax under the 2026/27 rules, built as a Claude artifact for a private banker at Coutts in London. Put in an estate by asset and it gives the bill, the residence band taper, the gift timeline, and what changes when pensions come into the estate on 6 April 2027.")),
    p(t("Every client and figure here is hypothetical.")),
    grid(17, 0),
    { type: "postBreak" },
    p(t("The figures come from "), ref("the rules table", `node:${N[3]}`), t(", gathered in "), ref("Gemini with web search", `session:${S.rules}`), t(". "), ref("The engine", `node:${N[10]}`), t(" matches "), ref("40 estates worked by hand", `node:${N[11]}`), t(" to the pound.")),
    p(t("For C-0147 the pension adds £534,600 of tax: £2,041,200 before 6 April 2027, £2,575,800 from it.")),
    grid(10, 1),
    { type: "postBreak" },
    p(t("No client name appears anywhere: the header shows the desk's "), ref("client ref", `node:${N[17]}`), t(" only. Print makes one A4 page for the client file, and "), ref("the letter drafter", `node:${N[22]}`), t(" writes the covering letter, checked against "), ref("the compliance wording", `node:${N[24]}`), t(".")),
    grid(18, 2),
    { type: "postBreak" },
    p(t("Gifts sit on a seven-year timeline with taper relief, from "), ref("the gift timeline session", `session:${S.gifts}`), t(". Test data: "), ref("240 made-up estates", `node:${N[4]}`), t(" and "), ref("612 gifts", `node:${N[5]}`), t(".")),
    p(t("How it was made: "), ref("Rules and data", "workstream:w1"), t(", "), ref("Engine", "workstream:w2"), t(", "), ref("The calculator", "workstream:w3"), t(", "), ref("Checks and rollout", "workstream:w4"), t(".")),
    grid(16, 3),
  ],
};
(build as Record<string, unknown>).post_doc = postDoc;
(build as Record<string, unknown>).cover_media_id = media[0].id;

/* The three comments under the build, and the people who wrote them. */
export const PRIYA = { id: "30000000-0000-4000-8000-000000000001", username: "priya", display_name: "Priya Shah", avatar_url: null };
export const TOM = { id: "30000000-0000-4000-8000-000000000002", username: "tom", display_name: "Tom Okafor", avatar_url: null };
export const AMARA = { id: ME, username: "amara", display_name: "Amara Bennett", avatar_url: null };
const blank = { work_kind: null, session_key: null, part_key: null, snapshot: null, media_path: null, media_kind: null, used_at: null, used_by: null, deleted_at: null, is_hidden: false, edited_at: null };
export const STEP9 = "In iht-engine, write src/engine/iht.ts from iht-rules-2026-27.md. Pure functions only: residenceBand with the taper and a transferred band, reliefOn with the £2.5m allowance and 50% above it, estateOf that adds the pension only for deaths from 6 April 2027, and rateFor with the 36% charity rate. Every figure is a named constant with the tax year in a comment. Then run it over estates-clean.csv and show me five estates in full.";
export const COMMENTS = [
  { ...blank, id: "40000000-0000-4000-8000-000000000001", build_id: build.id, node_id: null, parent_id: null, author_id: PRIYA.id, author: PRIYA, body: "We run a similar desk in Edinburgh. The pension change from April 2027 was the part our planners kept getting wrong by hand, so the before and after toggle is exactly what we need.", created_at: "2026-12-03T09:12:00Z" },
  { ...blank, id: "40000000-0000-4000-8000-000000000002", build_id: build.id, node_id: null, parent_id: "40000000-0000-4000-8000-000000000001", author_id: ME, author: AMARA, body: "Thanks. The toggle reads the date of death, so the same estate shows both bills side by side. Scottish estates work the same way for IHT.", created_at: "2026-12-03T10:40:00Z" },
  { ...blank, id: "40000000-0000-4000-8000-000000000003", build_id: build.id, node_id: N[9], parent_id: null, author_id: TOM.id, author: TOM, work_kind: "suggestion", snapshot: { payload: { text: `${STEP9} Add a check that the taper never takes the residence band below zero.` }, was: { payload: { text: STEP9 } } }, body: "Estates just over £2m hit an edge case in our tests. One extra line in the prompt caught it.", created_at: "2026-12-04T14:05:00Z" },
];


/** The build as a reader finds it: published. */
export const posted = { ...build, status: "published", published_at: "2026-12-02T10:00:00Z" };
