# CM-03: kinds and titles

Branch `cm-03-kinds-and-titles`. Pull request title: **CM-03 Start a post: four kinds and a title**.

Decision 1. Match `02-proposed-start-a-post.jpg`.

## Part 0

Plan file. Record:
- `NewPostWindow.tsx`: its "Post to" menu, the one box, how the first line becomes the heading, Attach work, Add image or file, "+ Add";
- `sendPost.ts` and `createPost`;
- how the feed and post page read the heading from `body`;
- `tags` on posts, and what fills them today.

## Part 1: the columns

Write `supabase/migrations/<timestamp>_cm03_kind_title.sql`. It adds to `openbuild_posts`:
- `kind`: one of `ask_for_help`, `request_a_build`, `ask_for_feedback`, `discuss`; null for replies;
- `title`: text, for root posts.

Existing root posts:
- `title` is backfilled from the first line of `body`, and that line is removed from `body`;
- `kind` is `ask_for_help` where `still_open` was true, and `discuss` otherwise.

Never apply it. Until it is applied:
- the code reads the first line as the title, as today;
- the code reads a missing kind as Discuss, and shows no kind line.

## Part 2: Start a post

`NewPostWindow` becomes a window in the WD recipe:
- **Header:** the eyebrow "OpenBuilds", the title "Start a post", and the place line "Posting in <space>" when it was started from a space.

**Body, in order:**

1. **What would you like to do?** The four kinds as radio rows: the name at 15, and its one line at 13 `--label` (the series README's table). Ask for help is chosen when posting from a request (CM-04). Otherwise nothing is chosen, and choosing is required.
2. **Your post.**
   - "What is your post about?": the title, required.
   - Then the kind's questions, each a label above a growing box. The labels:

   | Kind | Labels |
   | --- | --- |
   | Ask for help | "What are you trying to do, and where are you stuck?"; "What have you tried?", marked Optional, with the hint "It's fine if you don't know where to start." |
   | Request a build | "What do you need?"; "Constraints"; "What you have so far", the last two Optional |
   | Ask for feedback | "What would you like feedback on?"; work is required |
   | Discuss | "What would you like to discuss?"; "Options or sources", Optional |

   The answers are stored in `body` as plain paragraphs with their labels as headings, so readers see one readable post, never a form.
3. **Work · n.**
   - Attach work as the section's text action.
   - Each attached piece as a well holding its tag and source.
   - A draft piece says "You are sharing this step only. The rest of your draft stays private."
   - Then "Add a step" and "Add a file" as text actions (CM-06 makes Add a step).
4. **Where.** Space, as a picker of one home space. "Post to" with several checkboxes goes. A post started from a space is prefilled.
5. **About this work.** Fact rows:
   - Tools and model, read from the attached work, with the mark "From attached work";
   - "Explain terms", the author's request that people replying explain technical terms.

   Rows the attached work doesn't answer read "Not recorded". Tags come from the CL register's search when CL-03 has merged, and from free text otherwise.
6. **Related posts you may want to read.** Up to three earlier posts that share an exact error line, a tool, or title words. Each shows its kind, its state, its date and what matched. "My question is different" closes the box. Private and hidden posts never appear.
7. **The reminder from CM-02.**

**Footer:** "Checked for keys before anyone sees it" on the left, and Post on the right.

## Part 3: cards and the post page

- Cards and the post page show the kind above the title, at 13/500 `--text2`.
- The post page's eyebrow reads "<kind> · <space>".
- The title is the `h1`.

## Checks

- **Unit tests:**
  - an old post's first line reads as its title;
  - kinds map from `still_open` as the migration says;
  - Ask for feedback can't post without work;
  - Discuss never offers Answered;
  - related posts never include hidden ones.
- **Playwright:** take Start a post at 1440 and 390 beside `02-proposed-start-a-post.jpg`.
