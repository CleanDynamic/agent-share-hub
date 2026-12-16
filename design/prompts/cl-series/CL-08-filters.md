# CL-08: filters

Branch `cl-08-filters`. Pull request title: **CL-08 six filter groups first, the rest behind More**.

Decisions 11 and 15. Match `02-proposed-filters.jpg`.

## Part 0

Plan file. Record:
- `BuildsFiltersDialog.tsx`, `BuildsFiltersView.tsx` (`FILTER_GROUPS`) and `BuildsFiltersPhone.tsx`;
- `panelSections`, `PANEL_FACETS`, `SCALE_FACETS` and the autonomy scale section in `buildsModel.ts`;
- how `gallery.ts` builds `facets.ov` clauses, OR within a list and AND across lists;
- the filter search ("Find a filter") and its order buttons;
- how counts come from `classification_facets`.

## Part 1: the window

The Filters dialog becomes a window in the WD recipe: 440 wide, one column, padding 24, sections 32 apart.

**Header:**
- the eyebrow "Builds · n";
- the title "Filters";
- the place line "n on", with Clear all as a text link.

**The body starts with:**
- the search field "Find a filter";
- the groups as choices with their counts (About the build, Rebuilds and likes, Structure, Saved). They replace today's left column.

**Footer:** "n builds match" on the left, and Apply on the right. The "Add a column for each filter" checkbox stays as the body's last row.

The phone keeps its sheet with the same order.

## Part 2: About the build

"Classification" is renamed "About the build". Its first six sections, each headed by its list's name, with "· n" when some are on:

1. **Result.** The four most used, then "Show all n".
2. **Subject.** The three most used plus the chosen ones, then "Search n" over the register's headings.
3. **Tools.**
   - "Any selected" or "All selected" (Part 3);
   - the three most used plus the chosen ones;
   - "Used for", a picker of tool roles.
4. **To rebuild.** No code changes needed, No paid service required, No setup beyond an account. Each is only ever matched by a builder's answer (Decision 9).
5. **Actions without approval.** Sends messages, Changes files or records, Spends money, and Sends nothing. These come from CL-06's lines, so they are not the old scale. The autonomy scale section goes.
6. **AI when used.** Needs AI, AI optional, No AI needed.

Each option is a choice row: a 16 box, the words at 15, and the count in the data face at 13.

**Then "More · n"** as one wrapping row of names. Each name opens its list in place:
- Task, Use context, Inputs and outputs, Techniques, How it was built, Where it ran, App pattern, Stage, Information, Sensitive use, Content notices, Reuse terms, Language, Organisation type;
- then, under "For ML builds": Lifecycle, Training (the training techniques), Compute, Model size, Weights access, Licence, Based on.

A list with no builds in the current results still shows, with "0" counts, when one of its values is on.

## Part 3: Any or All, and roles

- **Tools gains "All selected".** It makes `gallery.ts` use `facets.cs` (contains all) for the tool keys instead of `facets.ov`. Every other list stays OR within and AND across.
- **"Used for" adds a `tool-role:<id>` key,** which is ANDed with the tools. "Supabase" with "Used for: Authentication" finds builds that use Supabase for sign-in, from CL-04's roles.
- Keep both in the URL, as the other filters are kept.

## Part 4: search and bridges

"Find a filter" searches every list's labels and search terms. The register's bridges (CL-03) shape the results:
- **Exact terminology:** goes straight to its value.
- **Related:** shows the values under "Related".
- **Composite:** shows one row that sets both filters ("Supabase · Authentication").
- **Disambiguation:** shows its choices first ("LoRA: Training an adapter, Applying an adapter, The adapter file").

A specialist value is found by search even when its list is under More.

## Checks

- **Unit tests:**
  - All selected builds a `cs` clause;
  - a role filter ANDs with its tool;
  - a disambiguation shows choices and sets nothing until one is picked;
  - "To rebuild" options match only builder answers;
  - legacy values never appear.
- **Playwright:** take the window at 1440 and the sheet at 390 on `/dev/kit/pages/vision-builds-table`. Read them beside `02-proposed-filters.jpg`.
