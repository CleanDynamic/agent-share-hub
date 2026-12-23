# CN-13: every page together, then one at a time

Pictures and measures: `cn-13/`, 17 reference pages at 1440, 1180, 900 and 390 in both themes, against `baseline/`. The other 17 dev-kit pages were opened at the same widths and themes: no page error and no sideways scroll on any.

## Against the baseline

Page heights at 1440, 1180, 900 and 390, where they differ. Every other page is as tall as it was.

| Page | Baseline | Now | Why |
|---|---|---|---|
| Build page, open | 3320, 3286, 3306, 3608 | 3200, 3166, 3186, 3488 | intended, RT-08: a session's facts are said in its head, not in a line of their own |
| List | 1809, 1809, 1809, 1893 | 1749, 1749, 1749, 1833 | the same line |
| Composer | 2249, 2249, 2271, 2484 | 2243, 2243, 2265, 2482 | the same line, and an agent's route on a row of its own (RT-08) |
| Home | 1809, 1859, 2253, 1569 | 1809, 1736, 1826, 1569 | the sample, not the page: it was drawn at 1440 whatever the window, and now follows it |
| Drafts, phone | 1609 | 1625 | intended, MC-15: the words under connected tools take two lines |
| Library, phone | 2452 | 2396 | intended, CN-09: a change and its row are said once |
| Profile, phone | 2258 | 2370 | intended, CN-10: two more rows in What others did with it |

Things that moved, and why it stands: a session's name is a button beside its harness, which is now a link of its own (CN-03, H29); a profile's actions begin one button further left, for the bell (CN-09, H13); Builds at 1180 and 900 follows the window, as Home does.

**Fixed.** The sample build page scrolled sideways by 2 px at 390. Its margin was 14 where the site's is 16 (`PHONE_MARGIN`), so the strip that reaches the screen's edges went past them. The site itself was right.

Drafts and Library scroll sideways at 1180 and 900 in these pictures, before and after alike: their samples are drawn at 1440.

## One page at a time

Links were read from each page and matched with the router. Every address leads to a page, no link is empty, and the header's four sections are on every page; the way back below is what each page adds to them.

| Page | Way back | A fact twice | Main button in the picture, beside the header's New build | First screen at 1440 by 900 (F7) |
|---|---|---|---|---|
| Home | the header | none | none | the feed's first post, between the studio and Your threads |
| Builds | the header | none | none | the table, twelve rows |
| Build page | the build's name from every window; its source in the byline | none | none in the sample, which is drawn without the page's actions | the name, the post and its first picture, then the sessions' head |
| Step window | Close, and Back between steps | none | none: Copy and Suggest an edit are quiet | the prompt, its inputs and its response |
| OpenBuilds | the header | none | Start a post | three posts, with My spaces and Your threads |
| A space | OpenBuilds | **the space's name on each of its posts: fixed** | Start a post | the name, what it is for, and two posts |
| A topic | OpenBuilds, and its space | none | none in the sample, which is drawn signed out | the question, what it is about, and the replies |
| Composer | Drafts | none | none in the sample, which is drawn without the posting bar | the first session and its steps |
| Drafts | the header | none | New build | twelve drafts, and the sessions waiting |
| Library | the header | none | Use in a build | the changes, then the list; the piece's own panel at the right |
| Profile | the header | **how often others rebuilt from here, in the head and in the side column: fixed** | Follow | the person, then the first post |
| Activity | the header | none | none: Mark all read is quiet | today and yesterday, with what each row opens |

**Fixed.**

- **Space.** Its posts no longer say "in Design systems" on the Design systems page. A post that is in another space too still names that one. Work already did this.
- **Profile.** "What others did with it" says "Rebuilt from here 6 times", so the head no longer says it as well. If the owner hides that section, the head says it, as before.
- **A thread set to Suggestions.** The in-app rule for the level Suggestions did not know CN-12's notice, "edited a step after using your suggestion", so it would have been held back. It is a suggestion's news, so it is told.

**Left as it is.**

- New build is in the header and on Drafts. They are two regions, and it was so before this series.
