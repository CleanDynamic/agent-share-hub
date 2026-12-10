# describe-step

SW-09. A builder's own description of one step in, the answers of that step's progression out.

```
POST /functions/v1/describe-step
{ "kind": "session" | "tool" | "agent" | "team" | "manual" | "check", "text": "<at most 2,000 characters>" }

200 { "answers": { "<key>": <value> }, "unread": ["<question id>"] }
```

`answers` holds only the keys `keys.ts` lists for that kind, each value checked: an option only from its list, text cut to the
field's own maximum, a number within its range. `unread` names the required questions the description did not answer.

## Off until Miles says yes

The site shows Describe it only when the site is built with `VITE_DESCRIBE_IT=on`. Until then nothing calls this function.
Turning it on takes three things, all Miles's:

1. A provider key as a function secret (Supabase Dashboard > Edge Functions > Secrets): one of `LOVABLE_API_KEY`,
   `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`. Optional: `DESCRIBE_STEP_PROVIDER` (`lovable`, `anthropic` or `openai`) to choose
   one when more than one is set, and `DESCRIBE_STEP_MODEL` to name the model.
2. Deploying this function, and redeploying `generate-build-layers` (it now imports the same `_shared/model/`).
3. `VITE_DESCRIBE_IT=on` in the site's build settings.

## What is sent, to whom, and what is kept

- **Sent by the browser:** the step's kind and the description, after `removeKeys` (`src/lib/build/decisionImport.ts`) took out
  anything that looks like a key. The builder is told, on the screen itself, that what they type goes to a language model.
- **Sent to the model:** the description again after `redactSecrets` (`_shared/redact/`), the stricter scanner, and a system
  prompt naming this kind's keys and options. Nothing else: no build, no step, no name, no account.
- **To whom:** the provider whose key is set (the Lovable AI gateway, Anthropic or OpenAI), under that provider's terms for API
  traffic.
- **Kept by this function:** nothing. No table is read or written. The rate limit stores a count under a SHA-256 hash of the
  builder's id, as the per-address limits do (`edge_rate_limit_hit`).
- **Kept by the site:** the description becomes the step's note (`build_nodes.note`; a session's `sessions_meta[key].note`)
  when the builder saves the step, after `removeKeys`. The answers are saved as the builder's own answers once they press Save.
  Before Post, the secret scan reads the note as it reads every other text of the step.

## Answers

| Status | When |
| --- | --- |
| 200 | `{ answers, unread }`; `answers` may be empty |
| 400 | No kind, a kind not on the list, no text, or text over 2,000 characters |
| 401 | No signed-in builder |
| 429 | 20 calls this hour, or the provider's own limit |
| 502, 504 | The model failed, timed out, or did not answer with JSON |
| 503 | No provider key is set |

## Tests

`src/test/describeStep.test.ts`, with a fake model: a full description, a partial one, one with a key in it, one naming a model
the harness does not have, a reply that is not JSON; the limit; no key; and that every option list and maximum in `keys.ts`
equals the client's.
