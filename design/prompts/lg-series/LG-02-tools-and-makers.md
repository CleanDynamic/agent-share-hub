# LG-02: the tool list and the model makers

Branch `lg-02-registries`. Pull request title: **LG-02 every tool and model maker has its logo**.

## Part 1: the tool list

For every row where `where` includes "Tool list" and `status` is "add", set the entry's `logo` to the row's `logo`. These include:
- Gmail: `google-gmail`, in place of the `mail` glyph;
- Muse and Muse Code: `muse-color`;
- Veo: `deepmind-color`;
- Claude Design: `claude-color`;
- LangChain Deep Agents: `langchain-color`;
- TypeSafe Jev: `typesafeai`;
- the services: GitLab, Stripe, Supabase, Postgres, Netlify, Slack, Google Drive, Google Sheets, Google Calendar, Linear, Jira, Airtable, Shopify, Twilio, Resend, Telegram, WhatsApp, Grafana, Prometheus, Tailscale;
- llama.cpp, MLX (Apple's mark), Hume, Mem0.

Rows marked missing keep `logo: null`.

## Part 2: the model makers

In `MODEL_MARKS` and `LAB_MARKS`:
- Alibaba takes `alibaba-color`;
- TypeSafe takes `typesafeai`;
- Base44 stays `null`.

`markFor`'s order still holds: tool, then model, then lab.

## Part 3: tests

Update the registry tests that pin logos. Add one test that reads `logos.csv` and checks that every "add" row for the tool list and the makers resolves to its key.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`. Take pictures at 1440 and 390 of:
- the composer's tool picker;
- Runs in;
- What you need;
- a gallery card.
