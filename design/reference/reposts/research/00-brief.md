# Research prompt: a complete repost system for OpenBuilds, and full sessions in its viewers

You are researching and designing how reposting should work on OpenBuilds, a site for sharing how things were built with AI. Start from how reposts and quote posts work on X (Twitter), then work out what has to change because the thing being reposted here is a build, a session or a single step, not a short message.

Everything you need to know about the site is below. Read all of it before you search. The site is described as it will be once its current work has shipped.

I want a finished design, not a survey. Every object, every surface, every state and every level of nesting needs a decided answer, a reason and a drawn layout. Where I give a starting idea, test it, improve it or reject it with a reason.

---

## 1. What OpenBuilds is

OpenBuilds (openbuilds.ai) is where people share how they built something with AI and help each other build better. Most users are vibe coders and people experimenting with AI, not professional developers. They won't fill in long forms.

- **Share:** a builder posts a build: the prompts, tools, models, files and outputs, in order.
- **Reuse:** anyone can copy a step, a session, a part or the whole build into their own harness or draft.
- **Rebuild:** anyone can edit a build and post their version. It always credits the build it came from.
- **Talk:** people comment on a build or on one piece of it, quote a piece in a comment, and suggest an edited version.
- **Help:** on the community side, also called OpenBuilds, people start posts in spaces.

**What it is not:**
- No games: no points, levels, badges or streaks.
- No money: no tips, prices or bounties.
- No proof: no scores, no "verified", no "still works".
- No ranking: feeds are in time order. Nothing is ordered by likes, reposts or activity, and there is no "popular", "top" or "trending".

**One word per thing.** A harness is the tool a session ran in (Claude Code, Cursor, ChatGPT, Lovable, n8n). A builder is the person who posted a build. Never call a harness an app.

## 2. What can be reposted

A build has four sizes of piece:

| Size | What it is |
| --- | --- |
| Build | Everything someone made and shared: title, a written post (sometimes a thread), pictures, parts, sessions, steps, files and a Result |
| Part | A named group of sessions for one stream of work ("Design", "Backend") |
| Session | One conversation in one harness, with its steps in order |
| Step | One instruction sent to the harness, or one thing done by hand. Everything it sent or made sits inside it: "4" is the step, "4.1" and "4.2" are its pieces (code, files, commands, plans, workflows, datasets) |

There are also:
- **Rebuilds:** a build made from someone else's, with a note saying what changed.
- **Community posts:** in a space, of four kinds: Ask for help, Request a build, Ask for feedback, Discuss. The first three can be marked Answered. A post or reply can carry a build, part, session, step or file.
- **Comments:** on a build or a piece. A comment can carry a quote of a piece, a suggested edit or an output.
- **Pictures and outputs:** opened in full-screen viewers.

**Every piece has an address.** `/b2/<slug>` is a build, `#node-<id>` a step, `#session-<key>` a session, `#part-<key>` a part, `#comment-<id>` a comment. Links use ids, so they survive renumbering.

**Builds are edited in place and have no version numbers.** So today:
- published work attached to a post is a live reference;
- work from a draft is copied as a snapshot, dated "Shared from a draft on 16 Dec";
- a quote or suggestion in a comment keeps a snapshot as well as the reference, and says "Changed since" when the live piece differs.

## 3. Where things appear today

**Home (`/`).** A single column feed, 600 wide on desktop, laid out in X's proportions. Tabs for Everyone and Following, and filters for All, Builds, Rebuilds and Posts. It is in time order.
- **A build card:** avatar, name, "@handle · age", the build's written post, pictures, a line naming the build and its facts, then actions. A longer post opens in place with "Show more · 2 more posts".
- **A rebuild card:** the rebuilder's name and note, then a card inside it headed "Rebuilt from" with the source's builder and title.
- **A community post card:** its kind, title, text, any attached work, then Like, Reply and Save.
- **A reason:** each card may carry one short reason after its age ("Following", a space's name, "Rebuild of a saved build").
- **Following** holds builds from people you follow and from topics you follow.
- Acts written together are one card. A new reply never moves a post up the feed.

**The action row on a build card** is Comment, Rebuild, Like, Save. Rebuild already sits in the place where X puts repost, and uses a similar idea of "make this yours". This is the most important collision to solve.

**The build page (`/b2/<slug>`).** The write-up, then the steps by part and session. A session opens in place, and Expand all opens everything. Comments are below.

**The piece menu.** One menu, the same order everywhere, on every piece: Copy, Copy link, Comment on this step, Suggest an edit (Edit for its builder), Discuss in a space, Ask for help with this piece (builder only), Add to a draft, Save, Watch, Rebuild from here.

**OpenBuilds (`/openbuilds`).** Spaces run by members, and their posts and replies. Tabs inside a space for posts and Shared work.

**Library, Profile, Activity.** Library holds saved builds and pieces in collections. A profile shows a person's builds, posts and replies. Activity lists what happened to your work, and each row opens the exact piece.

**The viewers.** Pressing something opens it full screen. There are eight, sharing one frame and one panel: pictures, steps, suggestions, outputs, the live result, code, rebuilds and dataset samples.
- **Desktop:** the item on a stage, a 400 wide panel on the right, previous and next arrows, a counter ("6 / 22") and Close. The panel has four zones: what it is, its story, four icon actions, then the conversation with its comment box above the comments.
- **Phone:** one item fills the screen. **Swiping up moves to the next item.** Swiping down closes. A block at the foot holds the title, place line, icon pills and a pinned comment box. Comments open in a sheet.
- **The step viewer** shows one step in full, what was sent with it, what it made and where that was used later. It moves through that build's steps in order and ends on the Result. Its actions are Comment, Suggest an edit, Rebuild from here, Copy and Save.

**Look:** calm, dark and light themes, surfaces separated by shades instead of lines, rounded square avatars, a serif face for build titles only, one green primary action per view. Phone design width is 390. Touch targets are at least 44.

**Old code:** an earlier version of the site had "reblogs" on a retired content type. It is switched off and isn't part of this.

## 4. What I want

### 4a. A repost system

People should be able to repost anything worth passing on, with or without their own words, the way they retweet and quote on X. It has to work across Home, the build page, the viewers, spaces, profiles and Activity as one system.

**Starting ideas to test:**
1. **Two forms.** *Repost* passes the thing on unchanged. *Repost with words* puts your text above it, like a quote post. Decide what the second is called on screen, given that "Quote" already means a comment carrying a piece.
2. **Any size.** A build, rebuild, part, session, step, community post, reply, comment, suggestion, picture or output. Decide which should be allowed, which shouldn't, and why.
3. **A plain repost of a plain repost goes to the original.** Nobody's plain repost becomes a thing of its own.
4. **A repost with words is a thing of its own.** It can be liked, replied to, saved and reposted.
5. **Nesting has a limit.** The card shows a fixed number of levels, and anything deeper becomes a line you can open.
6. **Credit never gets lost.** However many times something is passed on, the builder of the original is always visible.

### 4b. Reposting one step from a viewer

When a viewer is open on a step, its repost button reposts **that step**, not the build. Pressing it opens a window with a text box, and the exact step tile shown underneath it, as X shows the quoted post under the text box. The person sees precisely what they are reposting before they post.

Work out the same behaviour for the other viewers: a picture, a code file, an output, the live result, a suggestion, a rebuild, a dataset sample. For each, say what exactly gets reposted.

### 4c. Whole sessions in the viewer

The viewers should also open a **whole session**, not only one step. Every step in it is fully expanded and the person scrolls down through all of it, as one continuous read. From there they can repost the session, or any single step they are reading.

---

## 5. Questions to answer

### A. How reposting works elsewhere

Research the current behaviour, checking official help pages, developer docs and recent changes. Don't rely on memory: these features change often.

1. **X:** the repost menu, undo, quote posts, quoting a quote, reposting a quote, what the feed shows ("reposted by"), removing duplicates in the feed, how reposts sort in Following and in For you, viewing quotes, reposting your own post, deleted, private or blocked originals, turning off someone's reposts, counts, notifications.
2. **Threads, Bluesky and Mastodon:** especially controls over who can quote you, detaching a quote, and Mastodon's approach to consent for quotes.
3. **Tumblr:** reblog chains, where each person's words are kept in order. This is the closest existing answer to "a repost of a repost". What did it get right, what became unreadable, and what did they change?
4. **Substack:** restacking a passage from a longer article. This is the closest thing to reposting one step out of a build.
5. **LinkedIn, Reddit crossposts, TikTok reposts, SoundCloud reposts, Pinterest and Are.na:** what each teaches about passing on *work* instead of messages.
6. **GitHub, Figma Community, CodePen, Replit, Hugging Face, Observable and Kaggle:** how sites for reusable work keep "pass this on" apart from "make my own version". Does any of them have a true repost?
7. **What goes wrong:** pile-ons through quotes, repost spam, lost credit, feeds full of the same item, people reposting without opening. What is the evidence, and what reduced it?

### B. The words and the line between actions

A builder could see all of these on one step: Comment, quote in a comment, Suggest an edit, Discuss in a space, Add to a draft, Save, Share (a link outside the site), Rebuild from here, and now Repost.

1. Define each in one plain sentence, so nobody confuses two of them.
2. Is "Repost" the right word? Check it against Rebuild in particular. They start with the same two letters and would sit side by side.
3. What icon keeps repost and rebuild apart at 20 px? X's two arrows already mean repost to most people.
4. Where does Repost go in the action row (Comment, Rebuild, Like, Save) on a 390 phone and a 600 column? Show the row before and after. Should Rebuild move, keep its place or leave the feed card?
5. Where does Repost go in the piece menu and in each viewer's four icon actions?
6. Should anything merge? For example, is "Discuss in a space" really a repost with words into a space?

### C. The full matrix

Fill in one table with a row for every object (build, thread post inside a build's write-up, rebuild, part, session, step, piece inside a step, community post of each kind, reply, comment, suggestion, picture, output, live result, a repost, a repost with words) and these columns:

- Can it be plainly reposted? Can it be reposted with words?
- What exactly is stored: a reference, a snapshot, or both?
- How does it look in the feed?
- Where does a press on it go?
- Who is told?
- What happens if the original is edited, deleted, hidden by a moderator, or its builder blocks the reposter?

### D. Reposts of reposts

This is the part I most want worked out completely. Use these people: **Maya** built it, **Tom** reposts it, **Ana** reposts what Tom posted, **Kit** reposts what Ana posted. Draw every one of these as a feed card **and** as the page or viewer it opens:

1. Tom plainly reposts Maya's build.
2. Tom reposts Maya's build with words.
3. Ana plainly reposts Tom's plain repost.
4. Ana reposts Tom's plain repost with words. Is she commenting on Tom, or on Maya's build?
5. Ana plainly reposts Tom's repost with words.
6. Ana adds words to Tom's repost with words.
7. Kit adds words to number 6. How many levels are drawn, what is folded, and how is Maya still visible?
8. The same as 2, 5, 6 and 7, but for **one step** of Maya's build. How does the step tile stay readable at each level on a 390 phone?
9. Tom reposts one step, and Ana wants to repost the whole build it came from.
10. Tom **rebuilds** Maya's build, and Ana reposts Tom's rebuild. Who is credited, and in what order?
11. Tom reposts a community post that already carries one of Maya's steps.
12. Maya reposts Tom's repost of her own build.
13. Two people you follow repost the same build an hour apart.
14. Something in the middle of the chain is deleted, hidden or made by someone you blocked.

For each, answer:
- What does a press on each area of the card do: the reposter's name, their words, the inner card, the step tile, the build's name?
- What does the reposting page look like when opened at each level, and how do you travel from Kit's repost to Maya's step in one press?
- Which thing does Like, Comment, Save, Rebuild and Repost act on from each level? Never let the reader guess.

Then state the general rule in three sentences or fewer.

### E. The repost window

Design the window that opens from a feed card, from the build page and from a viewer.

1. **Is there a choice first?** X opens a small menu (Repost, Quote). Compare that with opening the window straight away, where posting with no words is a plain repost. Which takes fewer presses and causes fewer mistakes?
2. **The layout:** text box, then the exact thing being reposted, then where it goes, then Repost. Show it on desktop, and on a phone with the keyboard open, where very little of a long step is left visible.
3. **What a long step shows:** a 900 word prompt, a 200 line code file, a step holding nine pieces. How much shows, and how is the rest reached?
4. **Changing the size without starting again:** from "this step" to "this session" or "the whole build", and back. Is it worth having, and how is it kept simple?
5. **Picking out part of a step:** can someone repost one highlighted line of a prompt, as with a Substack restack? How is it kept honest, so a line isn't shown out of context?
6. **Where it goes:** to followers, to a space, or both. A space has its own rules, kinds of post and moderators. What must the person supply when it goes to a space?
7. **What the text can hold:** length, mentions, links, pictures, attaching their own step beside it ("here's how I did it").
8. **From a viewer:** does the window sit over the viewer, slide into the panel, or replace it? What happens to their place in the viewer after posting? What if the reader swipes to another step while writing?
9. **After posting:** what the button shows, what Undo does, editing the words later, deleting.
10. **Signed out, offline, failed, already reposted, own work, a piece that has just changed.**

### F. The feed

1. Where does a plain repost sit in time: at the time of the repost, or of the original? How does an old build come back without confusing people about its age?
2. Do plain reposts belong in Everyone, or only in Following? Do reposts with words belong in both?
3. How are duplicates handled: the same build reposted by five people you follow, one you saw this morning, your own build?
4. What does the line above the card say for one, two and many reposters? Remember each card carries at most one reason.
5. How does one keen reposter not fill the feed, with no ranking allowed?
6. Does a filter for reposts help? Should a reader be able to turn off one person's reposts?
7. How does a reposted step differ at a glance from a posted build, when neither can rely on a badge or a coloured border?
8. What does a repost of a thread, a build with no pictures, or a build with 40 steps look like?

### G. The community side

1. What does it mean to repost a post that asks for help? Could a repost bring help from outside the space?
2. Do answers given under the repost reach the person who asked? How is one conversation kept from splitting into five?
3. How does Answered show on a repost made before the post was answered?
4. Can a post be reposted from one space into another, and does each space's moderator have a say?
5. If a builder's step is reposted into a space, does the build page show it? It already lists "Discussions about this build".
6. What happens in spaces where only members or invited people can post?

### H. The builder's side

1. What is Maya told when her build, session or step is reposted? What if it is reposted 200 times in a day? What about the third person in a chain?
2. Where can she see reposts of her work, and reposts with words? By build, by step?
3. Which counts are shown, on what, and in which words? Counts are allowed as facts ("3 reposts") but never to rank. Does a step show its own?
4. Should she be able to turn off reposts with words, remove her work from one, or stop one person? Weigh it against the site's rule that posting a build means others may reuse it with credit.
5. Does a repost of a step help the reader reach the build and rebuild it?

### I. Everywhere else

Give the repost's look and behaviour on: the build page, a profile (its own tab, mixed in, or both), the Library (is a saved repost the repost or the thing?), Activity, search, a build's list of rebuilds and discussions, the preview card when a repost's link is shared on X, WhatsApp or Discord, and the iOS and Android versions.

### J. Whole sessions in the viewer

1. **The phone conflict.** On a phone, swiping up moves to the next item. A session needs swiping up to scroll. Research how others solve reading a long item inside a swiped set (Stories, Reels, TikTok photo posts, reading apps, PDF and e-book readers, article viewers). Give one answer for how a person scrolls a session, gets to the next one and closes, with no accidental jumps.
2. **What an item is.** Does the viewer hold steps, sessions, or both? How does someone go from one step to its whole session and back, keeping their place? What happens at the end of a session?
3. **Fully expanded.** Every prompt, response, code file, command output, plan and picture is open. What stays folded even so (a 5,000 line output, a dataset)? How does the reader see that something is folded or was never captured?
4. **Knowing where you are.** A session may hold 3 steps or 80. How do the current step, the count and the harness stay visible? Is there a way to jump?
5. **The panel.** On desktop, does the 400 panel follow the step being read, or stay on the session? Whose comments does it show? Which step does the comment box write to, and how does the reader know?
6. **Reposting from here.** How does someone repost the whole session, and how do they repost the one step they're reading, with no doubt about which?
7. **What a reposted session looks like** in the feed, in the repost window, and when opened. It can't show 40 expanded steps in a card. What represents it fairly?
8. **Sessions related to others:** ones that ran beside each other, loops whose turns are folded, steps that started many agents.
9. **Speed.** An 80 step session with code and pictures on a mid-range phone: what is drawn, when, and how does the scroll position stay steady as things load?
10. **Keyboard and screen readers** for a long scrolling dialog.
11. Does the same idea extend to a part, or a whole build?

### K. Abuse, safety and trust

1. Quote pile-ons, mass reposting, spam accounts, copied credit, reposting someone's mistake to mock it. What fits a small site with volunteer moderators?
2. Text in a repost is checked for keys and passwords before anyone sees it. A builder may also remove a secret from a step after it was reposted. What must happen to every copy and snapshot?
3. What does hiding or deleting the original do to each repost of it?
4. Blocks and mutes at every level of a chain.

### L. How it's stored and read

The site is React 18 with Vite, and Supabase (Postgres with row-level security, edge functions). One person who isn't a programmer runs it, building with Claude Code and Lovable. Keep it small.

1. Propose the tables and columns. Compare a separate reposts table with a new kind of community post that carries the work. Community posts can already carry a build, part, session, step or file.
2. How is a chain stored so the original is always reached in one read, and a missing middle doesn't break it?
3. How does the Following feed join builds, rebuilds, posts and reposts in time order, page through them and drop duplicates, without slowing Home?
4. Counts, uniqueness (one plain repost per person per thing), undo, rate limits, and access rules for deleted, hidden and blocked work.
5. What can ship first without a rewrite later?

---

## 6. Rules the answer must keep

- **Original first.** The builder of the original is visible at every level, without a press.
- **Nothing ranks,** and there is no pressure from numbers.
- **One place for the conversation.** Say clearly where replies to a repost live, so talk about a build doesn't scatter.
- **What you see is what you repost.** The window shows the exact piece.
- **Real tiles.** A step in a repost is the site's own step tile, clipped if needed. Don't invent a second step design.
- **Same system on phone and desktop,** with the layout adapted, not a different feature.
- **Plain words.** Straight labels, sentence case, no slogans, no explaining sentences in the interface.
- **No repeated words** on one card or window: a name, title or label is said once.
- **Avoid:** purple to blue gradients, glass cards, coloured left borders, badges above headings, emoji in headings, icon trios, fade-in on scroll.
- Every action works by keyboard and touch. Nothing depends on hover.

## 7. How to research

- Prefer official help pages, developer docs, engineering posts, published studies and first-hand accounts. Use reviews and forum threads for complaints, and say that's what they are.
- Check that each behaviour is current, and give the date you found for it. If a platform changed something, say what it was before and why.
- Keep **what a source says**, **what you infer** and **what you recommend** apart.
- If sources disagree or you can't confirm something, say so. Don't fill gaps with guesses.
- Don't recommend something only because X does it. Say why it suits builds.
- Link every source plainly, without signed or expiring links.

## 8. What to give me

Use this order:

1. **The answer on one page:** the model, the general rule for nesting, the words, and the five decisions that matter most.
2. **How others do it:** one comparison table, then only the lessons that change this design.
3. **The words:** one line each for Repost, Rebuild, Share, Save, Quote, Discuss in a space and any others, with the icon for each.
4. **The full matrix** from section C.
5. **Every nesting case** from section D, each with a labelled text wireframe of the card and of what it opens, at 390 and at 600 or wider.
6. **The repost window:** wireframes from the feed, the build page and the step viewer, for desktop and for a phone with the keyboard open. Include a long prompt, a long code file and a whole session.
7. **The viewers:** what each of the eight reposts, and where the button sits.
8. **Whole sessions in the viewer:** the gesture model, the layout for phone and desktop, the panel's behaviour, and the change between step and session.
9. **Feed rules** as a numbered list exact enough to code, with worked examples for duplicates.
10. **Community, builder's side, profile, Activity, Library and link previews.**
11. **Every state:** empty, loading, failed, signed out, offline, own work, already reposted, undone, edited since, deleted, hidden, blocked, secret removed. Give the exact words shown.
12. **Storage and access** from section L.
13. **Build order:** small stages that each work alone, with what to test at each.
14. **What to leave out,** and why.
15. **Questions only the owner can answer,** each with your recommendation.
16. **Sources.**

For wireframes, use plain text boxes with real sample content, not "Lorem ipsum" or "User A". Use this sample:

- **The build:** "Typed config for an open-source CLI" by Maya Chen (@maya), 9 sessions, 17 steps.
- **The session:** Session 3, Claude Code, "The schema", 3 steps, 7 outputs.
- **The step:** Step 5, a prompt, "Add the migration from v1 files". It made a plan, `src/config/migrate.ts` and three commands.
- **The community post:** Maya's Ask for help, "My Lovable app signs in locally but not after deployment", with a step attached.
- **The people:** Tom Okafor (@tom), Ana Reyes (@ana), Kit Ward (@kit).

If the answer is too long for one reply, finish whole sections in order, stop at the end of one, and say which comes next. Don't shorten sections D, E or J to fit.
