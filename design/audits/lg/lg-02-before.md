# LG-02 before: the tool list and the model makers

## Assumptions (each checked)

- LG-01 is in (main `f30be49`): every key LG-02 names is in `LOGO_KEYS` and has a file in `ModelMark` (`lg01.logos.test.tsx`).
- `logos.csv` has 31 "add" rows whose `where` includes "Tool list" and two "add" "Model maker" rows (Alibaba, TypeSafe).
  Base44 (tool and maker) is "missing".
- Tool-list rows live in four places in `src/lib/tools/registry.ts`: `ENTRIES` (Muse, Muse Code, Veo, Gmail), `APP_ENTRIES`
  (the services), `RUNTIME_ENTRIES` (TypeSafe Jev, LangChain Deep Agents) and `PROVIDER_ENTRIES` (llama.cpp, MLX, Mem0,
  Telegram, WhatsApp, Hume, Claude Design, Grafana, Prometheus, Tailscale). Each csv name resolves through `toolFor`.
- `MODEL_MARKS` gives Alibaba `qwen-color` and TypeSafe `null`; `LAB_MARKS` has `alibaba` and no `typesafe`.
- Tests pinning today's logos: `marks.test.ts` (Gmail -> `mail`, TypeSafe -> null), `bp05.need.test.tsx` (Deep Agents, TypeSafe
  Jev, Muse Code and Stripe have none).

## Plan

- Part 1: set `logo` on the 31 tool-list rows -> verified by: `registry.test.ts`, the new `lg02.logos.test.ts`.
- Part 2: Alibaba `alibaba-color`, TypeSafe `typesafeai` in `MODEL_MARKS` and `LAB_MARKS`; Base44 stays null -> verified by:
  `marks.test.ts`.
- Part 3: update the pinning tests; add `lg02.logos.test.ts` reading `logos.csv` -> verified by: `npm test`.

## Result

- Part 1: 31 tool-list rows take their `logos.csv` key: Muse, Muse Code (`muse-color`), Veo (`deepmind-color`), Gmail
  (`google-gmail`, in place of the `mail` glyph), 15 services in `APP_ENTRIES`, TypeSafe Jev (`typesafeai`), LangChain Deep
  Agents (`langchain-color`), and 10 providers (llama.cpp, MLX, Mem0, Telegram, WhatsApp, Hume, Claude Design, Grafana,
  Prometheus, Tailscale). The missing rows (Base44, Character.AI, Gamma, Letta, the four ScaleDown entries) keep `logo: null`.
- Part 2: `MODEL_MARKS` Alibaba `alibaba-color`, TypeSafe `typesafeai`; `LAB_MARKS` gains `typesafe`. Base44 stays null.
  `markFor`'s order is unchanged.
- Part 3: `lg02.logos.test.ts` reads `logos.csv` (a real CSV parser: some fields are quoted) and checks every "add" row for the
  tool list and the makers, every missing row, and the order. Tests that pinned the old logos now pin the new ones.

## Differences from the prompt

- **Qwen's models now show Alibaba's mark.** Marks go by lab (BP-05), and the prompt gives Alibaba `alibaba-color`, so a Qwen
  model shows Alibaba's mark, as `logos.csv`'s note says ("shows Qwen today"). `qwen-color` stays for the Qwen stack value (LG-03).
- **The `mail` key stays** in `LOGO_KEYS` and `ModelMark` (the refined glyph); no row uses it now.
