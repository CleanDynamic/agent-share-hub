# MC-15: the old send path's tests, moved onto MC-02

Before MC-15 removed the pre-MC-02 begin, append and finish code, 72 tests in `supabase/functions/mcp/index.test.ts` ran on it (found by running the file from `83af900` against the code without it: 75 failed, less the 2 that fail on main and 1 that fails only because the copy had another file name). 69 now run against `Pipe`, an in-memory MC-02 in the same file; 3 are dropped on purpose because MC-02 does the thing they covered differently, and each says where that is proved instead. One more test ("EX-P13: an import that never stored a chunk costs no storage round trip") did not depend on the old path but was rewritten with its neighbours.

The file had 172 tests and has 169. The whole `mcp` folder had 326 passing and has 323 (the same 2 fail on main).

## Dropped

- **begin_import survives losing the race to the unique fingerprint index.** MC-02 looks up the fingerprint and opens the import in one transaction under an advisory lock (`import_begin`), so there is no race for the tool to survive. The lock is in `20261225120000_mc02_imports_that_hold.sql` (`import_begin`); `supabase/tests/mc02-imports.sql` proves the reuse ("the same live fingerprint is the same import").
- **append_chunk counts a replaced slot once when checking the ceiling.** MC-02 never replaces a recorded slot (different bytes are a conflict), so there is no replaced slot to count; `import_append` checks the ceiling in the database, proved in `supabase/tests/mc02-imports.sql` (BGTOT).
- **finish_import treats losing the race to the content-hash index as a duplicate, not an error.** MC-02 decides a duplicate inside import_complete's transaction, under a per-builder advisory lock, so the race the old path lost cannot happen; `supabase/tests/mc02-imports.sql` proves the duplicate ("the same text again is a duplicate").

## Moved (69, plus the one above)

Where a test was renamed or now asserts something different, the note says how.

- begin_import opens an import for the caller and returns the handle and ceilings
- begin_import maps a client outside the six the CHECK admits to unknown
- UI-P43: begin_import stores the model as sent, trimmed, and null when omitted or blank
- begin_import returns the existing live import for the same fingerprint, and says so
- begin_import refuses a target that is not the caller's draft, and creates nothing
- begin_import refuses a published target, and creates nothing
- begin_import records a draft target and reports it
- begin_import never lets a database message reach the caller
- append_chunk rejects a total over the ceiling with the table's wording, and stores nothing
- append_chunk stores the chunk at {user_id}/{import_id}/{seq}.txt with upsert on
- append_chunk recounts from the bucket and writes the counts to the row — renamed: "append_chunk takes its counts from the manifest the database keeps, and writes none itself"
- append_chunk retried with the same seq lands in the same slot and counts once — renamed: "... with the same seq and the same bytes ..."; on MC-02 different bytes in the same slot are a conflict, which pipe.test.ts proves ("the same chunk again is success and counts nothing; different bytes are a conflict")
- append_chunk on an import the caller cannot see is 'not found', not a database error
- append_chunk refuses an import that is no longer open
- append_chunk reports a failed upload in the table's shape, with no internal detail
- finish_import assembles in numeric order, redacts, hashes, parses, parks the envelope and clears the chunks
- finish_import refuses a partial import with the table's wording and returns the row to open — renamed: "... and leaves it taking chunks" (MC-02's seal leaves it waiting_for_chunks, not open)
- finish_import words a single missing chunk in the singular
- finish_import refuses more chunks than were declared, and returns the row to open — renamed: "... and leaves it taking chunks"
- finish_import enforces the total ceiling on the assembled text, and fails the import with the table's wording
- finish_import marks a conversation already waiting as a duplicate, names the twin, and clears its chunks — the twin lookup query is gone: import_complete finds the twin by hash in its own transaction
- finish_import warns plainly when characters or turns arrive more than 5% short of what was declared
- finish_import names the target draft's title when one was set
- finish_import on an import already parsed repeats the summary and changes nothing
- finish_import refuses an import it cannot see, one being assembled, and one that is closed
- finish_import never leaves the row at assembling: a thrown error sets failed with no internal detail — renamed: "finish_import never leaves the import held: a thrown error makes it failed_retryable, with no internal detail" (MC-02 lets the next finish retry instead of failing the import; an unreadable chunk is asked for again, as pipe.test.ts proves)
- finish_import fails a source-code download with the unparseable wording, recording the reader that said so
- finish_import fails an empty import as unrecognised rather than parking nothing
- a hostile line inside the conversation is stored as text and acted on by nothing
- finish_import reports when the chunk objects could not be removed, and still parks the proposal
- finish_import on a 400,000-character import: measured, not assumed
- EX-P10: begin_import refuses a target_build_id that belongs to another account, and creates nothing — the creator_id check is import_begin's (proved in supabase/tests/mc02-imports.sql); the test asserts the target reaches it and nothing opens
- EX-P10: begin_import refuses the caller's own published build, and creates nothing
- EX-P10: begin_import accepts the caller's own draft and opens the import against it
- EX-P11: finish_import parks an undecidable import, records the uncertain reason, and says the structure may be rougher
- EX-P11: a confident import carries no uncertain reason and no rougher-structure sentence
- EX-P11: finish_import fails a source-code download with the contract's wording, and does not fall back to the transcript reader
- EX-P11: a replayed uncertain import repeats the caveat rather than losing it
- EX-P13: begin_import expires the caller's overdue imports before the insert the ceiling counts — renamed: "... before the import the ceiling counts is opened"
- EX-P13: the sweep only touches the caller's own rows, only live ones, only past expires_at
- EX-P13: the sweep bins the chunk objects of the imports it expired
- EX-P13: an import that never stored a chunk costs no storage round trip
- EX-P13: a sweep that fails never fails the open
- EX-P13: a storage failure during the sweep never fails the open either
- EX-P13: the object sweep is bounded, so a long backlog cannot stall one open
- EX-P13: a ceiling refusal reaches the caller as the trigger wrote it, word for word
- EX-P13: the open-imports refusal is passed through the same way
- EX-P13: a ceiling refusal never fails silently and never half-writes
- EX-P13: only SQLSTATE BGCAP is passed through; every other database error is still generic
- EX-P13: a ceiling error carrying no message falls back to the generic wording
- EX-P15: begin_import keeps a hostile source_hint and fingerprint as data and says neither back
- EX-P15: append_chunk stores the hostile conversation verbatim and acknowledges it in numbers — stored size is now the fixture with secrets removed: MC-02 removes secrets before a chunk is kept
- EX-P15: finish_import parks the hostile conversation and replies with counts, a reason and an address
- EX-P15: every way finish_import can refuse a hostile import says nothing of it — the "unreadable" case is now "stopped partway": on MC-02 an unreadable chunk is asked for again (the "missing" case), and a finish that fails part way is retryable
- EX-P15: an uncertain routing of hostile JSON quotes the readers, never the file
- EX-P15: the two routing reasons that used to quote the file no longer reach the reply
- EX-P16: one chunk sent and three declared is refused, left open for the resend, and reported as a warning with no text in it — renamed: "... left taking chunks for the resend ..."; it now also covers an unreadable chunk, which MC-02 asks for again
- EX-P16: every way finish_import can end in failed is reported, with the import, the user, the reader, where it stopped and the counts — "a chunk that cannot be read" moved to the refused test (MC-02 asks for it again); "a database error while parking" is now retryable, not failed, and asserted as such
- EX-P16: an import left stuck in assembling is reported as stuck, and the database's message stays out — renamed: "EX-P16: a finish that cannot even settle is reported as interrupted, ..." (MC-02 has no assembling state to be stuck in; the lease lapses)
- EX-P16: a finish that parks, repeats or finds a duplicate is logged with its timings and reported to no one
- EX-P16: a finish that changes nothing is logged as rejected, says why, and is reported to no one — busy and closed are found by the seal, so failed_at is "claiming"
- EX-P16: a tool that throws is reported by its class, and its caller gets generic wording, not the thrown message
- EX-P16: the caller's trace context rides on the report; tracestate and baggage are counted, never forwarded
- EX-P16: across every exit, the hostile fixture and the key reach neither the monitor nor the console
- MC-03: a replayed finish says the stored facts again; an import from before them says none
- MC-03: begin_import takes source_kind and declared_coverage, stores them packed, and says them back
- MC-03: finish_import (before MC-02's functions) stores the facts beside the envelope and gives the reader the plain hint — renamed: "MC-03: finish_import stores the facts beside the envelope and gives the reader the plain hint"
- MC-03: finish_import reads the facts by JSON path, never the envelope
- MC-03: nothing the connector says to a model asks for the whole conversation or for chat history
- SW-04: two files sent with one message land as one group: items of that message's prompt, not messages of their own
