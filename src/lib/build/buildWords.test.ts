// BP-02: what Copy and Download give. The example build is e2e/build-page/build.ts, the build the BP pictures were made from.
import { describe, expect, it } from "vitest";
import { nestNodes } from "@/lib/build/nodes";
import { toMarkdown, toPortable, type PortableBuild } from "@/lib/build/portable";
import { splitThread, type Post } from "@/lib/build/thread";
import type { BuildRecord } from "@/lib/build/types";
import { BUILD_FILE_COPY, buildFile, buildWords } from "./buildWords";
import { build, nodes, nodeTypes, postDoc } from "../../../e2e/build-page/build";

const record = (over: Record<string, unknown> = {}): BuildRecord =>
  ({ build: { ...build, ...over }, tree: nestNodes(nodes as never), tray: [], events: [], nodeTypes }) as unknown as BuildRecord;
const portable = (over: Record<string, unknown> = {}): PortableBuild => toPortable(record(over), { exportedAt: new Date("2026-12-07T15:39:57.225Z") });
const posts: Post[] = splitThread(postDoc as never);

/**
 * design/reference/build-page/outputs/copy.txt after the fixture's SW update: steps carry the numbers the page shows
 * (the datasets are Step 4.2 and 4.3, sent with Step 4; the repository is Step 6.2), a step with no title is named as the
 * List names it (never "null"), a model's name is not prose, and the result closes it under its own words.
 */
const EXPECTED = `Inheritance tax desk calculator

A Claude artifact a private banker uses to work out a client's inheritance tax bill under the 2026/27 rules, from hypothetical test data to a printed summary.

A desk calculator for UK inheritance tax under the 2026/27 rules, built as a Claude artifact for a private banker at Coutts in London. Put in an estate by asset and it gives the bill, the residence band taper, the gift timeline, and what changes when pensions come into the estate on 6 April 2027.
Every client and figure here is hypothetical.

The figures come from the rules table, gathered in Gemini with web search. The engine matches 40 estates worked by hand to the pound.
For C-0147 the pension adds £534,600 of tax: £2,041,200 before 6 April 2027, £2,575,800 from it.

No client name appears anywhere: the header shows the desk's client ref only. Print makes one A4 page for the client file, and the letter drafter writes the covering letter, checked against the compliance wording.

Gifts sit on a seven-year timeline with taper relief, from the gift timeline session. Test data: 240 made-up estates and 612 gifts.
How it was made: Rules and data, Engine, The calculator, Checks and rollout.

Step 1. Desk voice
You support a private banker on a London wealth planning desk. Write in plain British English. Quote every figure in pounds with its tax year, cite the gov.uk page it comes from, and never give a client-specific recommendation: say what the rules do, not what the client should do.

Step 2. Every inheritance tax rule a 2026/27 estate can meet
List every UK inheritance tax rule an estate can meet for a death between 6 April 2026 and 5 April 2028. For each: the rule, the figure, the date it starts or ends, and the gov.uk page. Cover the nil-rate band and its freeze, the residence nil-rate band and its taper above £2m, transfers between spouses, the new £2.5m allowance for 100% agricultural and business relief and the 50% rate above it, unused pensions coming into the estate from 6 April 2027, gifts and taper relief, the annual exemption, the 36% charity rate and the ten-year instalment option. Table first, then any rule you are unsure of.
A table of 14 rules with figures, start dates and gov.uk sources. Flagged as uncertain: how the nil-rate band is shared between the free estate and a pension.

Step 2.1. iht-rules-2026-27.md
The 14 rules as a table, with sources

Step 3. Check both datasets against the rules
Here are two CSVs: client estates and their gift ledger, both made up for testing. Using the rules table, check every row: a residence passed to descendants needs a residence value; a transferred band can't exceed 100%; a gift older than seven years can be dropped; a CLT into a trust needs its own flag. Give me the rows you changed and why, then the cleaned files.
238 estates kept, 2 dropped (residence missing). 41 gifts older than seven years removed. 6 CLTs flagged for the trust rules.

Step 3.1. Client estates (hypothetical)
240 made-up client estates in the shape the desk's planning sheet uses. No real client is in it.

Step 3.2. Gift ledger (hypothetical)
Lifetime gifts for the same 240 estates, seven years back.

Step 3.3. estates-clean.csv
238 estates, checked

Step 4. Write the engine from the rules table
In iht-engine, write src/engine/iht.ts from iht-rules-2026-27.md. Pure functions only: residenceBand with the taper and a transferred band, reliefOn with the £2.5m allowance and 50% above it, estateOf that adds the pension only for deaths from 6 April 2027, and rateFor with the 36% charity rate. Every figure is a named constant with the tax year in a comment. Then run it over estates-clean.csv and show me five estates in full.
Wrote iht.ts with 5 constants and 4 functions. Ran 238 estates; C-0147 owes £2,575,800 for a death after 6 April 2027 and £2,041,200 before it.

Step 4.1. planning-desk/iht-engine
The desk's calculation engine and its tests.

Step 4.2. src/engine/iht.ts

Step 5. Engine matches 40 worked cases
Runs iht.ts over 40 estates worked by hand by the desk's tax specialist
Every tax figure matches to the pound

Step 6. Property tests for the taper
Add property-based tests with fast-check: the residence band never rises as the estate grows; relief is never more than the qualifying value; moving a death across 6 April 2027 changes the estate by exactly the pension value.
3 properties, 1,000 runs each, all pass.

Step 7. Find the edge cases a banker will meet
Read src/engine/iht.ts. List the estates where a banker's rough sum goes wrong: an estate over £2.35m with one residence band, a second death with both bands transferred, a pension that pushes an estate past the taper, farmland over £2.5m with a spouse's unused allowance. Write each as a failing test first.
7 edge cases; 2 failed first (transferred residence band, the pension date) and pass now.

Step 7.1. tests/edge-cases.test.ts

Step 8. The seven-year gift timeline
Write src/engine/gifts.ts: taperFactor for 3 to 7 years, the £3,000 annual exemption with one year carried forward, and a timeline for each client in gift-ledger.csv showing when each gift falls out of the estate.
gifts.ts with taper bands and the exemption; 612 gifts placed on 238 timelines.

Step 8.1. src/engine/gifts.ts

Step 9. Build the desk calculator as an artifact
Build a Claude artifact for the planning desk using iht.ts and gifts.ts. Left: the estate by asset (residence, investments, pension, unlisted company shares, farmland), marital status, transferred bands, charity share and date of death. Right: the bill, a waterfall from gross estate to tax, the residence band taper drawn as a line, and the gift timeline. A toggle compares a death before and after 6 April 2027. Header shows {client ref} only. A Print button makes one A4 page for the client file. Pounds with commas, no client names anywhere.
Built the artifact: two columns, a waterfall chart, the pension toggle and a one-page print view.

Step 9.1. iht-desk-calculator.html
The artifact, as published

Step 10. Microsoft 365
Save the printed summary as a PDF to the desk's client folder

Step 11. A waterfall chart style the client can read
Draw a waterfall chart style for an estate summary: gross estate, reliefs, nil-rate band, residence band, charity, tax. Navy and stone on white, large numerals, no gradients, labels in sentence case.
Four versions; the third chosen.

Step 11.1. waterfall-style-3.png
The chosen chart style

Step 12. Estate letter drafter
When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English, lists each assumption, and ends with the line the compliance team requires. Never recommend an action.

Step 13. Who reviews this estate

Step 14. Letters pass the compliance wording
Twelve draft letters from the agent
Each has the required line, no recommendation, every figure sourced

Step 15. Second-line review with the tax team
Book thirty minutes with the tax specialist
Walk through the 40 worked cases
Sign off the letter wording
Record the sign-off in the desk log

The calculator in daily use on the planning desk; a full estate takes four minutes instead of an afternoon.
`;

describe("buildWords: Copy (BP-02)", () => {
  it("is the example build's own words, in the page's order", () => {
    expect(buildWords(portable(), posts)).toBe(EXPECTED);
  });

  it("holds no field name, no code and no id", () => {
    const words = buildWords(portable(), posts);
    for (const field of ["Text:", "Reply:", "Summary:", "Model:", "Session:", "Made by:", "Source:", "Language:", "*prompt*"]) expect(words).not.toContain(field);
    expect(words).not.toContain("export function");
    expect(words).not.toContain("NIL_RATE_BAND");
    expect(words).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/);
    expect(words).not.toContain("typed-");
    expect(words).not.toContain("https://");
    expect(words).not.toContain("null");
  });

  it("never holds the explanation", () => {
    expect(buildWords(portable(), posts)).not.toContain("What this file is");
    expect(buildWords(portable(), posts)).not.toContain("OpenBuilds");
  });

  it("with no post, goes from the outcome to the steps", () => {
    const words = buildWords(portable(), []);
    expect(words).not.toContain("A desk calculator for UK inheritance tax");
    expect(words).toContain("from hypothetical test data to a printed summary.\n\nStep 1. Desk voice\n");
  });
});

describe("buildFile: Download (BP-02)", () => {
  it("is What this file is, then The post, then the whole build", () => {
    const file = buildFile(portable(), posts);
    expect(file.startsWith("## What this file is\n")).toBe(true);
    const about = file.indexOf("## What this file is");
    const post = file.indexOf("## The post");
    const whole = file.indexOf("## Build: Inheritance tax desk calculator");
    expect(about).toBe(0);
    expect(post).toBeGreaterThan(about);
    expect(whole).toBeGreaterThan(post);
    expect(file).not.toMatch(/^# /m);
    expect(file.slice(whole)).toBe(toMarkdown(portable()).replace(/^# .*$/m, "## Build: Inheritance tax desk calculator"));
  });

  it("explains the build in one constant, written once", () => {
    const file = buildFile(portable(), posts);
    expect(file.startsWith(BUILD_FILE_COPY.about)).toBe(true);
    for (const word of ["**Build**", "**Part**", "**Session**", "**Step**", "**Harness**", "**Model**", "**Tool**"]) expect(BUILD_FILE_COPY.about).toContain(word);
    expect(BUILD_FILE_COPY.about).not.toContain("\u2014");
  });

  it("has no post section for a build with no post", () => {
    const file = buildFile(portable(), []);
    expect(file).not.toContain("## The post");
    expect(file).toContain("## What this file is");
    expect(file).toContain("## Build: ");
  });
});

describe("toMarkdown's Cost line (BP-02)", () => {
  it("is not written for a build with no cost", () => {
    expect(toMarkdown(portable())).not.toMatch(/Cost:/);
    expect(toMarkdown(portable({ cost_setup: null, cost_monthly: null }))).not.toMatch(/Cost:/);
  });

  it("is written when there is one", () => {
    expect(toMarkdown(portable({ cost_setup: null, cost_monthly: 20, currency: "GBP" }))).toContain("- Cost: 20 GBP a month");
  });

  it("heads a piece with no title by what the page calls it, never null", () => {
    const markdown = toMarkdown(portable());
    expect(markdown).not.toMatch(/· null$/m);
    expect(markdown).toContain("### Step 2.1 · iht-rules-2026-27.md");
  });
});
