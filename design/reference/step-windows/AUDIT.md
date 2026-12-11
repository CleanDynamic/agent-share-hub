# Step window forensic audit

Dec 11, 2026 · @Miles King

## Purpose and scope

This report is the instrument for auditing every step window on a build page. It sets the standard each window must meet, says how to measure against it, and gives a log for what fails.

**In scope:** the window for every kind of step (session, prompt, tool, agent and team, check, repository, dataset, retrieval, decision, code, shared instructions, result and file). That covers builder and reader modes, both themes, and desktop, iPad and phone.

**Out of scope:** the List, the Map, Classification, Preview and Post. The tile counts only where the window depends on it: kind names, step numbers and counts.

**How to use it**

1. Settle the open decisions first. D1, D2 and D5 change thresholds in the standard.
2. Capture each window in the states listed under Method, and run the two measuring scripts.
3. Run Checklist A on every capture, then the Checklist B row for that kind.
4. Log each failure with its check, measured value, expected value and severity.
5. A window passes when it has no critical and no major findings.

**Order of authority:** a governing spec named in CLAUDE.md, then the openbuilds-ui-uniform skill, then the theme tokens in code, then this report. This report's window rules extend the uniform skill; where they change one of its values, the change is listed as a decision. The build editor has its own layout rules, which this report hasn't reviewed. Where those conflict with this report, they win until reconciled (D9).

## The window's contract

The rationale makes six promises, each written below as a test. At baseline, one passes, four fail, and one fails by design.

| ID | Promise in the rationale | Test | Baseline |
| --- | --- | --- | --- |
| C1 | The List stays light; full detail is one click away | The tile shows number, kind, title and counts; one click or tap opens the window | Pass (prompt and dataset tiles) |
| C2 | Each kind asks its own questions | The Checklist B fields for the kind are present, and the shell is the same for every kind (Checklist A) | Fail: the prompt and dataset shells differ |
| C3 | The builder answers one question at a time and can skip, which saves as "Not recorded" | The builder sees one question or section at a time, with a visible Skip that records "Not recorded" | Fail: a long form with no Skip |
| C4 | The reader sees plain sections; anything not recorded is left out, "so nothing looks complete when it isn't" | The reader view separates the five value states and opens with a rebuild-gaps line | Fails by design: leaving gaps out makes a step look complete |
| C5 | A reader can trust, copy, quote, suggest an edit and rebuild | Rebuild-critical fields are present or marked; text is verbatim where labelled verbatim; main content can be copied; related steps are links | Fail: the response is a summary, and related steps aren't links |
| C6 | Kinds with one main input show it, with every optional detail behind a closed row | One main input is open, and everything optional sits behind one named disclosure | Fail: the dataset window opens all eight fields |

**Proposed wording for C4:** "The reader sees the same facts as plain sections. Anything relevant but not recorded is marked, and anything that doesn't apply is left out, so nothing looks complete when it isn't."

**C3 needs a decision (D8).** The builder window is a form today. Either the promise changes, or the builder flow becomes one question at a time.

## Method

Measure in the browser, not from screenshots. Computed styles show which token sets a gap, size or colour; a screenshot shows only how it looks, at an unknown scale.

**Capture set**

| Dimension | Values |
| --- | --- |
| Kind | All 13 |
| Mode | Builder, reader |
| Theme | Dusk, Exhibition |
| Viewport (px) | 1440 × 900 desktop; 1180 × 820 iPad landscape; 820 × 1180 iPad portrait; 390 × 844 phone |
| Content | Empty; typical; maximal (a 120-character title, 12 or more columns, a 4,000-character response, 10 inputs) |
| State | Loading, saving, saved, error, first and last step, keyboard focus |

Start with every kind in both modes, with typical content, in Dusk, on desktop and iPad landscape: 52 captures. Then add maximal content, then the remaining themes, viewports and states.

**For each capture**

1. Open the window, then run the census script and the gap script in the browser console.
2. Record the window width, each text style, each control size, the left edges and every gap.
3. Save a screenshot named kind-mode-theme-viewport-state.png for the findings log.
4. On iPad, check that each control's hit area is at least 44 × 44.
5. If you only have screenshots, measure gaps as ratios and state the scale.

**Census script: text styles, control sizes, left edges**

```js
// Step window census. Open one step window, then paste this into the console.
(() => {
  const win = document.querySelector('[role="dialog"]');
  if (!win) return console.warn('No open dialog found: change the selector');
  const edge = win.getBoundingClientRect().left;
  const styles = {}, controls = {}, lefts = {};
  const addLeft = x => { const k = Math.round(x - edge); lefts[k] = (lefts[k] || 0) + 1; };
  const walk = document.createTreeWalker(win, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, text = node.textContent.trim();
    if (!text) continue;
    const cs = getComputedStyle(node.parentElement);
    const key = [cs.fontSize, cs.fontWeight, cs.lineHeight, cs.fontFamily.split(',')[0], cs.color].join(' | ');
    (styles[key] ??= []).push(text.slice(0, 40));
    const range = document.createRange();
    range.selectNodeContents(node);
    addLeft(range.getBoundingClientRect().left);
  }
  win.querySelectorAll('button, a, input, select, textarea, [role="combobox"], [role="switch"]').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const key = `${el.tagName.toLowerCase()} ${Math.round(r.width)} × ${Math.round(r.height)}`;
    (controls[key] ??= []).push((el.getAttribute('aria-label') || el.innerText || el.value || '').trim().slice(0, 30));
    addLeft(r.left);
  });
  console.log('Window width:', Math.round(win.getBoundingClientRect().width));
  console.table(Object.entries(styles).map(([style, t]) => ({ style, uses: t.length, examples: t.slice(0, 3).join(' / ') })));
  console.table(Object.entries(controls).map(([control, t]) => ({ control, uses: t.length, examples: t.slice(0, 3).join(' / ') })));
  console.table(Object.entries(lefts).sort((a, b) => a[0] - b[0]).map(([left, count]) => ({ left, count })));
})();
```

**Gap script: vertical gaps between stacked blocks, flagged when off the scale**

```js
// Step window gap census. Open one step window, then paste this into the console.
(() => {
  const win = document.querySelector('[role="dialog"]');
  if (!win) return console.warn('No open dialog found: change the selector');
  const scale = [0, 4, 8, 12, 16, 24, 32, 48, 64];
  const name = el => String(el.innerText || el.getAttribute('aria-label') || el.tagName).trim().split('\n')[0].slice(0, 32);
  const rows = [];
  [win, ...win.querySelectorAll('*')].forEach(parent => {
    const kids = [...parent.children].filter(k => {
      const r = k.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    for (let i = 1; i < kids.length; i++) {
      const a = kids[i - 1].getBoundingClientRect(), b = kids[i].getBoundingClientRect();
      if (b.top < a.bottom - 0.5) continue; // side by side, not stacked
      const gap = Math.round(b.top - a.bottom);
      rows.push({ gap, onScale: scale.includes(gap), above: name(kids[i - 1]), below: name(kids[i]) });
    }
  });
  console.table(rows);
  console.log('Off-scale gaps:', rows.filter(r => !r.onScale).length, 'of', rows.length);
})();
```

**Reading the numbers**

- The gap script measures the gaps between boxes, which is what spacing tokens set. The visible gap is larger by the half-leading of the text on either side. Judge token use on box gaps and grouping on visible gaps.
- More than six text styles in the census is a finding before any detail is read.
- Left edges should cluster at the 24 px inset and 36 px (text inside controls). Values within 4 px of those are drift.
- If the window isn't marked role="dialog", change the selector in both scripts.

## The standard

Every window uses one shell and four tiers, eight gaps, six text roles and one height for buttons and fields. Anything outside these is a finding. The checklists and the findings log refer to the rule IDs below.

&#91;embedded content: step window anatomy · header, four tiers, footer\]

The header and footer stay fixed and only the body scrolls. Content comes first, and details come last.

### Structure

| ID | Rule |
| --- | --- |
| H1 | One shell for every kind: a fixed header, one scrolling body and a fixed footer. |
| H2 | The body runs in this order: content, inputs, outputs, facts, then more details. |
| H3 | One heading level inside the body, with no sections inside sections. |
| H4 | Every section is the same component: a heading row, then its items. |
| H5 | Aim for three to five section groups before More details. This is a working target, not a cognitive limit. |
| H6 | Rebuild-critical fields never sit inside More details. |

### Type roles

| Role | Size / weight / line height (px) | Used for |
| --- | --- | --- |
| Window title | 20 / 500 / 28, wrapping to up to 3 lines | The step's title |
| Section heading | 16 / 500 / 24 (D1) | Section names |
| Field label | 13 / 500 / 20 | Labels above fields; keys in key–value rows |
| Body | 14 / 400 / 20 (D1) | Values, prose, list rows |
| Secondary | 12 / 400 / 16, secondary colour | Meta line, help under a field, counts, footer status |
| Mono | 12 or 13, monospace | Code, file names, IDs, token counts, CSV |

| ID | Rule |
| --- | --- |
| T1 | Each role has exactly one style, and the window uses no other styles. |
| T2 | Roles that share a style never share a position: meta only in the header, help only under its field, counts only after a heading, status only in the footer. Errors add the error colour and an icon. |
| T3 | Nothing essential is smaller than 12 px, and 11 px appears only in tags. Weights are 400 and 500 only. |
| T4 | Titles and relation rows wrap or show their full text. They never cut off unless the full text is one tap away. |
| T5 | Monospace never sets step titles or prose. |

### Spacing

| ID | Between | Gap (px) |
| --- | --- | --- |
| S1 | Eyebrow and title; title and meta line | 4 |
| S2 | A label and its field | 8 |
| S3 | A field and its help or error line (the error line is reserved, 16 high) | 4 |
| S4 | A section heading and its first item | 12 |
| S5 | Items within a section (fields, key–value rows) | 16 |
| S6 | List rows (48 high, divided by a 1 px line) | 0 |
| S7 | Sections | 32 |
| S8 | Window edge to content on every side; header to body; body to footer | 24 |

| ID | Rule |
| --- | --- |
| S9 | Every gap in the window is one of the values above. |
| S10 | Each boundary is at least twice the gap inside it: 8, then 16, then 32. This is a house convention; research supports the order, not the ratio. |
| S11 | No element sits the same distance from two groups. |

### Position

| ID | Rule |
| --- | --- |
| P1 | Header row 1 is 32 high. The eyebrow ("6 · Prompt") sits on the left; previous, next and close sit on the right, each a 32 px square. |
| P2 | The title and meta line sit below row 1, at full width. |
| P3 | A heading row reads "Section title · count" on the left, with at most one section action on the right. Counts never sit on the right. |
| P4 | Actions have three places only: window (header and footer), section (right of the heading row) and item (at the row's end, in one aligned column). |
| P5 | Editable fields have their labels above them. Read-only facts are key–value rows, with one key width per window. There are no trailing labels, and placeholders never stand in for labels. A switch's label follows the switch. |
| P6 | One left edge, at the 24 px inset. Text inside controls starts 12 px in. |
| P7 | The footer's left holds save status only; its right holds one action. |

### Size

| ID | Rule |
| --- | --- |
| Z1 | 448 px for a single focus. Use 768 px only for two panes that complement each other, such as input beside output or schema beside sample, and never just to fit more fields. Offer "Open full page" for sustained work. |
| Z2 | Buttons, inputs and selects are 32 high; icon buttons in rows are 24; list rows are at least 48. Switches are 24 × 40, tags 20 and icons 16. |
| Z3 | On touch screens, every control has a hit area of at least 44 × 44. |
| Z4 | A field's width matches the value it expects: short numbers get 6–10 characters; names and identifiers get the full width. State limits in words, not by width. |
| Z5 | Read-only prose is text, not a disabled text box. Editable prose starts at 4–6 lines and grows, so only the body scrolls. Code, CSV and logs sit in a viewer with its own horizontal scroll, copy and expand. |
| Z6 | Sample rows show as a table with column headers and no wrapping inside cells. |
| Z7 | Radius comes from radius.ts, and no control is pill-shaped (D2). |

### Words

| ID | Rule |
| --- | --- |
| W1 | The eyebrow reads "\[step number\] · \[Kind\]", never "\[Kind\] \[number\]", which reads as the nth of that kind. |
| W2 | Kind names match the tile and the rationale word for word (D6). |
| W3 | Relations are Inputs and Outputs. Each row reads "\[n\] · \[Kind\] · \[title\]", with file names in monospace, and opens that step. Never "Output of n", and never separate Uses, Used by, Makes and Attached headings. |
| W4 | No two labels differ by only a word or a suffix, as "Uses" and "Used by" do. |
| W5 | A disclosure names what it holds: "More details: temperature, tools, notes". |
| W6 | One unit per kind of content: prose is counted in words, with characters only where a hard limit exists. A limit is stated once, where it applies. |
| W7 | Every label has a job. No unexplained "Title · optional", no generic kind description, no repeated step number and no keyboard hints on touch screens. |
| W8 | "Response" means verbatim. A summary is labelled "Response summary" and links to the full output. |

### Values and completeness

| State | The reader sees |
| --- | --- |
| Present | The value |
| Relevant but not recorded | "Not recorded", with a reason if it matters |
| Confirmed none | "None", or words such as "No external tools" |
| Not applicable | Nothing, unless a stable row is needed for comparison |
| Withheld | "Not shared" |

| ID | Rule |
| --- | --- |
| V1 | The builder sets each state on purpose. Untouched, "Not recorded" and "None" are three different things. |
| V2 | The reader view opens with a rebuild-gaps line, such as "6 of 8 rebuild details recorded: missing model version, dataset source". The count covers only the rebuild-critical fields that apply to that kind. |
| V3 | Values that can be read from an attached file, such as format, record count, columns and samples, come from the file rather than from typing. |
| V4 | Numbers use tabular figures, with thousands separators in the reader view and units in their labels. |

### Saving and state

| ID | Rule |
| --- | --- |
| A1 | Every window saves the same way: drafts save automatically with visible status, and publishing is a separate, explicit act (D5). |
| A2 | A filled button is used only for an action that commits something, and there is at most one per window. Close is never filled. |
| A3 | Previous and next follow List order and show "Step 6 of 7". At either end, the unavailable arrow's icon dims, but its fill doesn't change (D4). |
| A4 | Loading, empty, saving, saved, error and focus states all exist, and switching between them moves nothing. |
| A5 | One surface edits each field. The side panel and the window never edit the same field (D3). |

## Checklist A: the window shell

Run all 34 checks on every capture, in the order an eye meets the window: header, body, sections, type, controls, footer, then reader view. "Census" and "gaps" refer to the two scripts under Method.

| ID | Area | Check | Passes when | Rules |
| --- | --- | --- | --- | --- |
| A-01 | Header | The eyebrow reads "\[n\] · \[Kind\]" | The text matches the tile exactly | W1, W2 |
| A-02 | Header | The title is the window title style and shows in full | The census shows 20 / 500; a 120-character title shows in full | T1, T4 |
| A-03 | Header | The meta line runs full width | No word sits alone on a second line at 448 px | P2 |
| A-04 | Header | Previous, next and close sit on row 1 | Each is a 32 px square, right-aligned | P1, Z2 |
| A-05 | Header | The arrows follow List order | The first and last steps dim the unavailable arrow's icon without changing its fill | A3 |
| A-06 | Body | The body order is fixed | Content, inputs, outputs, facts, more details | H2 |
| A-07 | Body | The body has one heading level and a few groups | 3–5 groups before More details, with nothing rebuild-critical inside it | H3, H5, H6 |
| A-08 | Body | Only the body scrolls | No text box scrolls on its own at maximal content | Z5 |
| A-09 | Body | Gaps are on the scale | The gap script reports zero off-scale gaps | S9 |
| A-10 | Body | Gaps show grouping | Each boundary is at least twice the gap inside it, and nothing is equidistant between two groups | S10, S11 |
| A-11 | Body | Edges align | One left edge, control text 12 px in, item actions in one right-aligned column | P4, P6 |
| A-12 | Sections | Heading rows follow one grammar | "Title · count" on the left, at most one action on the right | P3 |
| A-13 | Sections | Relation rows follow one format | "\[n\] · \[Kind\] · \[title\]", and each row opens its step | W3 |
| A-14 | Sections | Labels sit in one place per field family | Above editable fields; read-only facts as key–value rows with one key width | P5 |
| A-15 | Sections | Every label has a job | Disclosures name their contents; one unit per kind of content; no orphan helper text | W5, W6, W7 |
| A-16 | Sections | Labels are distinct | No two labels differ by one word or suffix | W4 |
| A-17 | Type | Text styles map to roles | The census shows six styles or fewer, each mapped to one role | T1 |
| A-18 | Type | Shared styles are separated by position | No two roles share both a style and a position | T2 |
| A-19 | Type | Sizes and weights are legal | Nothing essential under 12 px; 11 px only in tags; weights 400 and 500 only | T3 |
| A-20 | Type | Monospace has one job | Used only for code, file names, IDs and counts | T5 |
| A-21 | Controls | Control heights are uniform | 32 for buttons, inputs and selects; 24 for icon buttons in rows; rows at least 48 | Z2 |
| A-22 | Controls | Touch targets are large enough | Every control's hit area is at least 44 × 44 on iPad | Z3 |
| A-23 | Controls | Field widths fit their values | Short numbers get short fields; names and identifiers get the full width | Z4 |
| A-24 | Controls | Structured content sits in a viewer | Samples as a table with no wrapping; code and logs scroll sideways | Z5, Z6 |
| A-25 | Controls | Shapes come from tokens | The radius matches radius.ts, and no control is a pill | Z7 |
| A-26 | Footer | The footer has one grammar | Save status on the left, one action on the right | P7 |
| A-27 | Footer | Emphasis is earned | A filled button appears only for a committing action, and at most once | A2 |
| A-28 | Footer | Saving matches every other kind | The same save model and the same status words | A1 |
| A-29 | State | Every state exists and holds still | Loading, empty, saving, saved, error and focus captured; nothing moves between them | A4 |
| A-30 | State | Both themes work | Surfaces keep their direction; text contrast at least 4.5:1, UI at least 3:1 | Uniform skill |
| A-31 | Reader | Gaps are visible | A rebuild-gaps line opens the view, and the five value states are used correctly | V1, V2 |
| A-32 | Reader | Content can be trusted and copied | Prose shows as text, main content has a copy action, and "Response" is verbatim | Z5, W8 |
| A-33 | Data | Derived values match their source | Format, record count, columns and samples match the attached file | V3, V4 |
| A-34 | Data | Each field has one editing surface | The window and the side panel never edit the same field | A5 |

## Checklist B: content by kind

Each kind's window must hold the fields below, in the tier shown, with its rebuild-critical fields never hidden. The fields come from the rationale and the prompt and dataset windows. Where the rationale is silent (repository, retrieval, decision, code, result and file), the entries are proposals to confirm against the live window.

| Kind | Content (open, first) | Facts | Rebuild-critical | Kind-specific checks |
| --- | --- | --- | --- | --- |
| Session | What it was for, and what was set up first | Harness, model and version, where it worked, time, tokens, cost | Harness, model and version, permissions, setup | Permissions listed as capabilities, not prose; time, tokens and cost in tabular figures with units; the model always shown with its version; the steps it contains listed in order |
| Prompt | The prompt text, verbatim, then the response | Model (marked "from session" unless overridden), date | Prompt text, model, inputs | "Response" is verbatim, otherwise "Response summary" with a link to the full output; each input tagged as an attached file, an earlier step or session context; copy prompt; attachment order shown only when there are attachments |
| Tool | What it did | App, how it was connected, whose account, what it needs | App, connection, requirements | The account shown as a role or "Not shared" unless the builder chose to publish it; requirements as a list |
| Agent and team | Its definition: instructions and roles | How it starts, when it finishes, how many run at once | Start trigger, finish condition, tools it can use | What it can use under Inputs and what it produces under Outputs, in the standard row format; concurrency as a number |
| Check | Cases and rounds, as a table of case, expected and result | Pass count per round | Cases, pass criteria | Results shown by icon and word, not colour alone; counts add up; rounds in order |
| Repository | Repository and reference: URL, branch, commit | Licence, path | Commit or tag | Commit in monospace, shortened in view and copied in full |
| Dataset | The file, with format, record count, columns and up to 5 sample rows read from it; samples as a table | Source, licence, use | File availability, source, record count, columns | Derived values not retyped; count matches the file; the description doesn't repeat structured fields |
| Retrieval | What is retrieved, and from where | Retrieval settings | Source and settings | Confirm fields against the live window |
| Decision | The decision and its reason | Alternatives considered, date | The decision | Confirm fields against the live window |
| Code | Code in a viewer with line numbers and copy | Language, runtime, version | Code, runtime and version | Sideways scroll, no prose wrapping; monospace at 13 |
| Shared instructions | The instructions text, verbatim, with its version | Where they apply | Text, version | Name matches the tile, which says "System prompt" today (D6); version shown in the meta line |
| Result | The result: a value, file or output | How and when it was measured | The result and how it was measured | Numbers with units; links to the step that produced it |
| File | A preview, with name, type, size and rows | Which step made it, under Inputs | File availability | Missing from the rationale's list of kinds (D6); the preview follows Z6 |

**Kinds with one main input** (repository, dataset, retrieval, decision, code, shared instructions, result): the main input is open, and every optional field sits behind one named More details disclosure. Rebuild-critical fields show as facts, never inside the disclosure.

## Severity, scoring and the findings log

A window passes with zero critical and zero major findings. Severity is set by what the failure does to a reader or builder, not by how far a value is off.

| Severity | Meaning | Examples |
| --- | --- | --- |
| Critical | Misleads a reader about a figure, a relation or what was sent, or risks lost work | A sample value wrapped mid-number; a dataset labelled "Output of 4"; a summary labelled "Response"; no way to tell whether Close saves |
| Major | Breaks grouping, hierarchy or consistency enough to slow or confuse | Title and body the same size; a control equidistant between two sections; a shell that differs between kinds; a title cut off |
| Minor | An off-scale value or drift that doesn't change grouping or meaning | A 3 px edge drift; a ragged action column; mixed units |
| Note | Needs a decision, or an observation with no rule yet | Radius values; navigation order |

**Scoring**

- Report each window as checks run, checks failed, and failures by severity.
- Don't average across windows or turn results into a percentage. One critical finding fails the window, whatever else passes.
- A fix closes a finding only after a new capture passes the same check.

**Findings log columns**

| Column | Holds |
| --- | --- |
| ID | B-nn for baseline findings, F-nn for later ones |
| Window | Step number and kind, mode, theme, viewport, state |
| Finding | What was measured, with the number |
| Expected | The value or behaviour the rule requires |
| Check | Checklist ID (A-nn) or kind row (B: Dataset) |
| Severity | Critical, Major, Minor or Note |
| Status | Open, In progress, Fixed or Won't fix |

Attach the capture's screenshot and script output to each finding as a comment.

## Baseline findings

The two prompt windows (steps 2 and 6) and the dataset window (step 4) have 28 findings: 4 critical, 13 major, 10 minor and 1 note. None of the three windows passes.

These were measured on 11 Dec 2026 from four screenshots of the 24 Nov build. Sizes are in screenshot pixels at an unknown scale, about 0.9 of CSS pixels if the window is 448 wide. Re-measure with the scripts before fixing.

| ID | Window | Finding | Expected | Check | Severity | Status |
| --- | --- | --- | --- | --- | --- | --- |
| B-01 | Dataset 4 | Sample rows wrap mid-value: 1650000 shows as "16" over "50000", and "C-0147" splits after "C-" | A table with headers and no wrapping in cells | A-24 | Critical | Open |
| B-02 | Prompt 6 | Inputs labelled "Output of 4" (a dataset) and "Output of 3" (a file) | "4 · Dataset · Client estates (hypothetical)" | A-13 | Critical | Open |
| B-03 | Prompt 2 | "Response" holds a 158-character summary of a 14-rule table | "Response summary", with a link to step 3 | A-32 | Critical | Open |
| B-04 | Prompts 2, 6; dataset 4 | The prompt window has no Save and a filled Close; the dataset window has Cancel and Save | One save model with visible status | A-27, A-28 | Critical | Open |
| B-05 | All three | Title, section heading and body within 1 px: dataset title 13, Uses row 13, "Used by" heading 12 (capital to descender, screenshot px) | Title 20, section 16, body 14 | A-02, A-17 | Major | Open |
| B-06 | Prompt 2 | The Attached switch is 45 below its heading and 46 above Prompt; the gap inside Attached (45) beats the gap between Prompt and Response (37) | Inside gap at most half the gap around it | A-10 | Major | Open |
| B-07 | Prompt 6 | "3 optional details" sits 30 below Used by while sections are 38–41 apart, so it reads as part of Used by | At least 32, in its own group | A-10 | Major | Open |
| B-08 | Prompts 2, 6; dataset 4 | Headers differ: "Step 6", a title field and arrows, against "Edit · Dataset 4", a kind description and no arrows | One header for every kind | A-01, A-04 | Major | Open |
| B-09 | All three | Three control heights: text fields 35, selects and title fields 28, footer buttons 30 (screenshot px) | 32 for all | A-21 | Major | Open |
| B-10 | Prompt 6 | Title cut to "Check both datasets agains"; input rows cut at "· Ses…"; "2026" alone on the meta line's second line | Title and meta wrap at full width | A-02, A-03 | Major | Open |
| B-11 | Prompt 2; dataset 4 | Text boxes fixed at 106–111 high inside the scrolling body: half the prompt and 4 of 12 columns visible | Boxes grow; only the body scrolls | A-08 | Major | Open |
| B-12 | Dataset 4 | All eight fields open, with no main input and no disclosure | Main input open; the rest behind More details | A-07 | Major | Open |
| B-13 | Dataset 4 | Record count blank while the description says 240 and the file is attached | Count read from the file | A-33 | Major | Open |
| B-14 | Prompt 6 | "1 of 1 in Session 2" counts prompts, the arrows move by prompt, and next stays active on the last prompt | List order, "Step 6 of 7", dimmed at the ends | A-05 | Major | Open |
| B-15 | Prompts 2, 6 | Four headings for two ideas: Attached, Uses, Makes, Used by | Inputs and Outputs | A-13, A-16 | Major | Open |
| B-16 | Prompt 6; dataset 4 | Heading rows put counts, buttons or both on the right; Remove is at the row end in Uses but under the field in Makes; Add is a dropdown in one and a link in the other | One heading grammar and one item-action column | A-11, A-12 | Major | Open |
| B-17 | All three | 12 px grey text does six jobs: eyebrow, kind description, help, inline label, limit note, footer status | Each role separated by position | A-18 | Major | Open |
| B-18 | Dataset 4 | Sample records stacks five items with gaps of 6, 14, 9 and 15; headings sit 18–23 above their content across windows | Gaps from the scale: 8, 4, 12, 16 | A-09 | Minor | Open |
| B-19 | Prompt 2; dataset 4 | Labels in three positions: above, inline left ("Title · optional") and trailing ("records") | Above, or key–value rows | A-14 | Minor | Open |
| B-20 | Prompt 6 | Remove links don't align; links under Makes start 3–4 px right of the headings | One left edge and one action column | A-11 | Minor | Open |
| B-21 | Prompt 2 | Prompt counted in words, response in characters | One unit | A-15 | Minor | Open |
| B-22 | All three | "Title · optional" appears three times with no stated use; "3 optional details" doesn't name them; generic kind description | Every label has a job | A-15 | Minor | Open |
| B-23 | All three | Inputs, selects, the title field and buttons are pill-shaped | Radius from radius.ts | A-25 | Minor | Open |
| B-24 | Prompt 2 | The disabled previous arrow gets a darker fill instead of a dimmed icon | Dim the icon only | A-05 | Minor | Open |
| B-25 | Prompt 6 | Icon buttons about 26 screenshot px; small text-link targets; keyboard hints in the footer | 44 × 44 hit areas; hints only with a keyboard | A-22, A-15 | Minor | Open |
| B-26 | Prompt 6; dataset 4 | File names set in sans; a step title in the Used by chip set in monospace | Monospace for file names only | A-20 | Minor | Open |
| B-27 | Prompt 6 | Makes is a typed file name, not a link to step 7, and "240 in, 238 out" isn't shown | A link to step 7 with both counts | A-13 | Minor | Open |
| B-28 | Dataset 4 | The side panel repeats Name, Use and Format with doubled labels, and offers both Add details and Edit | One editing surface per field | A-34 | Note | Open |

## Evidence base and its limits

Most thresholds here are house conventions grounded in design-system practice. Research supports the order of gaps and placing labels above fields; it doesn't support the exact numbers. The links come from the research report (step-detail-window-research.md, 11 Dec 2026) and weren't re-checked for this audit.

| Rules | What the evidence supports | Strength | Sources |
| --- | --- | --- | --- |
| S1–S11 spacing | A label sits nearer its field than fields sit to each other, and groups sit further apart again. No validated universal ratio. | Design-system convention and usability guidance | [Scottish Government form spacing](https://designsystem.gov.scot/guidance/forms/form-spacing); [NN/g on whitespace](https://www.nngroup.com/articles/form-design-white-space/) |
| T1–T5 type | Headings may differ from body by weight alone (Carbon, Material, Apple). There is no universal minimum gap. 16/500 over 14/400 is a safer start when only weights 400 and 500 exist. | Design-system convention | [Primer](https://primer.style/product/primitives/typography/); [Atlassian](https://atlassian.design/foundations/typography); [Carbon v10](https://v10.carbondesignsystem.com/guidelines/typography/expressive/); [Material 3](https://m3.material.io/styles/typography/type-scale-tokens); [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/typography) |
| P5 labels | Labels above fields are the default for narrow panes and touch screens. Side labels remain defensible for compact metadata. Small eye-tracking studies conflict. | Small studies and observational research | [Penzo 2006](https://www.uxmatters.com/mt/archives/2006/07/label-placement-in-forms.php); [Wroblewski](https://www.lukew.com/ff/504/top-right-or-left-aligned-form-labels); [Napier study](https://napier-repository.worktribe.com/OutputFile/232504); [Baymard](https://baymard.com/research-articles/mobile-form-usability-label-position); [NN/g](https://www.nngroup.com/articles/web-form-design/) |
| Z4 field width | A field's width cues the expected length of its value. | Observational research and convention | [Baymard](https://baymard.com/research-articles/form-field-usability-matching-user-expectations); [GOV.UK text input](https://design-system.service.gov.uk/components/text-input/) |
| Z1, Z5 long content | Avoid scrolling inside text fields on touch screens. Modals suit short tasks; move to a full page when a large modal can't hold the work. | Observational guidance and convention | [NN/g tablet report](https://media.nngroup.com/media/reports/free/Tablet_Website_and_Application_UX.pdf); [Carbon modal](https://www.carbondesignsystem.com/building-blocks/core/components/modal); [GOV.UK textarea](https://design-system.service.gov.uk/components/textarea/) |
| W3 relations | Inputs and outputs are common terms (n8n, LangSmith). Upstream and downstream belong to lineage tools. No term has been shown to read fastest. | Product terminology | [n8n](https://docs.n8n.io/build/work-with-data); [LangSmith](https://docs.langchain.com/langsmith/view-traces); [Airflow](https://airflow.apache.org/docs/apache-airflow/stable/core-concepts/tasks.html) |
| V1–V2 completeness | Not applicable, unknown and none are different states. Missing information stays visible where someone must act on it. | Documentation frameworks and convention | [Datasheets for Datasets](https://arxiv.org/html/1803.09010v8); [Model Cards](https://arxiv.org/abs/1810.03993); [GOV.UK summary list](https://design-system.service.gov.uk/components/summary-list/) |
| H5 load | Working memory holds about 3–5 chunks in the lab. A chunk isn't a section, and Hick–Hyman concerns choices, not visible content. | Controlled research, applied here as a target | [Cowan](https://pmc.ncbi.nlm.nih.gov/articles/PMC2864034/); [NN/g on Hick's law](https://www.nngroup.com/videos/hicks-law-long-menus/) |
| A1 saving | Autosaving drafts plus explicit publishing has a documented precedent. | Single product | [n8n save and publish](https://docs.n8n.io/build/understand-workflows/save-and-publish-workflows) |

**Internal sources:** the rationale "Why each step has a window", the openbuilds-ui-uniform skill (spacing scale, control heights, dialog widths, tone ladder), the buildgallery-theme skill (no pill shapes, contrast floors) and the hicks-law skill (choice budgets).

**Limits of this audit**

- The baseline comes from four screenshots at an unknown scale. Every number should be re-measured with the scripts.
- Only the prompt and dataset windows were seen. Checklist B rows for the other kinds come from the rationale.
- The build editor's own layout rules weren't reviewed (D9).
- The uniform and theme skills disagree on radius values (D2).
- The research report found no primary source for claims such as "Gestalt requires 3:1", so none is adopted here.

## Open decisions for the owner

Nine decisions need settling. D1, D2 and D5 come first, because they change pass thresholds across Checklist A.

| ID | Decision | Options | Recommendation | Affects |
| --- | --- | --- | --- | --- |
| D1 | Type sizes inside windows | Keep the uniform skill's section 14/500 over body 13, or use section 16/500 over body 14 | 16 over 14: a 1 px step plus weight is what failed at baseline, and only weights 400 and 500 exist | T roles, A-02, A-17 |
| D2 | Radius values | Uniform skill: control 6, window 12. Theme skill: control 12, panel 16. Both rule out pills | Settle one table in radius.ts and update the other skill | Z7, A-25 |
| D3 | Container and side panel | A modal only; a modal plus the side panel (today); a non-modal side sheet in place of both | One editing surface per field. Use a side sheet if builders need adjacent steps in view; add "Open full page" for long work | Z1, A5, A-34 |
| D4 | Navigation order | List order, or the same kind only | List order with "Step n of N" | A3, A-05 |
| D5 | Save model | Autosave plus explicit publish; or Save and Cancel everywhere | Autosave plus publish, with status in the footer | A1, A-27, A-28 |
| D6 | Vocabulary | "System prompt" (tile) or "Shared instructions" (rationale); add "File" to the rationale's kinds; adopt Inputs and Outputs | One word list shared by tile, window and rationale | W2, W3, Checklist B |
| D7 | Rebuild-critical fields | Confirm the Checklist B column for each kind | Confirm with one builder and one reader per kind | V2, A-31 |
| D8 | Rationale wording | Rewrite C4 as proposed. For C3, keep the form and drop "one question at a time", or build a one-question flow | Rewrite C4 now; decide C3 with D3 | C3, C4 |
| D9 | Build editor rules | Reconcile the editor's own layout rules with this report | Review them before the first full audit | All checks |
