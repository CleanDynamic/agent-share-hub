## What this file is

This file was downloaded from OpenBuilds (openbuilds.ai), a site where people share how they built something with AI, so others can reuse it, rebuild it and help improve it.

A build is laid out like this:

- **Build**: everything the person made and shared: a title, what it achieves, the post, and the steps.
- **Part**: a named group of sessions inside a build, for one stream of work.
- **Session**: one conversation in one harness (Claude Code, Cursor, ChatGPT and others), with its steps in order.
- **Step**: one thing done in a session: a prompt, a tool call, an agent, a check, code, a file or an output. Steps are numbered; 3.1 is the first step inside step 3.
- **Harness**: the app a session ran in. **Model**: the model it used. **Tool**: something a model called, such as an MCP server.

The post is the builder's own account of what they made and why. The steps are the prompts, files and settings they used, in the order they used them. Read the post for intent and the steps for method. Nothing here has been run for you: to use the build, follow the steps in your own harness.

## The post

A desk calculator for UK inheritance tax under the 2026/27 rules, built as a Claude artifact for a private banker at Coutts in London. Put in an estate by asset and it gives the bill, the residence band taper, the gift timeline, and what changes when pensions come into the estate on 6 April 2027.
Every client and figure here is hypothetical.

The figures come from the rules table, gathered in Gemini with web search. The engine matches 40 estates worked by hand to the pound.
For C-0147 the pension adds £534,600 of tax: £2,041,200 before 6 April 2027, £2,575,800 from it.

No client name appears anywhere: the header shows the desk's client ref only. Print makes one A4 page for the client file, and the letter drafter writes the covering letter, checked against the compliance wording.

Gifts sit on a seven-year timeline with taper relief, from the gift timeline session. Test data: 240 made-up estates and 612 gifts.
How it was made: Rules and data, Engine, The calculator, Checks and rollout.

## Build: Inheritance tax desk calculator

**Outcome.** A Claude artifact a private banker uses to work out a client's inheritance tax bill under the 2026/27 rules, from hypothetical test data to a printed summary.

- Shape: app
- Made with: gemini, claude, claude-code, cursor, codex, chatgpt
- Cost: 
- Source: https://openbuilds.ai/b2/iht-desk-calculator
- Exported: 2026-12-07T15:39:57.225Z

## Before you start

Nothing is listed as a prerequisite.

## Sessions

- Session 1: Gemini · Gemini 3.1 Pro
- Session 2: Claude · Opus 5.5
- Session 3: Claude Code · Opus 5.5 · High effort
- Session 4: Cursor · GPT-5.5
- Session 5: Codex · GPT-5.3-Codex
- Session 6: Claude · Sonnet 5.5
- Session 7: ChatGPT · GPT Image 2
- Session 8: Claude Code · Haiku 5.5

## Steps

### 1. Desk voice

*system_prompt*

Text:

```
You support a private banker on a London wealth planning desk. Write in plain British English. Quote every figure in pounds with its tax year, cite the gov.uk page it comes from, and never give a client-specific recommendation: say what the rules do, not what the client should do.
```

- Step: true
- Scope: all
- Version: v3
- Session: typed-20000000-0000-4000-8000-000000000001

### 2. Every inheritance tax rule a 2026/27 estate can meet

*prompt*

- Ran with: Gemini 3.1 Pro

Text:

```
List every UK inheritance tax rule an estate can meet for a death between 6 April 2026 and 5 April 2028. For each: the rule, the figure, the date it starts or ends, and the gov.uk page. Cover the nil-rate band and its freeze, the residence nil-rate band and its taper above £2m, transfers between spouses, the new £2.5m allowance for 100% agricultural and business relief and the 50% rate above it, unused pensions coming into the estate from 6 April 2027, gifts and taper relief, the annual exemption, the 36% charity rate and the ten-year instalment option. Table first, then any rule you are unsure of.
```

- Model: Gemini 3.1 Pro
- Reply: A table of 14 rules with figures, start dates and gov.uk sources. Flagged as uncertain: how the nil-rate band is shared between the free estate and a pension.
- Context: {"from":"gemini_app","web_search":true,"earlier":0}
- Session: typed-20000000-0000-4000-8000-000000000001

### 3. null

*document*

- Step: true
- Title: iht-rules-2026-27.md
- Size: 18400
- Made by: 2
- Summary: The 14 rules as a table, with sources
- Session: typed-20000000-0000-4000-8000-000000000001

### 4. Client estates (hypothetical)

*dataset*

- Step: true
- Description: 240 made-up client estates in the shape the desk's planning sheet uses. No real client is in it.
- Use: testing
- Format: CSV
- Rows: 240

Source:

```
Synthetic, written for this build
```

- Licence: Internal
- Columns:
  - client_ref
  - age
  - marital_status
  - residence_gbp
  - to_descendants
  - investments_gbp
  - pension_dc_gbp
  - unlisted_bpr_gbp
  - farmland_apr_gbp
  - charity_pct
  - transferred_nrb_pct
  - transferred_rnrb_pct
- Sample:
  - C-0147,78,widowed,2850000,yes,4100000,1650000,600000,0,10,100,100
  - C-0212,64,married,1900000,yes,2250000,980000,0,3200000,0,0,0
  - C-0389,83,single,1150000,no,760000,0,0,0,25,0,0
  - C-0455,71,widowed,780000,yes,240000,310000,0,0,0,100,100
- Session: typed-20000000-0000-4000-8000-000000000002

### 5. Gift ledger (hypothetical)

*dataset*

- Step: true
- Description: Lifetime gifts for the same 240 estates, seven years back.
- Use: testing
- Format: CSV
- Rows: 612

Source:

```
Synthetic, written for this build
```

- Columns:
  - client_ref
  - date
  - recipient
  - amount_gbp
  - type
- Sample:
  - C-0147,2019-03-14,daughter,250000,PET
  - C-0147,2023-12-01,grandson,3000,annual_exemption
  - C-0212,2019-06-30,discretionary trust,400000,CLT
- Session: typed-20000000-0000-4000-8000-000000000002

### 6. Check both datasets against the rules

*prompt*

- Ran with: Opus 5.5

Text:

```
Here are two CSVs: client estates and their gift ledger, both made up for testing. Using the rules table, check every row: a residence passed to descendants needs a residence value; a transferred band can't exceed 100%; a gift older than seven years can be dropped; a CLT into a trust needs its own flag. Give me the rows you changed and why, then the cleaned files.
```

- Model: Opus 5.5
- Uses:
  - Kind: output · Node id: 3
  - Kind: output · Node id: 4. Client estates (hypothetical)
  - Kind: output · Node id: 5. Gift ledger (hypothetical)
- Reply: 238 estates kept, 2 dropped (residence missing). 41 gifts older than seven years removed. 6 CLTs flagged for the trust rules.
- Attachments:
  - Id: a1 · Name: client-estates.csv · Kind: spreadsheet
  - Id: a2 · Name: gift-ledger.csv · Kind: spreadsheet
- Session: typed-20000000-0000-4000-8000-000000000002

### 7. null

*document*

- Step: true
- Title: estates-clean.csv
- Size: 41200
- Rows: 238
- Made by: 6
- Summary: 238 estates, checked
- Session: typed-20000000-0000-4000-8000-000000000002

### 8. null

*repo*

- Step: true
- Url: github.com/planning-desk/iht-engine
- Ownership: own
- Description: The desk's calculation engine and its tests.
- Usage:
  - dependency
- Licence spdx: UNLICENSED
- Author: planning-desk
- Session: typed-20000000-0000-4000-8000-000000000003

### 9. Write the engine from the rules table

*prompt*

- Ran with: Opus 5.5 · High effort

Text:

```
In iht-engine, write src/engine/iht.ts from iht-rules-2026-27.md. Pure functions only: residenceBand with the taper and a transferred band, reliefOn with the £2.5m allowance and 50% above it, estateOf that adds the pension only for deaths from 6 April 2027, and rateFor with the 36% charity rate. Every figure is a named constant with the tax year in a comment. Then run it over estates-clean.csv and show me five estates in full.
```

- Model: Opus 5.5
- Uses:
  - Kind: output · Node id: 3
  - Kind: output · Node id: 7
- Reply: Wrote iht.ts with 5 constants and 4 functions. Ran 238 estates; C-0147 owes £2,575,800 for a death after 6 April 2027 and £2,041,200 before it.
- Session: typed-20000000-0000-4000-8000-000000000003

### 10. src/engine/iht.ts

*code*

Source:

```ts
// src/engine/iht.ts: UK inheritance tax for deaths from 6 April 2026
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

```

- Filename: src/engine/iht.ts
- Tool: claude-code
- Made by: 9
- Session: typed-20000000-0000-4000-8000-000000000003

### 11. Engine matches 40 worked cases

*eval_run*

- Tested: Runs iht.ts over 40 estates worked by hand by the desk's tax specialist
- Passing: Every tax figure matches to the pound
- Passed: 40
- Total: 40
- Run at: 2026-11-26
- Uses:
  - Kind: output · Node id: 10. src/engine/iht.ts
- Cases:
  - Input: C-0147, death 1 May 2027 · Expected: £2,575,800 · Actual: £2,575,800 · Passed: true
  - Input: C-0147, death 1 Dec 2026 · Expected: £2,041,200 · Actual: £2,041,200 · Passed: true
  - Input: C-0212, farmland £3.2m · Expected: £2,062,000 · Actual: £2,062,000 · Passed: true
  - Input: C-0455, second death · Expected: £132,000 · Actual: £132,000 · Passed: true
- Session: typed-20000000-0000-4000-8000-000000000003

### 12. Property tests for the taper

*prompt*

- Ran with: Sonnet 5.5 · High effort

Text:

```
Add property-based tests with fast-check: the residence band never rises as the estate grows; relief is never more than the qualifying value; moving a death across 6 April 2027 changes the estate by exactly the pension value.
```

- Model: Sonnet 5.5
- Uses:
  - Kind: output · Node id: 10. src/engine/iht.ts
- Reply: 3 properties, 1,000 runs each, all pass.
- Session: typed-20000000-0000-4000-8000-000000000003

### 13. Find the edge cases a banker will meet

*prompt*

- Ran with: GPT-5.5

Text:

```
Read src/engine/iht.ts. List the estates where a banker's rough sum goes wrong: an estate over £2.35m with one residence band, a second death with both bands transferred, a pension that pushes an estate past the taper, farmland over £2.5m with a spouse's unused allowance. Write each as a failing test first.
```

- Model: GPT-5.5
- Uses:
  - Kind: output · Node id: 10. src/engine/iht.ts
- Reply: 7 edge cases; 2 failed first (transferred residence band, the pension date) and pass now.
- Session: typed-20000000-0000-4000-8000-000000000004

### 14. tests/edge-cases.test.ts

*code*

Source:

```ts
// tests/edge-cases.test.ts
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

```

- Filename: tests/edge-cases.test.ts
- Tool: cursor
- Made by: 13
- Session: typed-20000000-0000-4000-8000-000000000004

### 15. The seven-year gift timeline

*prompt*

- Ran with: GPT-5.3-Codex

Text:

```
Write src/engine/gifts.ts: taperFactor for 3 to 7 years, the £3,000 annual exemption with one year carried forward, and a timeline for each client in gift-ledger.csv showing when each gift falls out of the estate.
```

- Model: GPT-5.3-Codex
- Uses:
  - Kind: output · Node id: 7
  - Kind: output · Node id: 10. src/engine/iht.ts
- Reply: gifts.ts with taper bands and the exemption; 612 gifts placed on 238 timelines.
- Session: typed-20000000-0000-4000-8000-000000000005

### 16. src/engine/gifts.ts

*code*

Source:

```ts
// src/engine/gifts.ts: gifts in the seven years before death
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

```

- Filename: src/engine/gifts.ts
- Tool: codex
- Made by: 15
- Session: typed-20000000-0000-4000-8000-000000000005

### 17. Build the desk calculator as an artifact

*prompt*

- Ran with: Sonnet 5.5

Text:

```
Build a Claude artifact for the planning desk using iht.ts and gifts.ts. Left: the estate by asset (residence, investments, pension, unlisted company shares, farmland), marital status, transferred bands, charity share and date of death. Right: the bill, a waterfall from gross estate to tax, the residence band taper drawn as a line, and the gift timeline. A toggle compares a death before and after 6 April 2027. Header shows {client ref} only. A Print button makes one A4 page for the client file. Pounds with commas, no client names anywhere.
```

- Model: Sonnet 5.5
- Uses:
  - Kind: output · Node id: 10. src/engine/iht.ts
  - Kind: output · Node id: 16. src/engine/gifts.ts
  - Kind: output · Node id: 14. tests/edge-cases.test.ts
- Variables:
  - Name: client ref · Description: The desk's reference, never a name
- Reply: Built the artifact: two columns, a waterfall chart, the pension toggle and a one-page print view.
- Session: typed-20000000-0000-4000-8000-000000000006

### 18. null

*document*

- Step: true
- Title: iht-desk-calculator.html
- Size: 96000
- Made by: 17
- Summary: The artifact, as published
- Session: typed-20000000-0000-4000-8000-000000000006

### 19. null

*integration*

- Step: true
- Service: Microsoft 365
- Connection: mcp
- Scopes: Save the printed summary as a PDF to the desk's client folder
- Permissions: write
- Plan: Business
- Session: typed-20000000-0000-4000-8000-000000000006

### 20. A waterfall chart style the client can read

*prompt*

- Ran with: GPT Image 2

Text:

```
Draw a waterfall chart style for an estate summary: gross estate, reliefs, nil-rate band, residence band, charity, tax. Navy and stone on white, large numerals, no gradients, labels in sentence case.
```

- Model: GPT Image 2
- Reply: Four versions; the third chosen.
- Session: typed-20000000-0000-4000-8000-000000000007

### 21. null

*document*

- Step: true
- Title: waterfall-style-3.png
- Size: 412000
- Made by: 20
- Summary: The chosen chart style
- Session: typed-20000000-0000-4000-8000-000000000007

### 22. Estate letter drafter

*agent_config*

- Model: Haiku 5.5
- Uses:
  - Kind: output · Node id: 18

System prompt:

```
When a calculation is saved, draft a one-page letter that explains the figures to the client in plain English, lists each assumption, and ends with the line the compliance team requires. Never recommend an action.
```

- Runs: {"how":"event","detail":"a calculation is saved in the calculator"}
- Session: typed-20000000-0000-4000-8000-000000000008

### 23. Who reviews this estate

*decision*

- Provider: anthropic
- Model: Haiku 5.5
- Via: api
- Questions:
  - Id: reviewer · Type: choice · Instructions: Who must review this estate before it goes to the client? · Options: [{"key":"banker"},{"key":"tax specialist"},{"key":"legal"}]
- Answer: {"reviewer":{"value":"tax specialist","sure":88}}
- Session: typed-20000000-0000-4000-8000-000000000008

### 24. Letters pass the compliance wording

*eval_run*

- Tested: Twelve draft letters from the agent
- Passing: Each has the required line, no recommendation, every figure sourced
- Passed: 12
- Total: 12
- Run at: 2026-12-01
- Uses:
  - Kind: output · Node id: 22. Estate letter drafter
- Session: typed-20000000-0000-4000-8000-000000000008

### 25. Second-line review with the tax team

*manual_step*

Text:

```
Book thirty minutes with the tax specialist
Walk through the 40 worked cases
Sign off the letter wording
Record the sign-off in the desk log
```

- Tool: Microsoft Teams
- Session: typed-20000000-0000-4000-8000-000000000008

### 26. null

*result*

- Summary: The calculator in daily use on the planning desk; a full estate takes four minutes instead of an afternoon.
- Kind: deployed
- Session: typed-20000000-0000-4000-8000-000000000008
