# CLAUDE.md

## UI overhaul

The source of truth is `design/`. Read `design/RULES.md` before any UI change. Prompts live in `design/prompts/` and run in order. Names of modules, functions and columns come from the `buildgallery-repo-map` skill and from the files themselves, never from a prompt alone.

## SV series (current)

The current prompt series is **SV-01 to SV-26**, in `design/prompts/sv-series/`: `README.md` holds the order and the rules every prompt follows, and each prompt is `SV-nn-<name>.md`. When asked to run "SV-01", "sv 1" or similar, open `design/prompts/sv-series/SV-01-security.md` (and so on by number) and follow it. The vision boards these prompts compare against are written by `python3 design/vision-kit.py`. The UI-Pnn prompts in `design/prompts/` are the earlier series; CA-06 to CA-28 are earlier work already in the code.

## BF series (Builds filters)

The prompts **BF-00 to BF-15** are in `design/prompts/bf-series/`: `README.md` holds the order, the rules, the design spec and the table of every fix, and each prompt is `BF-nn-<name>.md`. When asked to run "BF-01", "bf 1" or similar, open the file with that number and follow it. For the Builds pages the BF README's design spec replaces the three Builds vision boards, which BF-00 retired.

## MS series (Map sandbox)

The prompts **MS-00 to MS-15**, plus **MS-07b** and **MS-08b** (each runs straight after the prompt it follows), are in `design/prompts/ms-series/`: `README.md` holds the order, the rules, the stored shape and the decisions, `MODEL.md` holds the full model, and each prompt is `MS-nn-<name>.md`. When asked to run "MS-01", "ms 1", "MS-07b", "MS-08b" or similar, open the file with that number and follow it. The boards it compares against are the pictures in `design/reference/sandbox/`, with example map files in `design/reference/sandbox/examples/`.

## CS series (Connected site)

The prompts **CS-00 to CS-16** are in `design/prompts/cs-series/`: `README.md` holds the order, the rules, the decisions and the vocabulary, `CONNECTIVITY.md` holds what the site is for, its terms and how pieces connect, and each prompt is `CS-nn-<name>.md`. When asked to run "CS-01", "cs 1" or similar, open the file with that number and follow it. The boards it compares against are the pictures in `design/reference/connected/`.

## SW series (Steps and step windows)

The prompts **SW-00 to SW-11** are in `design/prompts/sw-series/`: `README.md` holds the order, the rules, the decisions and the words it adds, and each prompt is `SW-nn-<name>.md`. They run only after CS-16 has merged, and take their look from the CS series. When asked to run "SW-01", "sw 1" or similar, open the file with that number and follow it.

## BP series (Build page)

The prompts **BP-00 to BP-08** are in `design/prompts/bp-series/`: `README.md` holds the order, the rules, the decisions and the words it adds, and each prompt is `BP-nn-<name>.md`. They run only after SW-11 has merged, and take their look from the CS series and their steps from the SW series. The finished build page they build towards, with its pictures, outputs, patch and fixture, is in `design/reference/build-page/`. When asked to run "BP-01", "bp 1" or similar, open the file with that number and follow it.

## MV series (Map visualiser)

The prompts **MV-00 to MV-09** are in `design/prompts/mv-series/`: `README.md` holds the order, the rules, the decisions and the vocabulary, `source/` holds the working reference version, and each prompt is `MV-nn-<name>.md`. They run only after BP-08 has merged, and take their look from the CS series. When asked to run "MV-01", "mv 1" or similar, open the file with that number and follow it. The pictures it compares against are in `design/reference/map-visualiser/`.

## WD series (Step window design)

The prompts **WD-00 to WD-15** are in `design/prompts/wd-series/`: `README.md` holds the order, the rules, the decisions and the words it adds, and each prompt is `WD-nn-<name>.md`. They run only after MV-09 has merged, and take their look from the tokens and their tabs from the MV series. The audit, today's 40 windows, the proposed dataset and prompt windows, the dataset tile and the audit canvas's boards are in `design/reference/step-windows/`. WD-10 hides optional details (the video is in `design/reference/step-windows/hide-optional/`); WD-11 to WD-14 are the code prompts, with their research and pictures in `design/reference/code/`. When asked to run "WD-01", "wd 1" or similar, open the file with that number and follow it.

## LC series (Language and continuity)

The prompts **LC-00 to LC-08** are in `design/prompts/lc-series/`: `README.md` holds the order, the rules (R1 to R6), the table of words and the decisions, and each prompt is `LC-nn-<name>.md`. They run only after WD-15 has merged. When asked to run "LC-01", "lc 1" or similar, open the file with that number and follow it. The pictures it compares against are the Today and Proposed pairs in `design/reference/language/pictures/`.

## CN series (Connected pages)

The prompts **CN-00 to CN-13** are in `design/prompts/cn-series/`: `README.md` holds the order, the fit rules (F1 to F8, run for every addition in its own page), the words and the decisions, and each prompt is `CN-nn-<name>.md`. They run only after LC-08 has merged. When asked to run "CN-01", "cn 1" or similar, open the file with that number and follow it. The pictures it compares against are the whole-page pairs in `design/reference/connectivity/page/`.

## FX series (loose ends)

The prompts **FX-01 to FX-03** are in `design/prompts/fx-series/`: `README.md` holds the rules and the decisions, and each prompt is `FX-nn-<name>.md`. They run in any order. When asked to run "FX-01", "fx 1" or similar, open the file with that number and follow it.
## PV series (picture viewer)

The prompts **PV-00 to PV-07** are in `design/prompts/pv-series/`: `README.md` holds the order, the rules and the decisions, and each prompt is `PV-nn-<name>.md`. When asked to run "PV-01", "pv 1" or similar, open the file with that number and follow it. The reference (measurements, two films and pictures) is `design/reference/picture-viewer/`.

## ST series (step viewer)

The prompts **ST-00 to ST-05** are in `design/prompts/st-series/`: `README.md` holds the order, the rules and the decisions, and each prompt is `ST-nn-<name>.md`. They run only after PV-05 has merged. When asked to run "ST-01", "st 1" or similar, open the file with that number and follow it. The reference (measurements, the expected items, two films and pictures) is `design/reference/step-viewer/`.

## VW series (viewers and their one panel)

The prompts **VW-00 to VW-08** are in `design/prompts/vw-series/`: `README.md` holds the order, the rules and the decisions, and each prompt is `VW-nn-<name>.md`. They run only after PV-05 and ST-03 have merged. VW-01 replaces the PV and ST panels with the one panel: where the PV or ST references describe a panel or phone block, `design/reference/viewers/` wins. When asked to run "VW-01", "vw 1" or similar, open the file with that number and follow it. The reference (the panel, the comment box, the six new viewers, films and pictures) is `design/reference/viewers/`.

## LG series (logos)

The prompts **LG-00 to LG-04** are in `design/prompts/lg-series/`: `README.md` holds the order and the rules, and each prompt is `LG-nn-<name>.md`. When asked to run "LG-01", "lg 1" or similar, open the file with that number and follow it. The reference (`logos.csv` with every tool, model maker and stack entry, the 83 new SVG files, pictures, licences and the rows still missing) is `design/reference/logos/`.

## RT series (routes and custom tools)

The prompts **RT-00 to RT-11** are in `design/prompts/rt-series/`: `README.md` holds the order, the rules, the decisions and the words it adds, and each prompt is `RT-nn-<name>.md`. They run only after LG-04 has merged. When asked to run "RT-01", "rt 1" or similar, open the file with that number and follow it. The reference (Today and Proposed pictures on the real composer and build page, the measures, the overlay source and the research tables) is `design/reference/routes/`.

## AG series (agents and teams)

The prompts **AG-00 to AG-09** are in `design/prompts/ag-series/`: `README.md` holds the order, the rules, the decisions and the words it changes, and each prompt is `AG-nn-<name>.md`. They run only after RT-08 has merged. When asked to run "AG-01", "ag 1" or similar, open the file with that number and follow it. The reference (Today and Proposed pictures on the real composer, the measures, the overlay source and the audit behind it) is `design/reference/agents/`.

## CL series (classification)

The prompts **CL-00 to CL-11** are in `design/prompts/cl-series/`: `README.md` holds the order, the rules, the decisions and the words it changes, and each prompt is `CL-nn-<name>.md`. CL-00 to CL-05 can run now; CL-06 onward run only after AG-09 has merged. When asked to run "CL-01", "cl 1" or similar, open the file with that number and follow it. The reference (Today and Proposed pictures on the real screens, the measures, the merged register of every value, the rule tests, the overlay source and the two audits behind it) is `design/reference/classification/`.

## CM series (community)

The prompts **CM-00 to CM-11** are in `design/prompts/cm-series/`: `README.md` holds the loop, the order, the rules, the decisions and the words it changes, and each prompt is `CM-nn-<name>.md`. They run after CS-16; the parts that read CS-07, CS-08 and CS-10's columns stay off until those migrations are applied. When asked to run "CM-01", "cm 1" or similar, open the file with that number and follow it. The reference (Today and Proposed pictures on the real community pages, the sample community, the measures, the overlay source and walk, and the report behind it) is `design/reference/community/`.

## MC series (the connector)

The prompts **MC-00 to MC-15** are in `design/prompts/mc-series/`: `README.md` holds the order, the rules and what the series changes, and each prompt is `MC-nn-<name>.md`. When asked to run "MC-01", "mc 1" or similar, open the file with that number and follow it. The pictures, decisions, build format outline and the six research reports it rests on are in `design/reference/connector/`. MC-00 rewrites the connector's contract in `.claude/skills/buildgallery-extractor/SKILL.md`; until then that file still describes the old pipe.

## TR series (the tile rule)

The prompts **TR-00 to TR-12** are in `design/prompts/tr-series/`: `README.md` holds the order, the rules and what the series changes, and each prompt is `TR-nn-<name>.md`. When asked to run "TR-01", "tr 1" or similar, open the file with that number and follow it. The rule, decisions, stored shapes, words, pictures and the four research reports are in `design/reference/tile-rule/`. It runs after the SW series; the MC series' format and readers produce the kinds it defines.

## LP series (loops, parallel sessions, planners and fan-out)

The prompts **LP-00 to LP-13** are in `design/prompts/lp-series/`: `README.md` holds the order, the rules and what the series changes, and each prompt is `LP-nn-<name>.md`. When asked to run "LP-01", "lp 1" or similar, open the file with that number and follow it. The decisions, stored shape, words, pictures and research are in `design/reference/loops/`. It runs after AG-08 and TR-10.

## RP series (reposts, threads and whole sessions)

The prompts **RP-00 to RP-10** are in `design/prompts/rp-series/`: `README.md` holds the order, the rules and what the series covers, and each prompt is `RP-nn-<name>.md`. When asked to run "RP-01", "rp 1" or similar, open the file with that number and follow it. The decisions, stored shapes, words, states, pictures, the prototype's code and the research are in `design/reference/reposts/`. It can run now; RP-02 writes every migration, for Miles to apply.

## RE series (make a build from something finished, and make someone else's)

The prompts **RE-00 to RE-18** are in `design/prompts/re-series/`: `README.md` holds the order, the rules, the breakdown and the words it adds, and each prompt is `RE-nn-<name>.md`. When asked to run "RE-01", "re 1" or similar, open the file with that number and follow it. RE-00 to RE-10 turn a finished project into a build, and are built; the plugin installs from this repository, through `.claude-plugin/marketplace.json` and `.agents/plugins/marketplace.json`. RE-11 to RE-18 help someone else make it. It can run now and builds on the MC series' connector and plugin; RE-02, RE-06, RE-09, RE-11, RE-12 and RE-16 each write a migration, for Miles to apply. The pictures and decisions are in `design/reference/your-ai/`.

## CB series (code blocks)

The prompts **CB-00 to CB-05** are in `design/prompts/cb-series/`: `README.md` holds the order, the rules and the decisions, and each prompt is `CB-nn-<name>.md`. When asked to run "CB-01", "cb 1" or similar, open the file with that number and follow it. The reference (Today and Proposed pictures on the real pages, the measurements, the colours and the tested code CB-00 starts from) is `design/reference/code-blocks/`. It can run now and has no migration.
