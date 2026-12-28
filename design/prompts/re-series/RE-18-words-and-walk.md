# RE-18: words, and the walk there and back

Branch `re-18-words-and-walk`. Pull request title: **RE-18 from one person's project to another's version, walked whole**.

## Part 0: plan

List what each of RE-11 to RE-17 left open. Take each picture in `design/reference/your-ai/pictures/` that has a real page, on the page as built, at the same size.

## Part 1: words

One pass over the site, the connector, the plugin, `public/ai.txt`, the privacy page and the contract:

- "following" is only ever about people;
- "passed", "failed", "progress", "complete" and any percentage are gone from everything here;
- every place that says search doesn't order says what it orders by;
- the privacy page says what is kept while someone makes a build, that the builder never sees it, and when it goes;
- `CONNECTIVITY.md` gains making, your version and builds you're making; the contract gains the five tools, and the total.

## Part 2: the walk

`e2e/connector/there-and-back.spec.ts`, with AIs played by recorded calls, and `invoice-tool`:

1. Amara's build from RE-10's walk is posted.
2. Priya presses Make this with my AI. Her AI asks what should change, and starts.
3. It stops at a Check as expected, and at one that isn't. It can't go on. She searches, the right step is first, it is fixed, and she goes on.
4. She closes it. It is in builds you're making, at the right step. It isn't in Drafts. Amara, signed in, can find no sign of it.
5. She carries on in another tool, and finishes.
6. She posts her version. Her changes are marked, Amara is credited, and Amara hears.
7. Tom's AI prepares a suggestion on one step. He sends it. Amara uses it.
8. Sam, signed out, on a phone, makes the first three steps on the page, reloads, and is on step 4. She signs in, and it comes with her.
9. Priya asks what's new, and uses two pieces from a collection.

At every point: nothing was posted by a connector, and a direct try is refused by the database.

## Part 3: by hand

With a real AI, one person who didn't write the build makes `invoice-tool` from its page alone. Then, if Miles has someone, a person who doesn't code. Write down every place they stopped, in their words. That list is the most useful thing in the report.

## Part 4: the report

Under `For Miles`: the migrations left to apply, in order; each picture beside the page as built; how many tools the server now has, and whether an AI picked the wrong one; and the three decisions in the reference README still open.
