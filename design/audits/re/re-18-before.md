# RE-18 Part 0: before the words and the walk

## What each prompt left open

| Prompt | Left open |
| --- | --- |
| RE-11 | Its migration to apply. A near spelling needs `pg_trgm`. A line number in an error is left out, since lines move |
| RE-12 | Its migration to apply. Nothing deletes a making put away long ago; it goes with the account |
| RE-13 | On a phone the button is between the post and the steps, not fixed to the bottom, because the page has a dock |
| RE-14 | Whether a connected AI tells `start_making` from `start_breakdown`. No account here to connect one |
| RE-15 | A rebuild still opens the older editor, which holds its note and the "nothing changed" stop. Several rewordings of one step: the last one is used |
| RE-16 | Its migration to apply. A suggestion made in a reply to a post isn't covered by the builder's setting |
| RE-17 | Its migration to apply. Only the first 200 things in a collection are looked at. Runs and bounties aren't in what's new |

## The pictures, on the pages as built

Left, the reference. Right, the page, at 1280 wide (the phone at 390), in the dusk theme. `PICTURES=1 npx playwright test e2e/your-ai/pictures.spec.ts --project=desktop --trace off` takes them again.

| Picture | What differs |
| --- | --- |
| [01](re-18/01-start-on-drafts.jpg) | Opens over the page at this width, not beside it. Cursor and Codex have a line of their own |
| [03](re-18/03-breakdown-on-drafts.jpg) | A question takes its answer here, with the AI's guess to say yes to. The details are under the questions |
| [05](re-18/05-composer-written-from-the-output.jpg) | It counts values, not details, and links to the prompts the AI wrote |
| [06](re-18/06-make-this-with-my-ai.jpg) | The same choices in the same order. This picture's build has no "Composed with" line |
| [09](re-18/09-builds-youre-making.jpg) | What is saved stays under the list. Checks are named, not counted, so it never reads as a mark. "1 fixed with @tom's step" isn't kept anywhere, so it isn't said |
| [10](re-18/10-follow-on-a-phone.jpg) | No bar fixed over the page. As expected, Not as expected and Skip, in place of Yes, No and Skip. The builder's result is beside theirs |
| [11](re-18/11-post-your-version.jpg) | The viewer in the picture is VW-06's, in pull request 748, still open. Today a version is compared on its own page |
| [12](re-18/12-suggestion.jpg) | The same |

02, 04, 07, 08, 13 and 14 are a chat or a terminal, so there is no page to take. What an AI is told in each is held by `mcp/making.test.ts`, `mcp/collections.test.ts` and the walk.

## The walk

`supabase/tests/local/re18-record.ts` runs the real connector over the real SQL with four people and keeps what each could read, in `e2e/connector/fixtures/there-and-back.json`. `e2e/connector/there-and-back.spec.ts` walks the same story on the real pages. In each of the nine scenes a connected tool also tried to post, comment, send and change someone else's build: 55 tries, each refused by the database or able to touch no row.

Two things it found:

- **Fixed.** `openbuilds_start_making` never told an AI to ask what should change. Only the guide did. It says so now, until the person has said.
- **Reported, not changed.** A posted rebuild's line, "Changed the prompt of Step 7", counts the pieces inside a step as steps (`stepNumberOf`, `src/lib/build/rebuildStored.ts`). The page calls that step 3. It is older than this series and shows on every rebuild.
