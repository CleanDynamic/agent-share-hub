// RT-07 and RT-08: the reference's example data on the inheritance tax build: Step 6 goes through GitHub's MCP server, and two Haiku
// subagents work inside it (design/reference/routes/README.md). The fixture itself does not hold them. No test of its own.
import type { Page } from "@playwright/test";

type Row = Record<string, unknown> & { id: string; type: string; title: string | null; payload: Record<string, unknown> };

export const STEP_SIX = "Write the engine from the rules table";

const SUBAGENTS = [
  { id: "00000000-0000-4000-8000-0000000d0063", title: "Read the rules table into named constants", messages: 9, returned: "five constants" },
  { id: "00000000-0000-4000-8000-0000000d0064", title: "Work five estates by hand", messages: 14, returned: "five worked estates" },
];

export function withExampleRoute<T extends Record<string, unknown[]>>(seed: T): T {
  const nodes = seed.build_nodes as Row[];
  const six = nodes.find((node) => node.title === STEP_SIX);
  if (!six) throw new Error("The fixture has no Step 6.");
  const route = [
    { role: "harness", ref: "claude-code" },
    { role: "tool", ref: "github", connection: "mcp", runs_at: "web" },
  ];
  return {
    ...seed,
    build_nodes: [
      ...nodes.map((node) => (node === six ? { ...node, payload: { ...node.payload, route } } : node)),
      ...SUBAGENTS.map(({ id, title, messages, returned }, at) => ({ ...six, id, title, type: "agent_config", parent_id: six.id, position: 900 + at, payload: { session: six.payload.session, subagent: true, model: "Haiku 5.5", messages, returned } })),
    ],
  };
}

/** The composer with Session 3 open and Step 6 near the top of the window. Hands back its card. */
export async function showStepSix(page: Page) {
  const head = page.getByTestId("session-head").nth(2);
  await head.scrollIntoViewIfNeeded();
  const card = page.getByTestId("step-card").filter({ hasText: STEP_SIX }).first();
  if (!(await card.count())) await head.locator("button").first().click();
  await card.waitFor({ timeout: 15_000 });
  await card.evaluate((element) => window.scrollBy(0, element.getBoundingClientRect().top - 180));
  return card;
}
