# `_shared/intake` — the intake reader substrate

Everything two intake readers had in common, extracted (NS-P20a) so that adding
a third is **writing a reader rather than rebuilding a pipeline**.

Nothing here is user-facing. It writes nothing, reads nothing, performs no I/O
and touches no Deno API — a string in, a proposal out — which is what lets every
piece of it be exercised without a running Supabase.

```
envelope.ts      the canonical proposal envelope. Types only
timestamps.ts    absolute / relative-against-exportedAt / bare-clock-dropped
inferred.ts      the inferred + inferred_reason pair
local-id.ts      local_id minting and post-sort renumbering
source-ref.ts    source_ref shaping
ordinals.ts      event ordinal assignment
reader.ts        the reader interface, outcomes, version and provenance tags
registry.ts      readers -> detect results -> a routed file
index.ts         the barrel
readers/         the registered readers: one adapter per parser function
parsers/         the parsers of parse-lovable and parse-transcript, which the readers adapt
```

### Why the parsers live here

Lovable bundles an edge function from its own folder and `_shared/`, and from
nowhere else. The Lovable and transcript readers used to import their parsers
from the `parse-lovable` and `parse-transcript` function folders, so `mcp`,
which bundles the readers, failed to deploy with "Module not found". EX-P16-fix
moved both parsers into `parsers/`, changing nothing but their import paths and
a one-line note saying so; the two functions import them from here, as the
readers do. **Nothing under
`_shared/` may import from a function's folder**, and
`src/test/edgeBundles.test.ts` fails if anything does.

---

## The reader interface

Verbatim from `reader.ts`:

```ts
interface IntakeReader<Format, Source, Kind> extends ReaderTag {
  id: string;
  label: string;
  version: string;
  provenance: SchemaProvenance[];

  detect(file: IntakeFile): Detection;
  parse(file: IntakeFile, options: ParseOptions): ReaderResult<Format, Source, Kind>;
}

interface IntakeFile  { text: string; name?: string | null }
interface Detection   { confidence: number; reason: string }
interface ParseOptions { session_id: string; source_hint?: string | null }

interface ReaderResult<Format, Source, Kind> {
  reader: ReaderTag;
  outcome: ReadOutcome;                       // "session" | "source_only" | "unrecognised"
  envelope: Envelope<Format, Source, Kind>;   // unchanged, field for field
}
```

`confidence` is bounded to `0..1`; build one with `detection(score, reason)`,
which clamps, so a reader cannot outbid the others by returning 99. `reason` is
one short line that ends up in front of a creator when routing surprises them,
so it says what was **seen** — `"4 messages carrying contentText and
timestampText"` — rather than restating the verdict.

`IntakeFile.name` is metadata. **Detection reads the content, never the
filename.** A creator drops what they have; working out what it is, is the
system's job. A `.json` extension proves nothing, and a file saved from a
browser often loses its extension entirely.

### The wrong-file signature

`ReadOutcome` has three values and the distinction between the last two is the
reason this interface exists rather than a boolean:

| outcome | means |
| --- | --- |
| `session` | A session was read. The envelope carries it. |
| `source_only` | **This is a source-code download, not a session export.** |
| `unrecognised` | Nothing in this file looks like anything this reader reads. |

`source_only` is not a decoration. Lovable has no native session export: its own
ZIP download and GitHub sync carry source code and none of the session, so the
creator who takes the obvious path lands there and needs to be told what
happened and what to do instead. Collapsing that into "unrecognised" turns a
five-word explanation into a shrug. `outcome` is returned **beside** the
envelope, not buried in a warning code, so the distinction survives to the
caller.

### Version and provenance

Every reader carries a `READER_VERSION` and a `SCHEMA_PROVENANCE`, and both ride
on every `ReaderResult`. None of the shapes these readers consume is a format
its vendor controls or documents, so *"we read the serialising source on this
date"* is the strongest honest claim available — and it is the claim that lets a
reader broken by a third-party tool changing its serialiser **identify itself**
instead of presenting as a generic import failure.

```ts
interface SchemaProvenance {
  format: string;             // a detected_format value, or a family name
  source: string;             // the serialising source, in words
  identifier: string | null;  // repo, commit or file — null when none was recorded
  read_on: string;            // YYYY-MM-DD
}
```

Never invent an `identifier`. `null` is the honest answer where nothing was
recorded, and the transcript reader's `null` is permanent: a pasted transcript
has no serialiser to pin.

Bump `version` when what a reader **does** changes — a new shape read, a rule
changed, a field filled differently. Not for a comment or a refactor whose
output is identical: the number exists to tell a stale proposal from a current
one.

---

## Registering a reader

Two steps, and the second one is a line.

1. Write `readers/<yours>.ts` exporting an `IntakeReader`, a `READER_VERSION`
   and a `SCHEMA_PROVENANCE`.
2. Import it in `readers/index.ts` and add it to `INTAKE_READERS`.

```ts
export const INTAKE_READERS = [lovableReader, yourReader, transcriptReader];
```

**Order matters.** Readers with a schema come first; `transcriptReader` is last
because it is the fallback — text is what is left when nothing else claims a
file. The sort is stable, so equal bids go to the earlier entry and the fallback
is never reached while a more specific reader has an equal claim.

There is no side-effecting self-registration by import, deliberately: a registry
you assemble by importing modules for their side effects has contents that
depend on import order, and this one breaks ties by position.

### Routing

```ts
const registry = intakeRegistry();
registry.detect(file);           // every reader's bid, best first, refusals included
registry.route(file);            // the winner, or null when nobody claimed it
registry.read(file, options);    // route and parse in one call
```

Every reader answers every file. A reader saying "not mine" says it with a
confidence and a reason rather than by throwing, which is what lets a caller
show a creator **why** their file went where it went. `route()` returning `null`
is an answer, not an error.

A tie is how this substrate says *undecidable* — the two current readers
deliberately bid equally (`0.15`) on valid JSON carrying no marker either
recognises. `route()` resolves it silently by registration order; a caller that
wants to notice compares the top two bids from `detect()`. The compose route
already asks the creator in exactly that case.

---

## The helpers, and why they are helpers

### `timestamps.ts` — the three rules

Moved verbatim from NS-P20. **Do not "improve" rule 3.**

| the source carries | `occurred_at` | `inferred` |
| --- | --- | --- |
| an absolute date (`2026-08-18T09:12:04Z`, `Aug 18, 2026, 9:12 AM`) | read as-is, UTC when no zone is named | `false` |
| a relative stamp (`2 days ago`) | resolved against the export's own `exportedAt` | **`true`** |
| a relative stamp and **no** `exportedAt` | `null` | `false` |
| a bare clock time (`9:12 AM`) | **`null` — dropped** | `false` |

`build_events.occurred_at` is `timestamptz`, so a value without a date is worse
than no value: it would anchor the event to a day the export never named. A
wrong date is worse than no date, and the ordering survives either way. Rule 3
looks like a bug and is not.

`readAnchor(raw)` turns an export's own `exportedAt` into the `Date` a relative
stamp resolves against, or `null`. A reader with no anchor honestly reads
relative stamps as no date rather than anchoring them to whenever the parse ran.

### `inferred.ts` — rule 2 of the two rules

> Anything inferred rather than read carries `inferred: true` and a short reason
> string. Anything read verbatim carries `inferred: false` and
> `inferred_reason: null`.

```ts
...verbatim()                 // read out of the source as it stands
...guessed("why this is a guess, in a sentence a creator can disagree with")
...mark(computed ? WHY : null)  // one condition decides it
```

**Spread these LAST** into a proposed item, where the two keys have always sat.
That is not cosmetic: the envelope is serialised to JSON and compared field by
field against the other reader's by a standing test, and key order is part of
what a diff sees.

### `source-ref.ts` — rule 1 of the two rules

> Every proposed item carries `source_ref` recording where it came from:
> `{ source, session_id, index }`, where `index` is the turn or message it was
> read out of, counted across **both** speakers from 1.

```ts
const ref = sourceRefFor("lovable", sessionId);
ref(message.index);
```

`source` is the reader's own discriminator and the only value in the whole
envelope a client could branch on. `intake.ts` types it as `string` and does
not branch on it; `build_nodes.source_ref` holds it as-is.

### `local-id.ts` and `ordinals.ts`

`local_id` is a handle within **one response** and nothing more — the client
maps it to a uuid on materialisation. `createLocalIdMinter()` mints
`node-1, node-2, …`; `renumberLocalIds(nodes)` renumbers in place after a sort,
which costs nothing precisely because the handle means nothing outside the
response.

`ordinal` is the event's position, `1..N`, and a **unique selection key** within
one proposal: the intake surface identifies the event a creator kept or dropped
by it. So it runs across every kind — a proposal holding prompt, deploy and
breakage events numbers them 1, 2, 3, not 1, 1, 1.

`source_ref.index` is a **different number** and the two are routinely unequal.
NS-P13's twentieth event has `ordinal` 20 and `index` 39.

---

## The envelope

`envelope.ts` holds the declarations NS-P13 wrote, moved here so there is one
source of truth rather than two agreeing copies. Both parsers still export every
name from their own paths, narrowed to their own literals.

Three fields are parameterised, because they are the three that are supposed to
vary per reader: `source_ref.source`, `detected_format`, and event `kind`. Every
parameter defaults to `string`, so a caller that does not care reads the
envelope with no type arguments — `src/lib/build/intake.ts` does not care, and
was not touched.

**Do not redefine these types in a reader.** Import them, narrow them, re-export
them if a path has to keep resolving. A third declaration is how a contract
becomes a suggestion.

---

## Still duplicated

Recorded rather than fixed, because NS-P20a was not allowed to edit
`parse-transcript/parse.ts`, which is `parsers/transcript.ts` since EX-P16-fix:

- **Fence handling.** `fenceMask`, `extractFences`, the language alias table and
  `excerpt` exist in both parsers. They are module-private in parse-transcript
  (`function`, not `export function`), so lifting them means editing that file.
  Whichever prompt may do so should move them here.
- **Transcript detection.** The transcript reader's `detect` runs the whole
  parser to reach `summary.detected_format`, because the split is private too.
  Correct, and twice the work it needs to be.
- **The client's routing copy.** `src/lib/build/lovable.ts` decides between the
  two functions with its own mirror of the Lovable detection. This registry
  exists to replace it; replacing it is a UI change and was out of scope here.

---

## Bundles and session logs (MC-11)

- **`bundle.ts`.** A `SourceBundle` is named entries (bytes, media type, our own
  SHA-256), the entries selected to be read, and how it was got (method,
  exported at, producer version). A raw send may carry one as an
  `openbuilds-bundle` v1 document; `readBundleDocument` unpacks it, bounded
  (`MAX_BUNDLE_ENTRIES`, `MAX_BUNDLE_BYTES`, `MAX_ENTRY_DEPTH`, plain relative
  names, no duplicates), before any reader runs. Anything else is a one-entry
  bundle. A reader finds a companion with `entryNamed` and nowhere else: a path
  written inside a record is never opened.
- **`IntakeFile.bundle`.** `text` is still the selected entry's text, so a
  reader that never asks reads what it read before. `bundleOf(file)` and
  `fileOfBundle(bundle)` go between the two.
- **`bundle-redact.ts`.** `prepareSend` is what `finish_import` runs on the
  assembled send: unpack, then remove secrets from every entry on decoded
  values (`_shared/redact/structured.ts`), keys and ids kept.
- **`ReaderResult.reading`.** `known_losses` (codes and counts), and separate
  lines for recognition, missing references and grouping doubts, in the
  reader's own words. The 0 to 1 confidence stays for routing only.
- **`readers/claude-code.ts` and `readers/codex.ts`**, registered before the
  transcript fallback. Both place what they read by the tile rule through
  `readers/pieces.ts`: a step per message the person sent; commands, plans and
  code inside it. `holdUnregistered` keeps `command` and `text` nodes out of a
  proposal until the node registry holds them.

---

## More readers (MC-12)

- **`readers/chatgpt.ts`.** ChatGPT's account export. Conversations are found by
  content in every bundle entry, so numbered files are read whatever they are
  called. The session is the path walked back from `current_node` by `parent`
  and reversed; `children` is never read; a missing pointer, a cycle or a path
  past `MAX_DEPTH` stops the walk, counted. Every other leaf is a branch
  (`envelope.branches`: an edit, a regeneration, or an alternative when no
  `current_node` is marked and the latest leaf was read, inferred). Attachments
  are items, with a hash only when the bundle holds their bytes.
- **`readers/gemini-cli.ts`.** `reduceGeminiSession` applies a session file's
  operations exactly as gemini-cli v0.64.0's loader does: messages by id,
  `$set` (a `messages` array is a checkpoint), `$patch` (`id`, `updates`,
  `removeIds`, `orderIds`), `$rewindTo`. What a rewind removed is a branch;
  every operation is listed in `envelope.source_history` (ids and names, no
  text); `summary` and `memoryScratchpad` are never prompts.
- **`readers/notebook.ts`, `readers/n8n.ts`, `readers/comfyui.ts`.** Sources that
  are not conversations. Each returns **`source_only` with what it filled**:
  a notebook's code cells as code prompts with their outputs inside them; an
  n8n or ComfyUI graph as a File (`document`) with the tile rule's `workflow`,
  on the session (Producing step not recorded). `readers/source-pieces.ts`
  holds what they share: `scrubCredentials` (credential values, tokens and
  authentication headers removed and counted, keys and shape kept), the File,
  and the envelope with no turns.

`source_only` now has two readings, told apart by `filledSource(result)` in
`reader.ts`: a source-code download fills nothing and is still refused as the
wrong file; a source that filled pieces is kept, and `finish_import` marks its
proposal `read_as: "source_only"` (`readAs`).
