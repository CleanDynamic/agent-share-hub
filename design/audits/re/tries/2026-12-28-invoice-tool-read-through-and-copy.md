# invoice-tool, the read-through and the copy, 28 December 2026

RE-07 Part 5. Ten planted details were taken out of the finished build (`examples/from-output.json`) on purpose, everywhere they were said, so each step still read as a whole one. Two fresh agents in Claude Code got what was left, as a reader sees it: no sources, details or gaps. Neither saw the project, the breakdown, the list of ten, or the other's answers.

- **The read-through:** the text of `openbuilds-newcomer`, and the path of one file. About 2 minutes, one tool call: it read that file and nothing else.
- **The copy:** a new folder with the build and its four sample files, and the skill's one message. About 7 minutes. Gemini and the Google Sheet were stand-ins.

They were subagents of this session, not the plugin's own agent and not a session opened by a builder, so `omitClaudeMd` and the harness's prompts weren't tried. What held them to their files was the instruction.

## The ten

| Taken out | The read-through | The copy |
| --- | --- | --- |
| Half a penny rounds up: 1.005 is 1.01 | **Missed** | Found: 1.005 was left empty |
| The total may be 2p out | Found | Found: Birchwood got "Check total" |
| Notes are joined with "; ", in one order | Found | Found: commas, and another order |
| A failed request is tried twice more, 5 seconds apart | Found | Found: 1 second, then 4 |
| PLC, LLP and dashes don't make another supplier or number | Found | Found: two of three pairs went in twice |
| After the 25th goes on the next month's tab | **Didn't ask.** It said all four samples go on April's | Found: Pinewood was on April's, not May's |
| Rows become cards under 640px | Found | **Missed**: it picked 640 |
| A row being read fades every 1.2 seconds, and holds still where less motion is asked for | Found: it asked how it looks, not about motion | Found: a turning mark, slower for less motion |
| The CSV starts with a mark for Excel | Found | **Missed**: it put one in |
| Files are kept 30 days | Found | **Missed** by comparing: it picked 30. Its notes say it was a guess |
| | **8 of 10** | **7 of 10** |

Together, all ten. The rows, tabs, notes and duplicates were compared by running both versions' own rules on the same inputs. The waits, the page and the files kept were read from the two.

## What each is blind to

- **The read-through can't ask about what it never knew was there.** "Each month has its own tab" is a whole sentence, and nothing about it asks to be questioned. But its first answer, all four on April's tab, is wrong, and holding it against the project shows it. The method now says to do that detail by detail. That would have made it 9.
- **The copy hides what a good guess gets right.** 640, 30 days and the mark are what most people would pick. The method now says that a right guess is still something the step doesn't say, and to read its notes for them. That would have made it 8.

## Found, and not one of the ten

The build itself, the published example, doesn't say:

| | What the project does |
| --- | --- |
| What makes a file "not an invoice". Both found it. The copy made its own rule: no net, VAT or total | It fails only when the model gives no usable JSON. A page of empty fields is added as a row. So `page-3`'s Check rests on the model |
| What a row says while the sheet can't be reached. Both found it | It says "Added", and the row waits |
| What a row shows while it is read, or when it fails. Both found it | The file's name and what happened, across the whole row |
| Which month "Download this month" means, and that it is empty for samples from April. Both found it | Today's month, by the calendar, so not the month that turns on the 25th |
| That the samples are already in the sheet when the page is first tried, so `page-3` can't come out as it says without starting clean. The read-through found it | Not settled by the project |
| Whether the download is by invoice date or in the order added | The order added |

These are gaps in an example written by hand in RE-01, not in the planted ten. The example is left as it is here: it is published, and changing it is a change to what other tests and tries are judged by. It is in the report for Miles.

## Not tried

- A second round, with the steps put right. The ten are known, so it would only show that putting them back puts them back.
- Codex, Gemini CLI and Cursor.
- A person opening the new session themselves.
