# WD-15 before

Branch `wd-15-sweep-and-cleanup`, on `main` after WD-14 (`436f1c4`). Re-run of the audit's measured checks on every window the WD fixture opens, at 1440 and 1180 in Dusk, with `e2e/wd/audit-sweep.spec.ts` (raw rows: `design/audits/wd/wd-15/checks-before.jsonl`).

The windows: the 40 of `today/` (`builder-edit-*`, `builder-new-*`, `reader-*`), `part-agent`, `part-result`, `connected-wd-agent`, `connected-wd-file`, and the WD fixture's states (`wd-*`). 72 in all; 144 rows with both widths.

## What the script measures, and what it does not

The script (`e2e/wd/measure.ts`) measures A-11, A-14 to A-21, A-23 and A-25 in the page. The other checks (A-01 to A-10, A-12, A-13, A-22 at 390, A-24, A-26 to A-34) are not measurable in one pass over the DOM; WD-01 to WD-14 each ran the ones they changed and wrote them in their `wd-nn-after.md`. This sweep lists them as carried from there, and lists the open ones from the 11 December findings (`findings.json`) that no WD prompt named.

## Totals before WD-15 (1440 Dusk, 72 windows)

| Check | Holds | Partly | Open | Baseline ids |
| --- | --- | --- | --- | --- |
| A-11 | 48 | 13 | 11 | B-16, B-20 |
| A-14 | 44 | 15 | 13 | B-19 |
| A-15 | 72 | 0 | 0 | B-21, B-22, B-25 |
| A-16 | 72 | 0 | 0 | B-15 |
| A-17 | 60 | 6 | 6 | B-05 |
| A-18 | 72 | 0 | 0 | B-17 |
| A-19 | 72 | 0 | 0 | - |
| A-20 | 67 | 4 | 1 | B-26 |
| A-21 | 62 | 7 | 3 | B-09 |
| A-23 | 70 | 0 | 2 | - |
| A-25 | 37 | 14 | 21 | B-23 |

## Per window: what is not `holds`, at 1440 Dusk

| Window | Check: status (detail) |
| --- | --- |
| `builder-edit-agent` | A-17 open (10 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/50); A-21 open (3 controls off 32 (Add compatible models 20; Permission for Gmail 28; ); A-25 partly (1 off 6px (Hide What could it do withou 0), 0 pills ()) |
| `builder-edit-check` | A-11 open (left edges at 24, 48, 212); A-14 partly (1 label not above (k1-title), 0 without a visible label (), fact key w); A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/500); A-25 open (6 off 6px (Hide Test set 0; Hide Metric 0; Hide Failure types 0; Hide ) |
| `builder-edit-code` | A-11 open (left edges at 24, 62, 188); A-14 open (2 label not above (c1-title; _r_3_-code), 0 without a visible label ()); A-20 partly (export const menu = []; export) |
| `builder-edit-dataset` | A-17 open (10 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/50); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-23 open (number fields 160; name fields 392, 392, 200, 160); A-25 open (4 off 6px (Hide Version 0; Hide Preparation 0; Hide Access 0; Hide Kno) |
| `builder-edit-decision` | A-11 open (left edges at 24, 39, 63, 147, 255); A-14 open (3 label not above (_r_4_-key; _r_5_; _r_4_-ins), 3 without a visible l); A-25 open (13 off 6px (Hide Version 0; Hide Option descriptions 0; Hide Import re) |
| `builder-edit-manual` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (m1-title), 0 without a visible label (), fact key w); A-25 partly (1 off 6px (Hide Who did it? 0), 0 pills ()) |
| `builder-edit-prompt` | A-14 partly (0 label not above (), 1 without a visible label (Title), fact key widt); A-25 partly (1 off 6px (Hide More details 0), 0 pills ()) |
| `builder-edit-repo` | A-11 partly (left edges at 24, 188); A-14 open (1 label not above (_r_3_-url), 1 without a visible label (Add a detail) |
| `builder-edit-result` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (r1-summary), 0 without a visible label (), fact key) |
| `builder-edit-retrieval` | A-11 partly (left edges at 24, 188); A-14 open (1 label not above (_r_3_-corpus), 1 without a visible label (Add a det) |
| `builder-edit-session` | A-25 open (6 off 6px (Hide Where did it work? 0; Hide Trace link 0; Hide Messages) |
| `builder-edit-system_prompt` | A-11 open (left edges at 24, 132, 188); A-14 open (2 label not above (_r_4_; _r_3_-name), 0 without a visible label (), f); A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/500) |
| `builder-edit-team` | A-11 open (left edges at 24, 48, 188); A-14 partly (1 label not above (_r_0_-purpose), 0 without a visible label (), fact ); A-17 open (9 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/500); A-21 open (3 controls off 32 (Add compatible models 20; Model routing 28; Sandbox); A-25 open (3 off 6px (Hide Where do they work? 0; Hide When does it start, and 0;) |
| `builder-edit-tool` | A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/500); A-25 partly (1 off 6px (Hide Whose account did it us 0), 0 pills ()) |
| `builder-new-agent-first` | A-11 open (left edges at 24, 132, 188); A-14 open (3 label not above (_r_4_-name; _r_4_-purpose; _r_9_), 0 without a visi) |
| `builder-new-agent-review` | A-25 open (4 off 6px (Hide When does it start? 0; Hide When does it finish? 0; Hi) |
| `builder-new-check-first` | A-11 partly (left edges at 24, 132); A-14 open (2 label not above (_r_a_; _r_e_), 0 without a visible label (), fact k) |
| `builder-new-check-review` | A-25 open (9 off 6px (Hide How was it tested? 0; Hide Where can it be seen? 0; Hi) |
| `builder-new-code` | A-11 partly (left edges at 24, 62); A-14 partly (1 label not above (_r_7_-code), 0 without a visible label (), fact key); A-25 open (3 off 6px (Hide Language 0; Hide File path 0; Hide Generated with 0), ) |
| `builder-new-dataset` | A-25 open (5 off 6px (Hide Version 0; Hide Preparation 0; Hide Access 0; Hide Ter) |
| `builder-new-decision` | A-11 open (left edges at 24, 39, 63, 147, 255); A-14 open (3 label not above (_r_8_-key; _r_9_; _r_8_-ins), 3 without a visible l); A-25 open (14 off 6px (Hide Version 0; Hide Option descriptions 0; Hide Import re) |
| `builder-new-manual-first` | all measured checks hold |
| `builder-new-manual-review` | A-25 partly (2 off 6px (Hide Who did it? 0; Hide What came of it? 0), 0 pills ()) |
| `builder-new-prompt` | A-14 partly (0 label not above (), 1 without a visible label (Title), fact key widt) |
| `builder-new-repo` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (_r_6_-url), 0 without a visible label (), fact key ); A-25 open (5 off 6px (Hide Description 0; Hide Pinned version 0; Hide Path 0; Hid) |
| `builder-new-result` | A-25 partly (1 off 6px (Hide Caption 0), 0 pills ()) |
| `builder-new-retrieval` | A-11 partly (left edges at 24, 188); A-14 open (1 label not above (_r_7_-corpus), 1 without a visible label (Add a det); A-25 open (8 off 6px (Hide Embedding model 0; Hide Vector index 0; Hide Name 0; H) |
| `builder-new-session-first` | all measured checks hold |
| `builder-new-session-review` | A-25 open (7 off 6px (Hide Where did it work? 0; Hide What could it do withou 0; ) |
| `builder-new-system-prompt` | A-11 open (left edges at 24, 132, 188); A-14 open (2 label not above (_r_9_; _r_8_-name), 0 without a visible label (), f); A-25 open (3 off 6px (Hide Model 0; Hide Version 0; Hide Variables 0), 0 pills ()) |
| `builder-new-team-first` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (_r_5_-name), 0 without a visible label (), fact key) |
| `builder-new-team-review` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (_r_4_-purpose), 0 without a visible label (), fact ); A-25 open (4 off 6px (Hide How do they work togeth 0; Hide Where do they work? 0;) |
| `builder-new-tool-first` | all measured checks hold |
| `builder-new-tool-review` | A-25 open (4 off 6px (Hide How was it connected? 0; Hide What did it do? 0; Hide ) |
| `connected-wd-agent` | all measured checks hold |
| `connected-wd-file` | all measured checks hold |
| `part-agent` | all measured checks hold |
| `part-result` | all measured checks hold |
| `reader-check` | all measured checks hold |
| `reader-code` | A-20 partly (Traceback (most recent call la) |
| `reader-dataset` | all measured checks hold |
| `reader-prompt` | all measured checks hold |
| `reader-repo` | all measured checks hold |
| `reader-session` | all measured checks hold |
| `wd-agent-builder` | A-17 open (8 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/500); A-21 open (4 controls off 32 (Add compatible models 20; Add guidance 20; Add an i); A-25 partly (2 off 6px (Hide What could it do withou 0; Hide What did it produce? 0) |
| `wd-agent-reader` | all measured checks hold |
| `wd-check-builder` | A-11 open (left edges at 24, 48, 212); A-14 partly (1 label not above (w8-title), 0 without a visible label (), fact key w); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-25 open (9 off 6px (Hide How was it tested? 0; Hide Where can it be seen? 0; Hi) |
| `wd-check-reader` | all measured checks hold |
| `wd-code-builder` | A-11 open (left edges at 24, 62, 188); A-14 open (2 label not above (w12-title; _r_6_-code), 0 without a visible label (); A-20 partly (export function route(subject:); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48) |
| `wd-code-reader` | A-20 partly (export function route(subject:) |
| `wd-dataset-builder` | A-17 open (9 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500); A-20 open (Read from the file / Refund not received / Parcel left outside / App l); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-25 partly (1 off 6px (Hide Known gaps 0), 0 pills ()) |
| `wd-dataset-new` | A-25 open (5 off 6px (Hide Version 0; Hide Preparation 0; Hide Access 0; Hide Ter) |
| `wd-dataset-reader` | A-17 open (8 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 15/400) |
| `wd-dataset2-builder` | A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-23 open (number fields 160; name fields 392, 392, 200, 160); A-25 partly (2 off 6px (Hide Preparation 0; Hide Known gaps 0), 0 pills ()) |
| `wd-dataset2-reader` | A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 15/400) |
| `wd-decision-builder` | A-11 open (left edges at 24, 39, 63, 147, 255); A-14 open (3 label not above (_r_8_-key; _r_9_; _r_8_-ins), 4 without a visible l); A-25 open (16 off 6px (Hide Model or service 0; Hide Version 0; Hide Invocation 0) |
| `wd-decision-reader` | all measured checks hold |
| `wd-file-reader` | all measured checks hold |
| `wd-manual-builder` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (w11-title), 0 without a visible label (), fact key ); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-25 partly (2 off 6px (Hide Who did it? 0; Hide What came of it? 0), 0 pills ()) |
| `wd-manual-reader` | all measured checks hold |
| `wd-prompt-builder` | A-14 partly (0 label not above (), 1 without a visible label (Title), fact key widt); A-25 partly (1 off 6px (Hide More details 0), 0 pills ()) |
| `wd-prompt-builder-long` | A-14 partly (0 label not above (), 1 without a visible label (Title), fact key widt); A-25 partly (1 off 6px (Hide More details 0), 0 pills ()) |
| `wd-prompt-reader` | A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/400) |
| `wd-prompt-reader-long` | A-17 partly (7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 13/400) |
| `wd-repo-builder` | A-11 partly (left edges at 24, 188); A-14 open (1 label not above (_r_8_-url), 1 without a visible label (Add a detail); A-21 partly (1 controls off 32 (Add an input 28), 0 rows under 48); A-25 open (7 off 6px (Hide Visibility 0; Hide Generated with 0; Hide Deployed URL) |
| `wd-repo-reader` | all measured checks hold |
| `wd-result-builder` | A-11 partly (left edges at 24, 188); A-14 partly (1 label not above (r1-summary), 0 without a visible label (), fact key); A-25 partly (1 off 6px (Hide Caption 0), 0 pills ()) |
| `wd-result-reader` | all measured checks hold |
| `wd-session-builder` | A-25 open (13 off 6px (Hide Where did it work? 0; Hide What could it do withou 0;) |
| `wd-session-reader` | all measured checks hold |
| `wd-tool-builder` | A-25 partly (2 off 6px (Hide Whose account did it us 0; Hide What does it need? 0),) |
| `wd-tool-reader` | all measured checks hold |
