# BP-05 · What you need, grouped by kind, with logos

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-00 has merged. Read the README (Decisions 9 and 10) and `design/audits/bp/inventory.md` table 4. Look at `design/reference/build-page/desktop/what-you-need.jpg` and `phone/what-you-need.jpg`, and at `needIcon.tsx` in `code/build-page.patch`. Pull main. Branch `bp-05-what-you-need`. Open one pull request titled `BP-05 what you need`.

## Part 0: plan

The README's plan file, with every harness, model and tool in `src/lib/tools/registry.ts` and `src/lib/models/` that has no logo today, and whether `@lobehub/icons-static-svg` has one for it.

## Part 1: grouped by kind

- `NeedPanel` (desktop) and `PhoneNeed` (phone) draw Tools and models and Files as four groups in this order: harnesses, models, tools, files. Each group's head is its count and noun ("6 harnesses", "1 model"), 13/500 in `t.text2`; groups after the first sit under a hairline in `t.control`. One function, `needKinds(rows)`, makes the groups for both views.
- The other groups (How it runs, Other parts, Details, and Before you connect) use the same head style and the same hairline. Before you connect sits under the last group that is not files, since it is about a tool.
- The heading What you need lines up with the column's text, with no extra side padding (`SectionHead` pads 16; draw the heading without it here).
- The phone's "Made with" line goes: it repeats the harness group in raw ids.

## Part 2: one row

- Each row: a 36 tile (40 on a phone, through `PhoneRow`'s avatar slot) on `t.control`, radius 10, then the name 14/600 over one line 13 in `t.label`, then Download for a file that has one.
- The second line says only what the group does not (`needLine(row)`): a harness its models, a tool its MCP line, a file where it is made and used, a model nothing. An Other parts row reads its kind as words ("System prompt", not "system_prompt") and drops a line that repeats its name.
- Other parts and How it runs rows stack their name over their line, never squeezed into a label and value pair; a row that opens a part ends with a chevron.

## Part 3: logos

- `NeedIcon(row)`: a harness, model or tool shows `ModelMark` at 20 when `markFor` has one. A file shows the `file` glyph, a picture the `image` glyph. Anything else shows its first letter, 14/600.
- Add the logos the pack has and the registry lacks to `LOGO_KEYS` and `ModelMark`'s file map (GitHub, Cloudflare, Microsoft for Microsoft 365, Teams, Outlook, Excel and SharePoint, and MCP for an MCP server with no brand of its own), matched through the registry's names and aliases, never a regular expression in a component. A mono logo takes the tile's ink, as `ModelMark` already draws mono files.
- No new dependency. List in the report every tool still shown by its letter.

## Part 4: check

Tests: `needKinds` for the fixture; the group heads; `needLine` for each kind; the Other parts kind words; `NeedIcon` for a harness, a model, Microsoft 365, an MCP server with no brand, a file, a picture and a tool with no logo; Before you connect under the tool group. Film What you need at the four widths in both themes into `design/audits/bp/bp-05/`, each beside its picture. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
