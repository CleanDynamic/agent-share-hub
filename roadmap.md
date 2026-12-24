# Roadmap

- [x] Apply TR-02 and TR-05 unchanged in order; verified byte-identical copies, no builds awaiting recount, the build timestamp trigger re-enabled, and the active Command tile type. Types refreshed.

- [x] Apply TR-06 and TR-09 unchanged in order; verified byte-identical copies, the active Text tile type, and both unplaced-marker safeguards in update_composed_draft. Types refreshed.

- [x] Apply the missing CN-00 prerequisite, then CN-09, CN-10 and CN-12 unchanged in separate transactions; verified byte-identical copies, access rules, triggers, live comment publication, signed-out reads and profile reuse RPC. Types refreshed; 29 focused tests passed.

- [x] Apply CM-01, CM-10, CM-11 still-open, and CM-11 runner-standing unchanged in separate transactions; verified four starting spaces use suntzu and create_post retains kind writes. Generated types refreshed.

- [x] TB-02: verified existing footer pages, closed presentation/test gaps, refreshed screenshots and handoff; review flags preserved. Wider audits remain incomplete/failing as documented.

- [x] TB-01 A: use actual Geist Serif 1.9.2 as approved; document ELSH-only variation and missing weight axis.
- [x] TB-01 B: desktop global bar and menus.
- [x] TB-01 C: frame footer with theme-matched beaver and review-gated links.
- [x] TB-01 D: Dusk default while preserving stored choices.
- [x] TB-01 E: omit zero reproduction signals.
- [x] TB-01 focused verification and handoff; wider checks incomplete/failing, documented in handoff.
- [x] Resolve pre-existing legal acceptance preview typing errors without changing behaviour.

- [ ] Preview "nothing loading" — confirmed app renders in sandbox; feed empty because preview session is signed out. Pending user confirmation of symptom.
- [x] "Enable Supabase" — Lovable Cloud (Supabase) is already connected and healthy (auth + database reachable). No action needed.

- [x] Apply RT-03, RT-10 and RT-11 unchanged in order; verified byte-identical copies, schema, access settings and refreshed types.
- [x] Deploy unchanged parse-transcript and parse-lovable; both refuse signed-out calls with 401. Existing MCP discovery returns 200.
- [ ] Updated MCP deployment awaits app publication; direct deployment is not supported on this project.
