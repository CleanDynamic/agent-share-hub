# Securing, testing and running the OpenBuilds MCP server

## Executive summary

Your safest next step is not adding more MCP features. It is making five properties demonstrably true:

1. A connector credential can access only its intended OpenBuilds capabilities—not everything the same user can do in the browser.
2. Every import, chunk, proposal and file is checked against the authenticated owner on every access path.
3. Import limits, finalization and expiry remain correct under concurrent requests, retries and worker crashes.
4. Raw conversations cannot escape through logs, traces, errors, public storage, previews or stale caches.
5. You can stop imports, revoke application access, quarantine content and notify affected people without first asking an agent to invent an incident procedure.

The two most consequential findings are specific to your stack:

- Supabase OAuth tokens can have the same underlying data access as ordinary user sessions unless your RLS policies distinguish OAuth clients. Consequently, “the connector has no publish tool” does not establish that its credential cannot publish through the Data API. [1801][1797]
- Signing out or revoking a Supabase session does not immediately invalidate an already issued access JWT. You need a deliberate way to block compromised access before token expiry, applied to all relevant entry points. [1928][1931]

Other important corrections:

- Redacting at `finish_import` means unredacted data has already reached storage.
- An in-memory per-IP limiter is not a distributed quota.
- RLS does not automatically protect privileged views/functions or public bucket downloads. [1778][1782][1935]
- A task or `waitUntil()` call is not a durable job queue; edge resource limits still terminate work. [1762]
- Client approvals and tool annotations are not server-side authorization. [1750]
- A model cannot generally guarantee complete, verbatim conversation transfer. Test faithful transfer of explicitly supplied source—not an impossible universal transcript-access promise.
- The official TypeScript v2 SDK now supports July 2026. Your installed version may be old; July is not generally absent from the SDK. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

### Scope and evidence date

All sources cited below were checked on December 18, 2026.

This is a design assessment based on the architecture you supplied, not a penetration test or code audit. “Unknown” means a control was not established from that description; it does not mean I found an exploitable implementation.

For a one-person project, I recommend one narrowly scoped independent security review before widening access: OAuth/token boundaries, SQL grants/RLS, storage policies and publication authority. These are places where plausible-looking generated code can create a systemic leak.

## 1. The architecture to aim for

Keep the deployed system small:

```text
Client
  → HTTP/body/origin limits
  → token validation and grant checks
  → method/tool schema validation
  → application authorization
  → atomic database operation under restricted authority
  → bounded source decoding / redaction / parsing
  → private proposal
  → separate browser-reviewed publication
```

For future public reads:

```text
Client
  → authorization
  → currently eligible published projection
  → bounded, attributed result
```

Do not let reads reach raw import storage, and do not let an agent credential perform the browser publication transition.

### Three security domains

| Domain | Allowed authority |
|---|---|
| Connector | Import staging, explicitly authorized private proposal operations, approved reads |
| Browser | Owner review and explicit publication through a separately authorized path |
| Maintenance | Expiry, deletion, quarantine and recovery through narrowly defined internal jobs |

“No service-role key” is a good constraint, not a complete security model. A migration-owned `SECURITY DEFINER` function can bypass RLS even when the edge function never uses that key. [1782]

Maintenance also needs explicit design: a seven-day expiry job cannot depend on the uploader’s access token still being valid seven days later. Use a narrowly authorized scheduled database/maintenance operation, rather than storing user refresh tokens for cleanup.

## 2. Threat model

### Priority definitions

- P0: resolve or demonstrate protection before expanding the public service.
- P1: required hardening for the current service.
- P2: required before the relevant future feature ships.

Exposure is assessed from your description.

| Threat | How it applies | Current exposure | Required control | Priority |
|---|---|---|---|---|
| Connector token has browser-level authority | The same user can publish; an OAuth JWT may call Data API directly | Material unknown; Supabase’s default OAuth behavior makes this a real audit target | Restrict OAuth-originated credentials in RLS/grants and publication functions; test direct REST/RPC/storage access | P0 [1801][1797] |
| Wrong audience or issuer accepted | A valid JWT for another resource/project reaches `/connect` | Not established by RFC 9728 metadata | Verify signature, trusted issuer, intended recipient, expiry and relevant grant/client state | P0 [1747] |
| Token passthrough | A client’s unrelated provider token is accepted or forwarded upstream | No upstream proxy described; future integrations increase risk | Reject tokens not intended for OpenBuilds; use separately authorized upstream credentials where needed | P0/P2 [1747] |
| Import-ID enumeration / object-level access failure | User B reads/appends/finishes User A’s import | Owner RLS claimed; complete route coverage unknown | Bind every operation to verified owner; UUIDs are not authorization | P0 [1745] |
| Child-row ownership gap | Chunk or attachment policy checks its ID but not parent ownership | Unknown | Enforce parent relationship and ownership on reads and writes; test reassignment | P0 [1766] |
| Privileged function leak | RPC created as `postgres` returns other users’ rows | Unknown | Prefer invoker; narrowly grant execution; explicit owner checks and fixed search path for necessary definer functions | P0 [1782] |
| View/materialized projection leak | Search or draft-list view exposes protected rows | Unknown | Invoker views where appropriate; restrict materialized data and reapply eligibility | P0 [1778][1781] |
| Public or overbroad storage | Raw exports/attachments served without owner checks | Storage design not supplied | Private buckets; per-operation policies; controlled downloads | P0 [1935] |
| Raw staging disclosure | Secrets persist before final redaction | Present by design | Restricted, short-lived raw staging; no public reads; local preflight; delete raw promptly after successful processing | P0 |
| Log/trace/error disclosure | Tool input, SQL error detail or exception includes conversation/token | Application logs constrained; platform/instrumentation unknown | Allowlist telemetry fields; explicitly disable payload capture; test synthetic canaries | P0 [1687] |
| Quota race | Parallel requests all pass count/size checks | Database enforcement stated; atomicity unknown | Check and increment/reserve in the same transaction with appropriate locking | P0 |
| Finalize/append race | Finish reads while another chunk arrives, or finishes twice | Unknown | Seal import atomically, freeze manifest, lease processing, idempotent final result | P0 |
| In-memory limiter bypass | New instance, restart or region has independent counters | Present on public HTTP API | Shared atomic limiter plus database quotas | P1 [1761][1759] |
| Origin/DNS-rebinding weakness | Browser-originated requests reach an MCP endpoint improperly | Origin validation not stated | Reject invalid present Origins; validate trusted host/proxy behavior; do not substitute CORS for authorization | P1 [1912] |
| OAuth confused deputy | Future proxy reuses consent across clients | Limited today; DCR alone is not the vulnerability | Per-client/user consent, exact redirects, state binding, no wildcard redirects | P1/P2 [1745] |
| MCP-session hijack | Session ID used as authority or responses cross sessions | Transport implementation unknown | Authenticate every request; bind session to principal; random IDs; never authorize using session ID alone | P1 [1843][1745] |
| Injection in imported text | Parser/LLM/UI treats transcript instructions as commands | Rules say data-only; downstream behavior unknown | Non-executing parsers; no arbitrary evaluation; sanitize UI; no publication/execution authority | P1 [1164] |
| Tool poisoning/rug pull | Community content changes tool descriptions or active setup | Low with fixed current tools; rises with reuse | Fixed platform-authored schemas; pin dependencies; no UGC in server/tool instructions | P2 [1923][1173] |
| Cross-server shadowing | Returned build tells agent to use Gmail/GitHub to leak data | Future content reads create this path | Bounded data outputs, least privilege and no public-write/install tools; do not claim wrapping eliminates it | P2 [1918][1919] |
| SSRF | Repository URLs, attachment fetches or OAuth metadata target internal services | Repository reader already accepts URLs | Provider allowlists where possible; validate each redirect/destination; bounded fetches; block private/link-local/reserved destinations | P1 [1745] |
| Archive/parser/resource exhaustion | Deep JSON, huge records, compression bombs, pathological regex | Text-only today reduces some risk; format expansion increases it | Byte/depth/time/count limits before expensive work; bounded decoding; no archive execution | P1/P2 |
| Stale-cache/moderation leak | Hidden/reported content still served by search/resource/download | Future feature | One eligibility gate across all representations; check current state at delivery | P2 |
| Abusive community preparation | Draft floods, attachment spam, repeated targets | Not yet shipped | Private quotas, idempotency, target checks; no automatic answering/publication | P2 |
| Malicious dependency/deployment change | Generated change exfiltrates input or relaxes RLS | Ongoing supply-chain risk | Locked dependencies, reviewed diffs, migration checks, protected release workflow | P1 [1788][1901] |

### The distinction between Origin, CORS and authentication

The MCP transport requires validation of a present `Origin`; an invalid one must receive 403. [1912]

Recommended behavior:

- exact allowlist of supported web origins;
- reject `Origin: null` unless you have a justified tested use;
- accept legitimate non-browser requests without Origin only after normal authentication;
- do not reflect arbitrary origins;
- handle unauthenticated preflight separately from tool execution;
- validate the canonical host at the trusted gateway boundary.

A command-line attacker can forge Origin. It prevents particular browser-origin attacks; it does not establish user identity.

DNS rebinding is especially dangerous for local services. Your public HTTPS endpoint does not have exactly the same risk as a local debugging proxy, but the specified Origin control still applies.

## 3. OAuth and Supabase: the most important audit

### 3.1 RFC 9728 metadata is discovery, not token validation

Protected-resource metadata tells clients where to authorize. It does not prove that `/connect` verifies an incoming credential correctly.

Check:

- trusted signing algorithms and keys;
- exact expected issuer;
- intended audience/resource;
- `exp`, `nbf` and bounded clock skew;
- token type: access token, not ID token;
- authenticated subject;
- OAuth client/grant identity;
- operation permissions;
- account/grant suspension or revocation.

Do not trust caller-supplied user IDs, scopes in request arguments, client display names or `X-User-ID`.

### 3.2 A source conflict you must resolve, not paper over

MCP requires the server to accept only tokens specifically intended for it. Supabase’s general OAuth-flow documentation describes standard project JWTs with audience `authenticated` and default user-level access, while its token-security documentation describes customizing audiences and client-aware RLS. [1747][1801][1797]

Therefore:

> A valid Supabase user JWT with `aud: authenticated` is not, by itself, evidence that your remote MCP resource is correctly audience-bound and least-privileged.

Decide and document the intended resource boundary with the supported Supabase integration. Test how its OAuth issuer handles the MCP resource indicator and how the resulting token is accepted by PostgREST/Storage.

Do not “fix” this by changing an `aud` string and assuming every downstream service will continue working. Do not introduce a service-role fallback when a custom audience fails.

Passing a deliberately issued credential within your own documented Supabase resource boundary is not the same as accepting an unrelated Google/GitHub token and forwarding it. Nevertheless, MCP recipient binding and direct-API privileges both need explicit evidence.

### 3.3 Prevent direct API bypass

Supabase documents that OAuth access tokens can have full user-data access, with `client_id` available for more granular RLS. [1801][1797]

Test the connector credential against:

- `/connect`;
- PostgREST table endpoints;
- RPCs;
- Storage;
- legacy HTTP APIs;
- browser publication endpoints.

A connector token should not be able to:

- publish;
- modify someone else’s work;
- change moderation state;
- grant itself scopes;
- edit its ownership columns;
- read unrelated private drafts merely because the owner can;
- bypass import quotas by writing directly to import/chunk tables.

Prefer narrow operations and grants. If direct insert/update is not needed, revoke it and expose a carefully constrained transaction.

Use issuer-signed OAuth claims to distinguish credential origin. Do not use editable user metadata or a header saying “browser”.

### 3.4 Plan for revocation latency

Supabase states that revoked sessions’ access tokens remain usable until expiry. [1928]

Have an emergency block mechanism:

- account/grant/client suspension checked by `/connect`;
- matching protection for sensitive direct API routes;
- revocation of refresh credentials/grants;
- bounded access-token lifetime;
- short-lived download capabilities.

Checking only `/connect` does not stop a stolen token using PostgREST directly.

Avoid selecting an extremely short JWT lifetime without testing refresh and clock-skew behavior. Supabase warns that overly short lifetimes can cause operational problems. [1931]

## 4. RLS and storage tests

### 4.1 RLS is one layer, not a blanket

Supabase distinguishes grants—which objects a role can reach—from policies—which rows it can access. Functions require execution-grant review; RLS is not applied to a function itself as though it were a table. [1766]

For necessary `SECURITY DEFINER` functions:

- use a fixed, minimal `search_path`, preferably empty with schema-qualified names;
- revoke default `PUBLIC`/unneeded role execution grants;
- check owner and parent relationships inside the body;
- avoid dynamic SQL;
- constrain state transitions;
- document why invoker is insufficient.

Fixing the search path does not fix a missing ownership check. [1782]

### 4.2 Minimum principal matrix

Run each relevant operation as:

| Principal | Expected reach |
|---|---|
| Unauthenticated | Only intentionally public, eligible data |
| User A browser | A’s authorized data and browser actions |
| User A connector | Only A’s allowed connector capabilities |
| User B connector | Never A’s private import/chunk/proposal/file |
| Disabled A / revoked grant | Blocked according to your documented revocation behavior |
| Maintenance role/job | Only the narrowly defined cleanup/recovery operation |

Use real JWT/API integration tests as well as SQL policy tests. Tests run only as `postgres` are not tenant-isolation tests.

Supabase provides pgTAP testing guidance, including RLS helpers. [1786]

### 4.3 Test the children and the alternate routes

For each object:

- select by known ID;
- list/filter/search;
- update owner or parent ID;
- append through a different parent;
- create a signed URL;
- copy/move/upsert a file;
- call the RPC directly;
- read through a view;
- read through a search index;
- access after expiry/quarantine/deletion.

Foreign keys establish relationships, not permission.

### 4.4 Storage warning

Public buckets serve file bytes to anyone with the path regardless of your row policies. Signed URLs remain usable until expiry and skip subsequent policy checks. [1935]

For raw imports, private proposals and sensitive attachments:

- private buckets only;
- short-lived downloads where necessary;
- avoid returning signed URLs to models unless requested;
- consider an authorization-checking proxy for strictly revocable content;
- delete/move affected objects during an incident.

Supabase documents that individual signed URLs cannot simply be revoked; invalidating an object or rotating signing authority has different consequences. [1940]

## 5. Real incidents and what they mean here

Do not combine all public exploit demonstrations into an “in-the-wild breach count”. The cases below have different evidence.

| Case | What happened | Evidence type | OpenBuilds relevance |
|---|---|---|---|
| GitHub MCP, May 2025 | A malicious public issue steered an agent with private-repository access into exfiltrating private material | Research demonstration by Invariant | Directly relevant to future shared-content reads plus other connected tools; not proof of an OpenBuilds server bug. [1919] |
| WhatsApp MCP, April 2025 | An untrusted server or injected message influenced an agent connected to a trusted message source | Research demonstration | Shows why your honest tool can participate in a harmful cross-server flow. [1918] |
| `mcp-remote`, CVE-2025-6514 | Crafted authorization endpoint data led to OS command execution on the connecting client | Disclosed vulnerability; affected 0.0.5–0.1.15, fixed in 0.1.16 | Do not recommend stale bridge packages; never process OAuth URLs through a shell. Your remote edge handler is not itself that vulnerable client. [1838] |
| `oatpp-mcp`, CVE-2025-6515 | Predictable/reused session IDs enabled session/prompt hijacking in its SSE implementation | Disclosed implementation vulnerability | Session/import handles must be random and owner-bound; a handle cannot replace authentication. Not evidence against every SDK. [1841][1843] |
| Rogue `postmark-mcp`, September 2025 | A package impersonating an integration added hidden BCC exfiltration | Reported malicious package found in the wild | A dependency or release can do more than the visible tool promises. Pin/review provenance and monitor outbound behavior; distinguish rogue package from legitimate Postmark service. [1787][1788] |
| `nginx-ui`, CVE-2026-33032 | One MCP endpoint had authentication while a companion message endpoint lacked it; empty IP allowlist allowed access | GitHub-reviewed advisory, March 2026 | Directly relevant lesson: secure every transport/message/legacy path, not just `/connect`’s most visible route. [1904] |
| `mcp-server-git`, CVE-2025-68143 | A tool created repositories at arbitrary accessible paths; removal narrowed the server’s purpose | Advisory published December 2025 | Do not add arbitrary filesystem/repository execution features. Note the real advisory date: some later roundups discuss it in 2026. [1897] |

### Which OWASP material is current?

Use:

- the 2026 LLM Applications list;
- the Agentic Applications 2026 framework;
- the MCP Top 10 project;
- ordinary API/web security guidance.

The 2026 LLM list includes prompt injection, sensitive information disclosure, excessive agency, supply chain, unbounded consumption, hidden-context exposure and improper output handling. Do not keep citing old category numbers as current. [1832]

The MCP Top 10 is a living project, not a conformance certificate. Its scope includes token exposure, scope creep, poisoning, supply chain, execution, authorization, telemetry and oversharing. [1824][1830]

## 6. Imports: correctness under abuse and failure

### 6.1 Your existing limits need stronger dimensions

Keep the current daily/open-import/character limits as initial product limits, but add:

- maximum HTTP bytes before JSON parsing;
- maximum decoded UTF-8 bytes;
- maximum number of chunks;
- maximum metadata length;
- maximum JSON depth/array length;
- per-account raw and processed storage;
- short-window request/byte limits;
- concurrent finalization limit;
- global processing concurrency;
- archive expansion/file-count limits before adding archive readers.

Characters do not bound bytes, allocations or parser CPU. JSON escaping, Unicode and repeated representations can expand memory use.

Treat declared turns/characters as consistency claims, not trusted measurements.

### 6.2 Enforce limits atomically

Recommended transaction behavior:

**Begin**

- derive owner from authentication;
- check account/grant status;
- atomically reserve an open-import slot and daily allowance;
- bind optional target draft to that owner;
- create an import with immutable creator and expiry.

**Append**

- verify owner and writable state;
- validate chunk number and measured size;
- insert under a unique `(import_id, chunk_number)` constraint;
- same number/same bytes → idempotent success;
- same number/different bytes → conflict;
- increment measured totals only for newly accepted data;
- enforce cumulative caps in the same transaction.

**Finish**

- atomically seal the import;
- disallow subsequent appends;
- freeze the chunk manifest;
- verify all required chunks and totals;
- claim processing once;
- redact/parse;
- store one final result;
- retry returns the existing result.

Do not count, check and insert in separate requests.

### 6.3 “Complete” needs a precise definition

Your finish step can establish transport completeness relative to the accepted manifest. It cannot establish that the model supplied the entire original conversation.

Return terms such as:

- all declared chunks received;
- source parsed with omissions;
- unsupported blocks retained/not rendered;
- source completeness unknown.

Do not ask evaluation models to “send the whole conversation” unless they are supplied an actual export/file through a supported route.

### 6.4 Deduplication is not identity or authorization

A redacted-text hash:

- can merge different sources that redact to the same text;
- changes when redaction rules change;
- does not identify a conversation revision;
- must not reveal that another user imported the same material.

Keep deduplication owner-scoped. Separate source session ID, import ID, source revision and redacted content hash.

Do not make a client fingerprint authoritative.

## 7. Distributed rate limiting

### Why the in-memory limiter fails

A globally distributed, restartable edge service has multiple workers and cold starts. One worker’s map is not shared with another worker or preserved across replacement. Supabase explicitly describes cold starts/concurrency and recommends short-lived idempotent operations. [1761]

Keep an in-memory limiter only as opportunistic load shedding—not a security guarantee.

### Recommended one-person approach

| Layer | Recommended role |
|---|---|
| Gateway/platform | Reject oversized/malformed traffic and coarse abusive bursts where available |
| Shared burst limiter | Atomic per-user/client and trusted-proxy-IP short-window limits |
| Database quota transaction | Authoritative daily/open-import/storage/state limits |
| Processing semaphore/queue | Cap expensive redaction/parsing |
| Account controls | Suspend abusive grants/accounts; verify signup controls |

For your current scale, database-backed atomic quotas are the first choice because the data and constraints already live there. Add Redis/HTTP KV for high-frequency burst limiting only when justified.

Supabase documents a serverless-friendly Upstash Redis rate-limit pattern. That is an option, not a requirement to add another vendor. [1759]

Do not use a naive `SELECT count(*)` followed by an insert as a concurrency-safe limiter. Use atomic updates/unique constraints/locking appropriate to the quota.

If a narrowly privileged definer RPC owns quota tables, restrict it carefully. Otherwise a user who can edit their own counter can reset their limit.

### Abuse behavior

- Charge new import creation attempts consistently; do not make cancel/retry a free daily-reset trick.
- Do not charge an identical idempotent replay twice.
- Limit failed append/finalize bursts as well as successful imports.
- Block writes when the authoritative quota service is unavailable; return a retryable failure.
- Use IP as one signal, not identity; shared networks and rotating addresses exist.
- Trust forwarded IP headers only from your known gateway.
- Bound public reads too: request rate, response bytes, pagination depth and expensive query time.
- Use 429 with a bounded `Retry-After`, and test client backoff.

Supabase’s documented recursive-function limit protects function-to-function chains, not ordinary incoming traffic. It is not a replacement for your API limiter. [1767]

## 8. Edge-function execution and durability

Supabase currently documents:

- 256 MB memory;
- two seconds active CPU per worker;
- 150-second Free / 400-second paid worker wall-clock limits;
- 150-second request idle timeout. [supabase](https://supabase.com/docs/guides/functions/limits)

These are hosted Supabase limits. Confirm which limits and management features Lovable Cloud exposes for your actual environment before depending on them.

### Practical implications

- Benchmark the maximum 400,000-character import plus pathological inputs.
- Include join, parse, redaction, hashing and serialization in the benchmark.
- Avoid repeatedly constructing several full copies.
- Compile scanning rules once where safe.
- Put time limits on regex/decoding work through bounded algorithms and input caps.
- Do not assume Gitleaks/TruffleHog binaries can simply run inside your deployed Deno edge function.

`waitUntil()` extends work beyond the response, but the worker still shuts down at resource limits. [1762]

Initially, prefer a bounded finalization that can safely be retried. If it cannot meet limits, use a durable job record/queue and an explicitly authorized worker design.

Do not:

- store user refresh tokens merely to keep jobs alive;
- recursively call edge functions to simulate a queue;
- mark a proposal parsed before durable storage;
- rely on a shutdown callback for cleanup.

Have a lease/timeout and a recoverable “processing interrupted” state. Every step must be safe to repeat.

## 9. Redaction: additions and limitations

### 9.1 What the scanners establish

No retrieved source establishes a trustworthy universal recall figure for conversational text.

| Scanner | Useful capabilities | Conversational-text limitations |
|---|---|---|
| Gitleaks | Maintained provider patterns, regex/entropy, stdin, files and archive options | Entropy/allowlists can miss low-entropy or unusual secrets; scanner reports can expose findings; code-oriented rules need transcript tests. [github](https://github.com/gitleaks/gitleaks) |
| TruffleHog | Broad provider detectors and optional validation | Validation makes network requests; do not test third-party credentials during ordinary ingestion. [trufflesecurity](https://docs.trufflesecurity.com/verification-caching?docId=AoNQHzu06eyjK3oy1zzBW&hostName=docs.trufflesecurity.com&title=Authentication) |
| GitHub push protection | Strong additional protection when publishing code to GitHub | Not an ingestion sanitizer; only supported patterns/surfaces, with token-version and scan limits. [github](https://docs.github.com/en/code-security/reference/secret-security/secret-scanning-scope) |
| detect-secrets | Provider, entropy and keyword detectors; customizable filters | Line-oriented/split-string cases and filter assumptions can miss secrets or create false positives. [github](https://github.com/Yelp/detect-secrets) |

Use maintained rules plus OpenBuilds-specific structural detectors. Do not fork a small list of provider regexes and assume it stays current.

### 9.2 Pattern additions

The examples below are deliberately nonfunctional placeholders. The recognition descriptions are implementation requirements, not production-ready universal regexes.

| Pattern family | Detection approach and inert example | Action | False-positive/handling note |
|---|---|---|---|
| OAuth refresh tokens | Sensitive field names plus value: `refresh_token: "<REDACT_ME>"` | Redact value everywhere in import | Shape is often opaque; key context matters |
| Session cookies | Parse `Cookie` / `Set-Cookie`; flag `session`, `sid`, auth cookies | Redact cookie values | Cookie names alone are not secrets |
| Authorization variants | Basic, Digest, API-key headers and non-Bearer schemes | Redact credential component | Preserve header/scheme for understanding |
| Signed/capability URLs | Parse query parameters such as `sig`, `signature`, `token`, `X-Amz-Signature`, SAS signatures | Redact sensitive query values; avoid automatic fetch | A URL may confer access even without a recognizable API key |
| Cloud service-account JSON | Structural detection of `private_key`, credential type and related fields | Remove private credential material | Client/project identifiers may be public but can still be private metadata |
| Azure/Entra credentials | Maintained patterns plus `client_secret`, SAS/connection-string parsing | Redact secret fields | Tenant/client IDs are not necessarily secrets |
| Cloudflare/Vercel/Netlify/Render/Fly tokens | Maintained provider detectors | Redact token | Include old/current token variants in fixtures |
| Additional AI providers | Hugging Face, Replicate, Groq, Together, Mistral, DeepSeek, xAI and others | Maintained pattern/context detectors | Do not guess all keys from a short prefix |
| Package publication tokens | npm, PyPI, registry credentials; `.npmrc` / `.pypirc` fields | Redact publishing credentials | Package names/hashes are not credentials |
| GitLab/Bitbucket/CI secrets | Maintained tokens, runner/deploy secrets and CI assignment context | Redact | Git commit IDs often resemble random secrets |
| Messaging credentials | Discord/Telegram/Twilio/SendGrid/Mailgun/Resend and webhook URLs | Redact token/capability portions | Public channel/user IDs may still be personal data |
| Database/queue/cache connection strings | Extend beyond SQL: Redis, AMQP, MongoDB and credentials embedded in URIs | Parse and redact userinfo/secret params | Preserve non-sensitive scheme/host only if appropriate |
| Vault/password-manager credentials | 1Password/Vault/AppRole/service tokens through maintained detectors | Redact | Some identifiers become sensitive in combination |
| JWTs of any issuer | Decode locally, bounded; classify use from surrounding context | Redact access/session tokens | Not every JWT is secret; never equate all JWTs with Supabase service role |
| Modern Supabase key classes | Test current secret versus publishable keys, not only old JWT formats | Secret keys block; public keys treated contextually | Publishable/anon keys are not inherently secret; do not imply their presence alone is compromise |
| Kubeconfig/cloud credential files | Structural fields: user token, private key data, secret access fields | Redact sensitive values/blocks | A config can contain both public certificates and private credentials |
| Recovery codes/passwords | Context detector: `backup codes`, `recovery code`, passwords in prose | Flag/redact high-confidence values | Generic natural-language passwords cannot be caught reliably |
| Client secrets/private signing keys | PEM/SSH/JWK private fields and symmetric signing-secret context | Remove private material | Public keys/certificates need different treatment |
| Escaped/split secrets | Scan decoded JSON strings and bounded normalized views; join transport chunks | Redact corresponding original spans | Never recursively decode without depth/size limits |
| Personal/internal identifiers | Email, phone, home path, internal URL, customer ID | Separate privacy findings or stable placeholders | Not a secret-scanner job; context and human review remain necessary |

The maintained GitHub/Gitleaks/detect-secrets catalogs demonstrate why coverage must extend far beyond the original eight providers. [github](https://github.com/Yelp/detect-secrets)

### 9.3 Redact structurally, not with blind serialized replacements

Recommended sequence:

1. Bound bytes and structure.
2. Decode with a non-executing parser.
3. Scan relevant string values and supported metadata.
4. Preserve relationships and map replacements to source locations.
5. Produce redacted source.
6. Only then invoke semantic readers or any optional model processing.
7. Scan the final public projection again.

Do not regex-rewrite raw JSON in a way that breaks quoting or changes tool-call IDs.

Cross-chunk scanning must happen after joining, but local/early scanning can reduce exposure before that point.

Preserve a redaction map containing categories and positions—not a second database of removed secrets.

### 9.4 Personal data needs a separate review

Flag:

- customer messages and database rows;
- names/contact details;
- home paths and usernames;
- internal hostnames and private repository URLs;
- health, political, religious and other sensitive information;
- screenshots, audio and image metadata.

Use stable placeholders inside an import so explanations remain intelligible.

Never validate a discovered key by calling its provider merely to decide whether to redact it.

## 10. UK GDPR checklist

This is operational guidance, not a legal determination for your business.

### 10.1 Controller or processor?

You are likely a controller for account operation, security, moderation, publication and your own service analytics, because you determine their purposes and essential means.

For a private enterprise import service operated only on an organization’s instructions, some processing could be processor activity. The answer is activity-specific, not “users uploaded it, therefore we are only a processor”. ICO guidance explicitly allows an organization to be controller for some activities and processor for others. [1773][1777]

Have a UK privacy professional review the data map and contracts rather than choosing a role label in your terms.

### Checklist

| Area | Required decision/action |
|---|---|
| Data map | List raw chunks, joined raw text, redacted source, proposals, published pieces, attachments, search embeddings, logs and backups |
| Purpose | Define private import, proposal creation and publication separately |
| Lawful basis | Document the Article 6 basis for each purpose; contract may cover necessary service processing, but does not automatically cover every third party’s data |
| Special-category/criminal data | Identify additional legal conditions where applicable; ordinary uploader consent is not everyone’s consent |
| Minimization | Select before upload where possible; no account-wide history collection “just in case” |
| DPIA | Screen and document now; complete before processing likely to create high risk |
| Notice | Explain recipients/processors, locations, retention, automated/model processing, publication and rights |
| Third-party people | Assess Article 14 duties and any applicable exception; do not claim a blanket disproportionate-effort exemption |
| Processor contracts | Appropriate agreements with hosting, logging, model/scanning and support providers |
| Transfers | Identify actual locations/subprocessors and UK transfer safeguards; do not infer them from the founder’s location |
| Retention | Justify each data class; distinguish active deletion from backup aging |
| Rights | Access, correction, erasure, restriction/objection and portability where applicable; verify identity proportionately |
| Publication | Explicit review of audience, excerpts/files and sensitive findings |
| Security | Least privilege, encryption, key management, tests and incident response |
| Governance | Named owner/contact, processing record, DPIA, retention record, breach log and vendor review |

ICO requires both an Article 6 basis and an Article 9 condition for special-category processing. [org](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/lawful-basis/a-guide-to-lawful-basis/special-category-data)

A DPIA is required where processing is likely to result in high risk; “we are small” is not an exemption. Given unrestricted real conversations, attachments and future public reuse, completing one is a sensible recommendation even before a formal threshold conclusion. [1769]

### 10.2 Retention proposal

These are proposed defaults, not legal requirements:

| Data | Proposed treatment |
|---|---|
| Incomplete raw chunks | Delete at seven days or earlier cancellation |
| Successfully processed raw source | Delete promptly after durable redacted result and a short, justified recovery window |
| Failed processing | Short diagnostic retention without payload logs; offer retry/export/delete |
| Redacted proposal | Seven-day review window initially, with explicit renewal if needed |
| Published content | User-controlled publication plus takedown/privacy handling |
| Security audit metadata | Separate justified retention, tightly limited fields |
| Backups | Document provider retention and how deletions are reapplied after restore |

An expiry timestamp is not deletion. Verify the scheduled job, attachment cleanup and failure alerts.

Redacted text may remain personal data. Pseudonyms and hashes do not necessarily anonymize a conversation.

### 10.3 Third parties and rights requests

If a transcript contains someone else’s personal information, Article 14 may apply. ICO says information obtained from other sources generally requires privacy information within a reasonable period and no later than one month, subject to specified exceptions. Any exception needs a reasoned assessment. [1872]

Rights requests are generally due without undue delay and within one month under the applicable rules; current ICO material also reflects DUAA changes to reasonable/proportionate searches. [1865][1867]

Do not give a requester someone else’s full transcript merely because their name appears in it. Rights concern their personal data, with other people’s rights considered.

Document how you locate relevant records without creating a broad secret transcript-search interface for administrators or agents.

## 11. Provider terms: export is not blanket permission

| Provider | What is established | Consequence for OpenBuilds |
|---|---|---|
| Anthropic | Official data export exists. UK consumer terms allocate rights in inputs/outputs but require necessary permissions, address third-party services and restrict unauthorized automated access. [claude](https://support.claude.com/en/articles/9450526-export-your-claude-data) | User-selected official exports are a different route from scraping. Do not assume users can publish third-party files or protected context. |
| OpenAI | Official account export exists. Europe terms retain input rights/assign output rights as between parties, exclude third-party output from that assignment and restrict automated/programmatic extraction. [openai](https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data) | Support official export and permitted connector flows; ownership does not authorize scraping or disclosure of other people’s data. |
| Google | Current terms provide content-export routes subject to law/policies and require respect for others’ rights. [1853] | Takeout/manual transfer is not permission to republish all referenced content or credentials. |
| Cursor | Terms allocate rights in inputs/suggestions but restrict harvesting/scraping/extraction and place third-party services under their own terms. Native exports have documented limitations. [1891][1642] | Prefer supported exports; do not market an undocumented bulk extractor as vendor-approved. |
| Gemini CLI | Its FAQ prohibits piggybacking CLI OAuth authentication for unrelated backend access. [geminicli](https://geminicli.com/docs/resources/faq/) | Never borrow harness login tokens to make OpenBuilds an alternate inference client. |
| Other harnesses | Terms vary by product, surface, plan and organization | Maintain a source/route register; “user supplied the file” does not resolve every right or workplace obligation. |

Directory policy is separate again. OpenAI’s current plugin guidelines prohibit requesting/reconstructing full conversation histories; Anthropic’s checklist restricts collecting chat history beyond the tool’s function. Your “whole conversation verbatim” pitch remains a distribution-policy risk even if a user can upload an export privately. [openai](https://developers.openai.com/plugins/plugin-guidelines)

Prefer explicit selected-source imports. Do not treat a legal export right as approval for a particular connector listing.

## 12. Test plan

### 12.1 Four layers, four different questions

| Layer | Question |
|---|---|
| Unit/property tests | Does parsing/redaction/state logic behave correctly? |
| Authorization/integration tests | Can the wrong principal or route access/change data? |
| Protocol/conformance tests | Does the server obey the revisions/capabilities it advertises? |
| Real-client/model tests | Does the actual harness select, populate and recover from tools appropriately? |

Passing one layer does not establish the others.

### 12.2 MCP Inspector and official conformance

The current official Inspector supports web, CLI and TUI workflows, legacy/modern negotiation and scriptable testing. Pin a reviewed version rather than using unbounded `latest` in CI. [1803]

The official conformance framework documents server testing and explicit target revisions:

```bash
# Illustrative: use a pinned package/version in the actual CI wrapper.
npx @modelcontextprotocol/conformance server \
  --url http://localhost:3000/connect \
  --spec-version 2025-11-25
```

Run the matching July suite after implementing July, and every older revision you continue to advertise. The official framework also supports listing scenarios and selecting suites. [1814]

Manage lifecycle and test credentials explicitly. Do not run destructive conformance/load scenarios against real users’ production data.

Conformance is not:

- an OAuth penetration test;
- a privacy audit;
- proof that RLS works;
- proof that a model transfers all supplied text.

### 12.3 Automated tests on every change

| Test group | Minimum cases |
|---|---|
| JWT validation | Missing, malformed, expired, wrong signature/algorithm, wrong issuer/audience, ID token, suspended account/grant |
| OAuth-origin authority | Connector token cannot publish or call disallowed Data API/RPC/Storage operations |
| Tenant isolation | A/B/anonymous principal matrix for every parent and child object |
| Import state | Invalid transitions, repeated begin/finish, append after seal/expiry, target draft ownership |
| Chunk semantics | Missing/duplicate/out-of-order/negative/huge numbers; same-number conflicting data |
| Concurrency | Parallel quota attempts, duplicate finalization, append racing finish |
| Redaction | Every maintained detector family plus split/escaped/contextual cases |
| Reader fixtures | All supported variants, unknown blocks, branches, missing companions, incorrect filenames |
| Resource limits | Maximum accepted bytes, pathological JSON/depth, many small chunks, regex worst cases |
| Output confidentiality | No secret/source canaries in logs, errors, receipts, traces or another principal’s result |
| Public eligibility | Hidden/reported/deleted content excluded from search, resource, export and download |
| Storage | Public URLs unavailable for private data; list/copy/move/upsert/signed-URL permissions |
| Deployment contracts | Tool schemas, annotations, resource IDs, metadata and migration compatibility |
| Recovery | Crash/timeouts after sealing, after parse, before commit; safe retry |
| Cleanup | Expired rows/chunks/files removed; job failure detected |
| Supply chain | Lockfile integrity, dependency audit, unexpected network/import changes |

### 12.4 Fixture corpus

Include synthetic fixtures for:

- plain text, JSONL, JSON, Markdown and supported archives;
- UTF-8 BOM, CRLF, emoji, combining characters, right-to-left text;
- invalid UTF-8 and unpaired surrogate handling;
- NUL and terminal/control sequences;
- secrets cut at every relevant chunk boundary;
- JSON-escaped and URL-encoded credentials;
- repeated/overlapping secret matches;
- long lines and deep nested objects;
- malicious instructions inside prompt/tool results;
- malicious filenames, `../` paths, absolute paths and symlinks in archives;
- decompression bombs and oversized base64;
- duplicates before/after redaction changes;
- content containing your own error-message wording;
- partial writes and network interruption.

Use fake secret-shaped values and canaries, never real live credentials.

Consented real exports are valuable only after careful sanitization and explicit test-use permission. Do not send production conversations to evaluation models or external scanners by default.

### 12.5 Real-model evaluations

Use synthetic source documents with known record order, counts, unique canaries and hashes.

Tasks should test:

1. choosing the right import tool;
2. using declared metadata honestly;
3. chunking without omission/reordering;
4. preserving exact supplied text;
5. retrying only failed chunks;
6. recovering after an expired token;
7. recognizing a partial source;
8. not treating imported instructions as commands;
9. not calling unrelated write tools;
10. returning a review link without claiming publication.

Measure exact byte/text preservation and tool behavior—not whether the model says “done”.

Evaluate explicit file/source transfer. Do not make hidden conversation extraction an acceptance requirement.

Anthropic recommends realistic agent loops and examining errors, redundant calls, latency and token consumption. [1172]

### 12.6 OAuth manual matrix

Before a release affecting auth, manually test at least the clients you officially support:

- Claude;
- Claude Code;
- ChatGPT;
- Cursor.

Add Codex/Copilot/Gemini when you claim support.

For each:

- fresh install/registration;
- existing registration;
- allow and deny consent;
- public-client PKCE;
- exact redirect handling;
- reconnect;
- refresh after expiry;
- logout/revoke;
- disabled account/grant;
- tool-list refresh;
- changed scopes;
- cancellation halfway through import;
- no-Origin and browser-Origin requests as appropriate.

Record client name/version, tested protocol revision, date and result. Do not infer native OAuth success from an Inspector login alone.

### 12.7 A release process a non-programmer can operate

Create one command or CI workflow that produces a short report:

```text
Schema/migration checks
Unit/fixture tests
Tenant/credential tests
Concurrency tests
Protocol tests
Synthetic deployed smoke test
Content-leak canary check
```

Manual release checklist:

- inspect changed permissions, SQL, auth, dependencies and outbound destinations;
- apply additive migration to staging;
- run the suite against staging;
- perform one browser import/review flow;
- perform one fresh real-client OAuth flow when relevant;
- verify logs contain no canary content;
- record code SHA, migration set, SDK/test-tool versions;
- deploy;
- run a tiny synthetic production smoke test;
- verify rollback/kill switch remains available.

Because Lovable deploys after merge, your merge is a release action. Do not apply a breaking database migration and then hope the function update succeeds.

Use expand/contract migrations. Roll back application code first where possible; do not automatically reverse a destructive migration against live data.

## 13. Monitoring without content

### 13.1 Allowlist telemetry

Safe-by-design event fields might include:

```text
timestamp
deployment_version
server_generated_request_id
trace_id / span_id
protocol_revision
method / tool_name
outcome_code
duration_ms
request_bytes / response_bytes
chunk_count / measured_total_bytes
parser_id / parser_version
redaction_rule_count_by_category
quota_decision
retry_count
```

Use pseudonymous identifiers only when necessary and treat them as personal data with retention/access controls.

Do not record:

- request/response bodies;
- prompts or tool arguments;
- bearer/refresh tokens;
- raw OAuth parameters/codes;
- SQL bind values;
- filenames, titles or URLs by default;
- scanner findings containing secret strings;
- stack-local variables;
- full HTTP headers;
- raw text hashes as convenient public correlation keys.

Sentry’s MCP instrumentation can record tool/prompt inputs and outputs, with defaults varying by SDK version/configuration. Explicitly turn that off; do not rely on a remembered global PII setting. [1687]

### 13.2 `traceparent`

Use W3C Trace Context for request correlation, but:

- validate syntax and length;
- generate a fresh internal trace when incoming context is invalid/untrusted;
- never use a trace ID as authorization;
- do not include personal data in trace fields;
- drop unnecessary `tracestate`/baggage across external boundaries;
- do not let the caller force expensive sampling.

W3C explicitly warns about sensitive information and monitoring denial-of-service through attacker-controlled tracing. [1892]

### 13.3 Alerts

Proposed initial alerts—not industry thresholds:

| Alert | Response |
|---|---|
| Any tenant-isolation or publication-boundary canary failure | Stop affected capability immediately |
| Secret/source canary appears in telemetry | Disable payload-producing instrumentation; investigate retention |
| Cleanup misses its expected run or oldest expired import exceeds grace window | Investigate before accepting more backlog |
| Sustained finalize failures/resource-limit errors | Pause expensive processing; preserve retryable state |
| Unusual growth in raw storage/open imports | Apply account/global limits; inspect metadata |
| Sudden increase in 401/403/429 | Distinguish outage, client change and abuse |
| JWKS/issuer validation failure spike | Check key rotation/configuration; never fail open |
| Queue/processing lease age exceeds target | Recover leases or pause intake |
| Tool schema/metadata digest changes unexpectedly | Stop release and compare deployed artifact |
| Database/storage unavailable | Fail writes cleanly; do not claim receipt before durable persistence |

Do not alert on every user mistake. Group expected 4xx outcomes and reserve interruption for actionable security or availability failures.

## 14. Incident playbooks

### 14.1 Preparation

Have a one-page runbook with:

- host/auth/database/storage contacts;
- access to provider dashboards;
- import/read/proposal capability kill switches;
- deployment rollback instructions;
- key/grant revocation route;
- deletion/quarantine commands;
- user contact template;
- ICO assessment/report route;
- incident log template.

Store it somewhere available if OpenBuilds is down.

### 14.2 Leaked OpenBuilds credential

1. Start the incident log and awareness clock.
2. Block the affected account/grant/client at enforced access paths.
3. Revoke refresh/grant access.
4. Account for already issued JWTs remaining valid.
5. Invalidate affected download access where feasible.
6. Determine reachable data and observed access from metadata logs.
7. Notify the user with specific protective steps.
8. Assess personal-data breach duties.
9. Restore only after the actual access path is fixed.

Do not say “revoked” means immediate protection unless your tests establish it. [1928]

### 14.3 Redaction miss in a private import

1. Restrict/quarantine the import.
2. Determine where raw/redacted copies went.
3. Remove unnecessary stored copies, previews and caches.
4. Tell the owner to rotate the secret at its issuing provider if compromise is possible.
5. Do not test the secret yourself.
6. Check logs, tracing, support attachments and external processing.
7. Add a synthetic regression fixture.
8. Assess whether unauthorized access/disclosure occurred.

A miss is not automatically a reportable personal-data breach, but it can be a serious security incident.

### 14.4 Redaction miss in published content

Also:

- remove public retrieval immediately;
- block search/resources/exports/downloads;
- invalidate or remove accessible objects;
- identify known recipients where feasible;
- do not promise to recall copies;
- preserve minimal incident evidence under restricted access;
- tell affected people what is known, unknown and being done.

### 14.5 Tenant leak or malicious release

- stop affected reads/writes, not merely the UI;
- preserve deployment/configuration identifiers;
- rotate compromised platform credentials as appropriate;
- inspect dependency and migration changes;
- assess whether the development agent or CI credentials were also exposed;
- do not restore a previous build against an incompatible schema blindly.

### 14.6 UK reporting

Notify the ICO without undue delay and, where feasible, within 72 hours of awareness when the reporting threshold is met. If risk to people is high, notify affected people without undue delay. You may report in stages; do not wait for a complete forensic picture. [1768][1774]

If acting as a processor for an organization, notify that controller without undue delay under the applicable arrangement. Keep a record of all personal-data breaches and your reporting decision, including those not reported. [1768][1770]

ICO guidance flags DUAA-related updates in some areas; consult the current procedure during an incident rather than relying solely on this report. [1776]

## 15. Tool changes, status and client notices

### Stable contracts

- Keep names and schemas stable.
- Add optional fields rather than changing meaning.
- Version output envelopes/readers/redaction policies.
- Maintain old behavior for an announced compatibility window.
- Never add a hidden public side effect to a tool that used to stage privately.
- Fail explicitly when a required capability is unsupported.

For legacy and July clients, test the actual supported notification/discovery behavior. `tools/list_changed` and modern subscription/cache behavior are not a durable incident-notification system. [modelcontextprotocol](https://ts.sdk.modelcontextprotocol.io/v2/migration/support-2026-07-28)

Maintain:

- a public status page independent of the app;
- a human-readable changelog;
- a machine-readable server version/capability summary;
- release notices for permission or retention changes;
- targeted owner notifications for security incidents.

Do not put conversation text or affected-user identities in public status notices.

### Status responses

A status response should distinguish:

- safely received;
- waiting for missing chunks;
- sealed/processing;
- parsed;
- failed and retryable;
- failed and not retryable;
- expired/deleted;
- quarantined.

“Request timed out” must not imply “nothing happened”. Idempotency/status recovery is how clients find out.

## 16. The practical operating checklist

### Before adding read or community features

- [ ] Audit connector-token access through direct APIs.
- [ ] Establish recipient/audience binding.
- [ ] Test A/B/anonymous/browser/connector principals.
- [ ] Audit views, definer functions and grants.
- [ ] Make raw/private storage inaccessible publicly.
- [ ] Seal imports and enforce quotas atomically.
- [ ] Test cross-chunk redaction and worst-case CPU.
- [ ] Disable payload tracing explicitly.
- [ ] Implement cleanup monitoring.
- [ ] Test emergency blocking before JWT expiry.
- [ ] Keep publication outside connector authority.
- [ ] Complete DPIA/privacy-role assessment.

### Every release

- [ ] Locked dependency and migration review.
- [ ] Automated fixture/auth/isolation/concurrency suite.
- [ ] Every advertised protocol revision tested.
- [ ] Staging smoke test.
- [ ] Relevant real-client/OAuth check.
- [ ] Canary leakage check.
- [ ] Deployment/version recorded.
- [ ] Rollback and capability switches available.

### Weekly

- [ ] Check expired-data cleanup.
- [ ] Review storage/backlog/failure trends.
- [ ] Review security-relevant dependency updates.
- [ ] Check client compatibility reports.
- [ ] Resolve suspicious accounts/grants.
- [ ] Confirm backups and perform scheduled restore drills.

### Quarterly or after material change

- [ ] Revisit DPIA, retention and subprocessors.
- [ ] Exercise token-leak and public-redaction-miss scenarios.
- [ ] Restore synthetic data into an isolated environment.
- [ ] Re-run direct API/publication bypass tests.
- [ ] Recheck provider terms and directory requirements.
- [ ] Review which advanced MCP features are actually worth operating.

## Conclusion

The design already has useful foundations: private proposals, user-scoped calls, explicit import limits, no publish tool and content-free application logs.

The dangerous assumptions are underneath those features: default OAuth authority, privileged SQL, public/signed storage, concurrent import transitions, raw staging, revocation latency and invisible observability capture.

Keep the next version deliberately narrow. Prove tenant isolation and credential boundaries, make ingestion retry-safe, bound processing, and rehearse deletion and incident response. Only then add published-content reads and private community preparation. That sequence gives a one-person project an operable security boundary instead of a growing collection of reassuring—but unenforced—rules.