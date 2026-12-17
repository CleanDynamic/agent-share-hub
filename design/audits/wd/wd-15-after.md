# WD-15 after

Branch `wd-15-sweep-and-cleanup`. The same sweep after Part 1 (raw rows: `design/audits/wd/wd-15/checks.jsonl`), at 1440 and 1180 in Dusk. Pictures: `design/audits/wd/wd-15/` (every window, 1440 and 390, Dusk and Exhibition), to be read beside `design/reference/step-windows/today/`.

11 December 2026 state (`canvas/Main.dc.html`): 10 critical, 150 major, 164 minor.


## The audit's checklist, A-01 to A-34, over every window

Holds, partly or open on the 72 windows, and where each was last checked. "Script" means this sweep measured it; "WD-nn" means that prompt's after file did, and nothing since has touched it (WD-15 changed no header, footer, body order or Inputs and Outputs).

| Check | State | Where |
| --- | --- | --- |
| A-01 to A-05 header | Holds | WD-01; end-to-end spec: an eyebrow and a title in every window at 1440 and 390 |
| A-06 body order | Holds | WD-04 (Inputs, content, Outputs, Facts, More details) |
| A-07 groups and More details | Holds | WD-10 |
| A-08 only the body scrolls | Holds | WD-03; end-to-end spec: no text box scrolls in any window, and with the long prompt only the body does |
| A-09, A-10 gaps | Holds | WD-02, WD-03 |
| A-11 edges | Partly: 24 windows (11 open) | Script: the check reads inputs and labels inside a nested group (a Decision's options, a Check's graders) as extra edges. Not changed here, listed under Questions |
| A-12, A-13 headings and relation rows | Holds | WD-04 |
| A-14 labels above | Partly: 28 windows | Script: the title field in the header and a code well have no label above; "Add a detail" is a menu with no label. Listed under Questions |
| A-15, A-16, A-18, A-19 | Holds on all 72 | Script |
| A-17 text styles | Partly: 12 windows over six | Script: Agent, Team, Dataset and Tool carry seven to ten styles |
| A-20 mono | Holds, or partly where a code window shows code | Script; the dataset's "Read from the file" tag and its sample values moved from mono to sans; column names stay mono |
| A-21 control heights | Holds on all 72 (3 open, 7 partly before) | Script; fixed here |
| A-22 touch targets | Holds | WD-02 at 390 |
| A-23 field widths | Open: 2 windows | Script: the dataset's Version field (160) is the same width as its number fields; it is a short identifier, so the check is the one that is wrong |
| A-24 structured content | Holds | WD-07, WD-08 (sample table, no wrapping) |
| A-25 shapes | Holds on all 72 (21 open, 14 partly before) | Script; a text button draws no box, so it is no longer read as a control with a wrong radius |
| A-26, A-27, A-28 footer | Holds | WD-01; end-to-end spec: no Cancel and at most one footer action in any window at 1440 and 390 |
| A-29 states | Holds | WD-00 dev kit states |
| A-30 themes | Holds | pictures in both themes |
| A-31, A-32 reader | Holds | WD-05, WD-08 |
| A-33 derived values | Holds | WD-07 |
| A-34 one editing surface | Holds | WD-07 |

The 11 December count of 10 critical, 150 major and 164 minor is the audit's own tally over `findings.json`. This sweep measures 11 of the 34 checks by script, so the table above is its own count; it does not sum to a new "critical, major, minor" figure.

## Totals after (1440 Dusk, 72 windows)

| Check | Before: holds, partly, open | After: holds, partly, open | Baseline ids |
| --- | --- | --- | --- |
| A-11 | 48, 13, 11 | 48, 13, 11 | B-16, B-20 |
| A-14 | 44, 15, 13 | 44, 15, 13 | B-19 |
| A-15 | 72, 0, 0 | 72, 0, 0 | B-21, B-22, B-25 |
| A-16 | 72, 0, 0 | 72, 0, 0 | B-15 |
| A-17 | 60, 6, 6 | 60, 6, 6 | B-05 |
| A-18 | 72, 0, 0 | 72, 0, 0 | B-17 |
| A-19 | 72, 0, 0 | 72, 0, 0 | - |
| A-20 | 67, 4, 1 | 68, 4, 0 | B-26 |
| A-21 | 62, 7, 3 | 72, 0, 0 | B-09 |
| A-23 | 70, 0, 2 | 70, 0, 2 | - |
| A-25 | 37, 14, 21 | 72, 0, 0 | B-23 |

## Per window: what is not `holds`, at 1440 Dusk

| Window | Check: before → after (detail after) |
| --- | --- |
| `builder-edit-agent` | A-17 open → open (10 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 2); A-21 open → holds; A-25 partly → holds |
| `builder-edit-check` | A-11 open → open (left edges at 24, 48, 212); A-14 partly → partly (1 label not above (k1-title), 0 without a visible label (), ); A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23); A-25 open → holds |
| `builder-edit-code` | A-11 open → open (left edges at 24, 62, 188); A-14 open → open (2 label not above (c1-title; _r_3_-code), 0 without a visibl); A-20 partly → partly (export const menu = []; export) |
| `builder-edit-dataset` | A-17 open → open (11 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 2); A-21 partly → holds; A-23 open → open (number fields 160; name fields 392, 392, 200, 160); A-25 open → holds |
| `builder-edit-decision` | A-11 open → open (left edges at 24, 39, 63, 147, 255); A-14 open → open (3 label not above (_r_4_-key; _r_5_; _r_4_-ins), 3 without a); A-25 open → holds |
| `builder-edit-manual` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (m1-title), 0 without a visible label (), ); A-25 partly → holds |
| `builder-edit-prompt` | A-14 partly → partly (0 label not above (), 1 without a visible label (Title), fac); A-25 partly → holds |
| `builder-edit-repo` | A-11 partly → partly (left edges at 24, 188); A-14 open → open (1 label not above (_r_3_-url), 1 without a visible label (Ad) |
| `builder-edit-result` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (r1-summary), 0 without a visible label ()) |
| `builder-edit-retrieval` | A-11 partly → partly (left edges at 24, 188); A-14 open → open (1 label not above (_r_3_-corpus), 1 without a visible label ) |
| `builder-edit-session` | A-25 open → holds |
| `builder-edit-system_prompt` | A-11 open → open (left edges at 24, 132, 188); A-14 open → open (2 label not above (_r_4_; _r_3_-name), 0 without a visible l); A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23) |
| `builder-edit-team` | A-11 open → open (left edges at 24, 48, 188); A-14 partly → partly (1 label not above (_r_0_-purpose), 0 without a visible label); A-17 open → open (9 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23); A-21 open → holds; A-25 open → holds |
| `builder-edit-tool` | A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23); A-25 partly → holds |
| `builder-new-agent-first` | A-11 open → open (left edges at 24, 132, 188); A-14 open → open (3 label not above (_r_3_-name; _r_3_-purpose; _r_8_), 0 with) |
| `builder-new-agent-review` | A-25 open → holds |
| `builder-new-check-first` | A-11 partly → partly (left edges at 24, 132); A-14 open → open (2 label not above (_r_9_; _r_d_), 0 without a visible label ) |
| `builder-new-check-review` | A-25 open → holds |
| `builder-new-code` | A-11 partly → partly (left edges at 24, 62); A-14 partly → partly (1 label not above (_r_8_-code), 0 without a visible label ()); A-25 open → holds |
| `builder-new-dataset` | A-25 open → holds |
| `builder-new-decision` | A-11 open → open (left edges at 24, 39, 63, 147, 255); A-14 open → open (3 label not above (_r_7_-key; _r_8_; _r_7_-ins), 3 without a); A-25 open → holds |
| `builder-new-manual-first` | all measured checks hold |
| `builder-new-manual-review` | A-25 partly → holds |
| `builder-new-prompt` | A-14 partly → partly (0 label not above (), 1 without a visible label (Title), fac) |
| `builder-new-repo` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (_r_7_-url), 0 without a visible label (),); A-25 open → holds |
| `builder-new-result` | A-25 partly → holds |
| `builder-new-retrieval` | A-11 partly → partly (left edges at 24, 188); A-14 open → open (1 label not above (_r_9_-corpus), 1 without a visible label ); A-25 open → holds |
| `builder-new-session-first` | all measured checks hold |
| `builder-new-session-review` | A-25 open → holds |
| `builder-new-system-prompt` | A-11 open → open (left edges at 24, 132, 188); A-14 open → open (2 label not above (_r_7_; _r_6_-name), 0 without a visible l); A-25 open → holds |
| `builder-new-team-first` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (_r_6_-name), 0 without a visible label ()) |
| `builder-new-team-review` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (_r_5_-purpose), 0 without a visible label); A-25 open → holds |
| `builder-new-tool-first` | all measured checks hold |
| `builder-new-tool-review` | A-25 open → holds |
| `connected-wd-agent` | all measured checks hold |
| `connected-wd-file` | all measured checks hold |
| `part-agent` | all measured checks hold |
| `part-result` | all measured checks hold |
| `reader-check` | all measured checks hold |
| `reader-code` | A-20 partly → partly (Traceback (most recent call la) |
| `reader-dataset` | all measured checks hold |
| `reader-prompt` | all measured checks hold |
| `reader-repo` | all measured checks hold |
| `reader-session` | all measured checks hold |
| `wd-agent-builder` | A-17 open → open (8 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23); A-21 open → holds; A-25 partly → holds |
| `wd-agent-reader` | all measured checks hold |
| `wd-check-builder` | A-11 open → open (left edges at 24, 48, 212); A-14 partly → partly (1 label not above (w8-title), 0 without a visible label (), ); A-21 partly → holds; A-25 open → holds |
| `wd-check-reader` | all measured checks hold |
| `wd-code-builder` | A-11 open → open (left edges at 24, 62, 188); A-14 open → open (2 label not above (w12-title; _r_6_-code), 0 without a visib); A-20 partly → partly (export function route(subject:); A-21 partly → holds |
| `wd-code-reader` | A-20 partly → partly (export function route(subject:) |
| `wd-dataset-builder` | A-17 open → open (9 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23); A-20 open → holds; A-21 partly → holds; A-25 partly → holds |
| `wd-dataset-new` | A-25 open → holds |
| `wd-dataset-reader` | A-17 open → open (8 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23) |
| `wd-dataset2-builder` | A-21 partly → holds; A-23 open → open (number fields 160; name fields 392, 392, 200, 160); A-25 partly → holds |
| `wd-dataset2-reader` | A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23) |
| `wd-decision-builder` | A-11 open → open (left edges at 24, 39, 63, 147, 255); A-14 open → open (3 label not above (_r_7_-key; _r_8_; _r_7_-ins), 4 without a); A-25 open → holds |
| `wd-decision-reader` | all measured checks hold |
| `wd-file-reader` | all measured checks hold |
| `wd-manual-builder` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (w11-title), 0 without a visible label (),); A-21 partly → holds; A-25 partly → holds |
| `wd-manual-reader` | all measured checks hold |
| `wd-prompt-builder` | A-14 partly → partly (0 label not above (), 1 without a visible label (Title), fac); A-25 partly → holds |
| `wd-prompt-builder-long` | A-14 partly → partly (0 label not above (), 1 without a visible label (Title), fac); A-25 partly → holds |
| `wd-prompt-reader` | A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23) |
| `wd-prompt-reader-long` | A-17 partly → partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 23) |
| `wd-repo-builder` | A-11 partly → partly (left edges at 24, 188); A-14 open → open (1 label not above (_r_6_-url), 1 without a visible label (Ad); A-21 partly → holds; A-25 open → holds |
| `wd-repo-reader` | all measured checks hold |
| `wd-result-builder` | A-11 partly → partly (left edges at 24, 188); A-14 partly → partly (1 label not above (r1-summary), 0 without a visible label ()); A-25 partly → holds |
| `wd-result-reader` | all measured checks hold |
| `wd-session-builder` | A-25 open → holds |
| `wd-session-reader` | all measured checks hold |
| `wd-tool-builder` | A-25 partly → holds |
| `wd-tool-reader` | all measured checks hold |
