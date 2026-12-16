# The community: the reference

The target for the CM series (`design/prompts/cm-series/`):
- **The pages:** the real OpenBuilds pages (`/openbuilds`, a post, a space), dusk theme, at 1440, signed in as the test viewer.
- **The data:** the in-memory backend of `e2e/tier3/support/openbuildsWorld.ts`, filled with the sample community in `source/world.ts.txt`.
- **`today` pictures:** main on 16 December 2026.
- **`proposed` pictures:** the same pages with the change drawn over them by `source/ob.js.txt` and `source/wd.js.txt`. None of it is in the code yet.

## The sample community

| Who | Posts |
| --- | --- |
| Maya Chen (@maya) | Ask for help: "My Lovable app signs in locally but not after deployment", with Step 2 of her draft Dance studio bookings attached |
| Kit Ward (@kit) | Replies with an explanation, then with his build Supabase auth starter |
| Test Viewer | Asks where Redirect URLs are, then suggests an edit to Maya's Step 2 |
| Ana Reyes (@ana) | Replies with a session from her draft, Deploy checklist. She also posts Ask for feedback: "A prompt for pupils comparing two historical accounts" |
| Sam Okafor (@sam) | Ask for help: "Fitting a QLoRA adapter in 24 GB" |
| Lee Park (@lee) | Discuss: "Claude Code or Cursor for refactoring a large repo?" |

In the proposed pictures, Maya has marked her post answered: "Adding the Vercel address to Redirect URLs in Supabase fixed it." Her note picks Kit's first reply and the suggested edit.

The following are drawn by the overlay, not stored in the world:
- Ana's session card;
- the replies' times in Mark answered;
- Your threads' reasons;
- the four starting spaces in Find spaces.

## Pictures

| Picture | Shows |
| --- | --- |
| `01-today-landing.jpg` | "3 spaces", Your spaces and Everyone, All and Still open, dashed Still open pills, no title kind |
| `01-proposed-landing.jpg` | My spaces and Find spaces; "Ask for help, compare approaches and share work with other builders." and Start a post; All posts, Requests for help, Not answered; each card's kind; "Answered · Maya marked it" and "Not answered"; Your threads; Waiting for a first reply |
| `02-today-new-post.jpg` | New post: Post to Everyone, one box, Attach work, Add image or file, + Add |
| `02-proposed-start-a-post.jpg` | Start a post: What would you like to do? (four kinds); Your post (title and the kind's questions); Work · 1 with a draft step and its scope line; Where; About this work; Related posts you may want to read; the scan reminder; "Checked for keys before anyone sees it" |
| `03-today-post.jpg` | The post with Still open, Dislike and Rate on the post and every reply, Thread 4 and Wall 1 build, "2 members" |
| `03-proposed-post.jpg` | "Ask for help · Apps and coding"; Maya's answer note with the replies that helped; Replies 5 and Shared work 3; the suggested edit labelled, with Compare with the original and Used in; Ana's session; the side panel with the space, Run by, its rules, Notifications and Shared work; the reply box's words |
| `04-today-wall.jpg` | The Wall: one build, "new build", "Built something for this? Reply with a build." |
| `04-proposed-shared-work.jpg` | Shared work: build, step and session, each with its reply's line, its relation and its actions; "Have a step, session or build to share?" |
| `05-proposed-reply.jpg` | Attach work open: Your published work, Your drafts (a draft's pieces as checkboxes), Saved work, Paste a work link; the chosen step in the box with its scope line |
| `06-proposed-mark-answered.jpg` | Mark answered: What helped?, replies as checkboxes, Note, what readers will see |
| `07-proposed-compare.jpg` | Compare: Changes, Original, Suggested; the removed and added lines; Compared against; Use this in a draft |
| `08-proposed-ask-for-help.jpg` | The piece menu with Ask for help with this piece; "Help requested for this step · 1 post, answered" under the step |
| `09-today-space.jpg` | A space: "Made by @kit · 2 members", Posts and Rules, "Most replied first · set by @kit" |
| `09-proposed-space.jpg` | Run by; Posts, Shared work, About; Space information; newest first, by when posted |
| `10-proposed-find-spaces.jpg` | Find spaces: search, A to Z or Newest, the four starting spaces with purpose, examples and Run by; Propose a space |

## Measures

The windows (Start a post, Mark answered, Compare, Find spaces) use the step windows' recipe (WD series, `modalRecipes.tsx`). The classification reference README (`design/reference/classification/README.md`, Measures) lists it in full. Where a value differs from a token, the token wins.

On the pages:
- **Kind line above a title:** 13/20 500 `--text2`.
- **State line under a card:** 13/20. `--text2` for Answered, `--label` for Not answered.
- **Answer note:** the control fill, radius 8, padding 12 16:
  - "<Name> marked this answered" at 15/22 500;
  - the note at 15/22 `--text2` in quotes;
  - "These replies helped:" at 13 `--label`, with text links.
- **Right column panels:**
  - the page's panel fill, radius 12, padding 16;
  - the heading 17/24 500;
  - rows split by the line colour: the title 15/22 500, "<why> · <age>" at 13 `--label`, "n new replies · Continue reading" at 13 500 in the accent;
  - an 8px accent dot before a title with unseen replies.
- **Side panel sections:** headed 17/24 500, 32 apart. Notifications are radio rows: a 16 radio, the words at 15. Shared work rows are the result tag, then a 13 line.
- **Shared work cards:**
  - the control fill, radius 12, padding 16, 8 between lines;
  - the size at 13/20 500 `--text2`, the author and age at the right in `--label`;
  - the title 15/22 500;
  - the reply's line at 13 `--text2` in quotes;
  - the relation at 13 `--label`;
  - actions as text links 16 apart;
  - two columns 16 apart.
- **Menus** (Attach work, the piece menu):
  - the window fill, radius 12, padding 8, the window shadow;
  - rows padding 10 12, radius 6, the label 15/22, a 13 line under it;
  - the chosen row in `--control-on`.
- **Space information:** the control fill, radius 8, padding 12 16:
  - "Space information" 13/20 500 `--text2`, with "Notifications: off" as a text link at the right;
  - lines at 15/22, the first in `--text`, the rest in `--text2`.

## The four starting spaces

| Space | For | Examples |
| --- | --- | --- |
| Agents and automation | Connect models, tools, data and workflows | RAG, MCP, n8n, Make, multi-agent setups, rate limits |
| Apps and coding | Build, debug and improve apps with AI | Deploys, sign-in, databases, UI prompts, coding agents |
| Creative and everyday work | Useful workflows that aren't apps | Images, video, audio, teaching, research, writing |
| Models and machine learning | Run, adapt and test models | Local inference, quantisation, LoRAs, datasets, evaluations |

## Research

`research/community-report.md` is the report these proposals answer (Perplexity, 16 December 2026), with its sources.

The series follows its advice except:
- its ranking and verification suggestions, which it also rejects;
- the four choices in Decision 7 of the series README;
- the work it puts later (Decision 11).

## Source

- `source/world.ts.txt`: the sample community.
- `source/ob.js.txt` and `source/wd.js.txt`: the overlays.
- `source/frames.spec.ts.txt`: the walk that takes every picture. CM-00 copies these into `e2e/community/`. `CM_OVERLAY=0` takes the real screens without the overlays.
