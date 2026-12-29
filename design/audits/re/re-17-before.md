# RE-17 Part 0: before what's new, and collections

29 December 2026. Following already means people, so what's new reads the feed the site draws and adds nothing to the rules of who sees what.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| `get_build_feed` can be read by a connected tool | `20261107170000_ux04_feed.sql`, `20270115120400_rp02_feed.sql` | Yes. It runs as the caller, leaves out blocked people and answers with reposts once RP-02 is applied. One with `only_following` |
| It is only the people they follow | `following_posts` | No. It holds their own posts, and anyone's in a space they belong to. The tool keeps the people they follow |
| Its pages lose nothing | the `before` argument | No. A page is "earlier than", so of two posts at one moment the second is lost at a boundary. The tool asks for the moment again and leaves out what it gave |
| A build that changed is in it | the same file | No. `build_updates` holds the line a builder writes when they post a build again ("Added the 2027/28 bands"). Read beside it |
| It leaves out hidden builds | the policies on `builds` | Not by itself. `build_is_served` (MC-13) is asked about each before it is given |
| Something keeps when they last caught up | `topic_reads`, `thread_reads`, `profiles`, `notifications` | No. One time for each person is new: `20270122120000_re17_caught_up.sql`. The order table says RE-17 has none |
| The read log takes a read of what's new | `source_reads.kind` | No. The same file adds two kinds. Before it, a read is logged as list_my_work, which is allowed now |
| A collection's saved pieces can be read by others | `20261029120000_sv17_saved_items.sql` | No, only by who saved them. The site shows a visitor only the builds. So does the connector, and it counts the rest |
| A saved copy says when its source changed | `src/lib/library/sourceVersions.ts` | Yes. The rule is pure, so it moves to `_shared` and the site reads it from there |
| `published_search` can look inside a collection | `20270119120000_re11_closest_match.sql` | No, and it needs words. Saved copies aren't in it either. A collection is small, so the tool reads it and orders it by the words |

## Plan

- Part 1: `mcp/feed.ts`, `openbuilds_get_feed`, the prompt `catch_up` -> verified by: `mcp/feed.test.ts`
- Part 1: `20270122120000_re17_caught_up.sql`, Mark as caught up in Activity -> verified by: `supabase/tests/re17-caught-up.sql`, `ActivityCaughtUp.test.tsx`
- Part 2: `mcp/collections.ts`; collections in `list_my_work`, `search`, `get_piece` and `export_reuse`; `make-a-build.md` -> verified by: `mcp/collections.test.ts`
- Part 3: the tests the prompt names -> verified by: the same files
