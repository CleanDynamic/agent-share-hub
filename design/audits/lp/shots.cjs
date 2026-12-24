// The LP series' pictures, taken on the CS dev page into design/audits/lp/<prompt>/.
//
// Run the dev server first (`npx vite --host 127.0.0.1 --port 8080`), then `node design/audits/lp/shots.cjs lp-00`.
// Prints one line per picture, and any page error; exits 1 if a page threw, a state did not draw or a page scrolls sideways.
// CHROMIUM names a browser other than the one the pinned Playwright expects (this container: /opt/pw-browsers/chromium).
// ONLY takes the pictures whose name holds it: ONLY=loop-dusk.

const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://127.0.0.1:8080/dev/kit/pages/connected";
const GROUPS = ["planner", "fan-out", "parallel", "join", "loop"];
const ALL = [1440, 1180, 900, 390];

/** Each prompt's states: `shot` and `build` pick the page, `group` the step it opens on, `see` a test id or words that must be on it, `open` what to press first. */
const PROMPTS = {
  // Each group on the build page as it is today, and each making flow's starting place in the composer's List.
  "lp-00": {
    themes: ["dusk"],
    widths: [1440, 390],
    states: [...GROUPS.map((group) => ({ name: `page-${group}`, shot: "page", build: "cli", group })), ...GROUPS.map((group) => ({ name: `composer-${group}`, shot: "list", build: "cli-plain", group }))],
  },
  // A planner's step with its facts open, and a session's branch and the sessions it ran beside.
  "lp-01": {
    states: [
      { name: "session-line", shot: "page", build: "cli", group: "parallel", see: ["feat/wire-commands", "Ran beside Sessions"], top: 420 },
      { name: "composer-session-line", shot: "list", build: "cli", group: "parallel", see: ["feat/wire-commands", "Ran beside Sessions"], top: 420 },
      { name: "planner-facts", shot: "page", build: "cli", group: "planner", window: true, see: ["Planner model", "84,000 across 3 subagents"], do: async (page) => {
        await page.locator('[data-node-id] h3', { hasText: "List every config read in the codebase" }).first().click();
        // The dev page's wide layout picks the step first; its panel opens it.
        const open = page.getByRole("button", { name: "Open Step 1" }).first();
        if (await open.isVisible().catch(() => false)) await open.click();
        await page.getByTestId("prompt-facts").scrollIntoViewIfNeeded({ timeout: 10000 });
      } },
    ],
  },
  // The two files that define the loop, with their mark, and the window of the first: the definition, what it needs, Used by.
  "lp-02": {
    states: [
      { name: "defines-mark", shot: "page", build: "cli", group: "defines", see: ["Defines Reviews repeat"], top: 120 },
      { name: "composer-defines-mark", shot: "list", build: "cli", group: "defines", see: ["Defines Reviews repeat"], top: 120 },
      { name: "definition-window", shot: "page", build: "cli", group: "defines", window: true, see: ["Used by", "Set up · From the file"], do: async (page) => {
        await page.locator('[data-testid="output-tile"]', { hasText: ".claude/settings.json" }).first().getByText(page.viewportSize().width === 390 ? ".claude/settings.json" : "Open code").click();
        await page.getByTestId("defined-used-by").waitFor({ timeout: 10000 });
      } },
    ],
  },
  // The step where three branches came together, what Session 4's window says of it, and the question a new manual step asks.
  "lp-03": {
    states: [
      { name: "join", shot: "page", build: "cli", group: "join", see: ["feat/wire-commands", "S4", "S5", "S6"], top: 180 },
      { name: "session-window", shot: "part", build: "cli", group: "parallel", window: true, see: ["Came together in", "Step 14"] },
      { name: "bring-together", shot: "list", build: "cli", group: "parallel", window: true, query: "&bring=1", see: ["What did you bring together?", "Session 4 · Codex"], do: async (page) => {
        for (const branch of ["feat/wire-commands", "test/v1-fixtures"]) await page.getByRole("checkbox", { name: new RegExp(`^${branch}`) }).check({ timeout: 10000 });
        await page.getByRole("searchbox", { name: "Find a piece or branch" }).scrollIntoViewIfNeeded();
      } },
    ],
  },
};

/** LP-05: a group's window, opened from its box or its step. */
const openGroup = (kind) => async (page) => {
  await page.locator(`[data-testid="link-group"][data-group-kind="${kind}"]`).first().getByRole("button", { name: /^Open (group|loop): / }).click();
  await page.getByTestId("group-window").waitFor({ timeout: 10000 });
};
const inGroup = (kind) => async (page) => {
  await page.locator(`[data-testid="link-group"][data-group-kind="${kind}"]`).first().evaluate((box) => window.scrollBy(0, box.getBoundingClientRect().top - 80));
};
// LP-05: the four groups on the page, the loop in the composer, and the three windows.
PROMPTS["lp-05"] = {
  states: [
    { name: "planner", shot: "page", build: "cli", group: "planner", see: ["3 delegated tasks", /^Combines/], top: 100 },
    { name: "fan-out", shot: "page", build: "cli", group: "fan-out", see: ["20 agents from 2 setups", "Show the 20 tasks"], top: 100 },
    { name: "beside", shot: "page", build: "cli", group: "parallel", window: true, see: ["3 sessions ran beside each other"], do: inGroup("beside") },
    { name: "loop", shot: "page", build: "cli", group: "loop", window: true, see: ["Reviews repeat", "2 turns folded here"], do: inGroup("loop") },
    { name: "composer-loop", shot: "list", build: "cli", group: "loop", window: true, see: ["Reviews repeat", "2 turns folded here"], do: inGroup("loop") },
    { name: "beside-window", shot: "page", build: "cli", group: "parallel", window: true, see: ["How they worked together"], do: openGroup("beside") },
    { name: "loop-window", shot: "page", build: "cli", group: "loop", window: true, see: ["How it repeats"], do: openGroup("loop") },
    { name: "fan-out-window", shot: "page", build: "cli", group: "fan-out", window: true, see: ["Agents reported"], do: async (page) => {
      await page.getByRole("button", { name: "Open group: 20 agents from 2 setups" }).first().click();
      await page.getByTestId("group-window").waitFor({ timeout: 10000 });
    } },
  ],
};
// LP-04: a group's sentences in the composer, open to edit. They stand in the group's window (LP-05).
PROMPTS["lp-04"] = {
  states: [
    { name: "sentences", shot: "list", build: "cli", group: "parallel", window: true, see: ["Add a sentence"], do: async (page) => {
      await openGroup("beside")(page);
      await page.getByTestId("group-window").getByRole("button", { name: "Edit sentences" }).click();
      await page.getByTestId("build-sentences").scrollIntoViewIfNeeded();
    } },
  ],
};

// LP-06: the two menus, and every question of the three flows, on the build before any group is made; then a group's Edit and Remove group.
const next = (page) => page.getByTestId("progression-next").click();
const flow = async (page) => page.getByTestId("link-making").waitFor({ timeout: 15000 });
const bareCli = (name, ask, see, act, more) => ({ name, shot: "list", build: "cli", group: { beside: "parallel", repeats: "loop", started: "fan-out" }[ask], window: true, query: `&links=none&ask=${ask}`, see, do: async (page) => { await flow(page); await act?.(page); }, ...more });
const besides = async (page) => {
  for (const n of [5, 6]) await page.getByRole("checkbox", { name: new RegExp(`^Session ${n}`) }).check({ timeout: 10000 });
};
const fromFile = async (page) => {
  await page.getByText("A file in the project", { exact: true }).click({ timeout: 10000 });
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole(page.viewportSize().width === 390 ? "option" : "menuitemradio", { name: /settings\.json/ }).first().click();
};
PROMPTS["lp-06"] = {
  states: [
    { name: "session-menu", shot: "list", build: "cli", group: "parallel", window: true, query: "&links=none", see: ["Ran beside other sessions…"], do: async (page) => {
      const options = page.getByRole("button", { name: /^Session 4 options/ }).first();
      await options.evaluate((button) => window.scrollBy(0, button.getBoundingClientRect().top - 200));
      await options.click();
    } },
    { name: "step-menu", shot: "list", build: "cli", group: "fan-out", window: true, query: "&links=none", see: ["Agents this step started…"], do: async (page) => {
      const card = page.locator("[data-node-id]", { hasText: "Find every open issue about config and say what each needs" }).first();
      await card.evaluate((at) => window.scrollBy(0, at.getBoundingClientRect().top - 200));
      await card.getByRole("button", { name: /options/i }).first().click();
    } },
    bareCli("beside-1", "beside", ["Which sessions ran at the same time as this one?", "test/v1-fixtures"], besides),
    bareCli("beside-2", "beside", ["Where did their work come together?", "Add a step for it"], async (page) => (await besides(page), await next(page))),
    bareCli("repeats-1", "repeats", ["What made it repeat?", "I asked each time"], fromFile),
    bareCli("repeats-2", "repeats", ["When did it go round again, and when did it stop?", "What repeats?"], async (page) => (await fromFile(page), await next(page))),
    bareCli("repeats-3", "repeats", ["Which files define it?"], async (page) => (await fromFile(page), await next(page), await next(page))),
    bareCli("started-1", "started", ["How many agents did it start?"], async (page) => page.getByLabel("Agents: number").fill("20")),
    bareCli("started-2", "started", ["What setups did they start from?", "Their tasks"], async (page) => (await next(page), await page.getByRole("checkbox", { name: /^Issue reader/ }).check(), await page.getByText("Chosen during the work", { exact: true }).last().click())),
    bareCli("started-3", "started", ["Where were their replies combined?"], async (page) => (await next(page), await next(page))),
    { name: "edit", shot: "list", build: "cli", group: "loop", window: true, see: ["What made it repeat?"], do: async (page) => {
      await openGroup("loop")(page);
      await page.getByTestId("group-window-edit").click();
      await flow(page);
    } },
    { name: "remove", shot: "list", build: "cli", group: "loop", window: true, see: ["Remove group"], do: openGroup("loop") },
  ],
};

// LP-07: the group three imports point to, in the details column, and behind its line where the column is not beside the steps.
PROMPTS["lp-07"] = {
  states: [
    { name: "proposal", shot: "list", build: "cli", group: "parallel", window: true, query: "&propose=1", see: ["Each worked in its own worktree of typed-config", "Group them"], do: async (page) => {
      const show = page.getByTestId("proposal-show");
      if (await show.isVisible()) await show.click();
      await page.getByTestId("proposal-panel").waitFor({ timeout: 10000 });
      await page.getByTestId("proposal-why").scrollIntoViewIfNeeded();
      // The panel stands beside Session 4, as the composer has it.
      if (page.viewportSize().width > 1100) await page.locator("[data-node-id]", { hasText: "Replace reads in build and serve" }).first().evaluate((card) => window.scrollBy(0, card.getBoundingClientRect().top - 160));
    } },
    { name: "strip", shot: "list", build: "cli", group: "parallel", window: true, query: "&propose=1", see: [/^Sessions that ran beside each other/], do: async (page) => page.evaluate(() => window.scrollTo(0, 0)) },
  ],
};

// LP-09: the loop pinned to version 2, a file with a version 3 after its turns, its lines read again, and what one turn says it used.
const readAgain = async (page) => {
  await openGroup("loop")(page);
  await page.getByRole("button", { name: "Read the lines again" }).click();
  await page.getByTestId("read-again-line").first().waitFor({ timeout: 10000 });
};
PROMPTS["lp-09"] = {
  states: [
    { name: "loop-window", shot: "page", build: "cli", group: "loop", window: true, see: ["From settings.json, version 2", "Older turns used version 1"], do: openGroup("loop") },
    { name: "newer", shot: "list", build: "cli", group: "loop", window: true, query: "&newer=1", see: [/^settings\.json has a version 3/, "Read the lines again"], do: openGroup("loop") },
    { name: "read-again", shot: "list", build: "cli", group: "loop", window: true, query: "&newer=1", see: ["Save these lines"], do: readAgain },
    { name: "turn", shot: "prompt", build: "cli", group: "loop", window: true, see: ["Used version 1 of settings.json"] },
  ],
};

// LP-10: what Copy gives for the loop, for the agents a step started, and the way to it from a turn's own window.
const openCopy = (name) => async (page) => {
  await page.getByRole("button", { name }).first().click();
  await page.getByTestId("group-copy").waitFor({ timeout: 10000 });
};
PROMPTS["lp-10"] = {
  states: [
    { name: "loop", shot: "page", build: "cli", group: "loop", window: true, see: ["What you get", "With hooks and agents", "Download 3 files"], do: openCopy("Copy the loop: Reviews repeat") },
    { name: "setups", shot: "page", build: "cli", group: "fan-out", window: true, see: ["Readable, not runnable as is"], do: openCopy(/^Copy the setups: /) },
    { name: "loop-window", shot: "list", build: "cli", group: "loop", window: true, see: ["Copy the loop", "Remove group"], do: openGroup("loop") },
    { name: "tile", shot: "page", build: "cli", group: "loop", window: true, see: ["Copy the loop"], do: inGroup("loop") },
    { name: "turn", shot: "prompt", build: "cli", group: "loop", window: true, see: ["Copy the loop instead"] },
  ],
};

// LP-11: the four groups on the Map, and the agents opened by setup.
const onMap = (kind, more) => async (page) => {
  await page.getByRole("group", { name: "How to look at the build" }).getByText("Map", { exact: true }).click();
  const group = page.locator(`[data-map-group][data-group-kind="${kind}"]`).first();
  await group.waitFor({ timeout: 15000 });
  await more?.(group);
  await group.evaluate((label) => {
    const frame = label.closest("[data-moment-map]");
    frame.scrollBy(0, label.getBoundingClientRect().top - frame.getBoundingClientRect().top - 40);
    window.scrollBy(0, (frame.scrollHeight > frame.clientHeight + 1 ? frame : label).getBoundingClientRect().top - 60);
  });
};
PROMPTS["lp-11"] = {
  states: [
    { name: "beside", shot: "page", build: "cli", group: "parallel", window: true, see: ["3 sessions ran beside each other"], do: onMap("beside") },
    { name: "loop", shot: "page", build: "cli", group: "loop", window: true, see: [/Set up to continue when/], do: onMap("loop") },
    { name: "delegated", shot: "page", build: "cli", group: "planner", window: true, see: ["Read src/config and list defaults"], do: onMap("delegated") },
    { name: "started", shot: "page", build: "cli", group: "fan-out", window: true, see: ["By setup"], do: onMap("started", (group) => group.getByRole("button", { name: /^Show the setups/ }).click()) },
  ],
};

// LP-12: the groups a phone reads, a member with the way back to its group, and 120 tasks as a list to look through.
const openTasks = async (page) => {
  await page.getByRole("button", { name: "Show the 120 tasks" }).first().click();
  await page.getByTestId("group-tasks-window").waitFor({ timeout: 10000 });
};
PROMPTS["lp-12"] = {
  states: [
    { name: "beside", shot: "page", build: "cli", group: "parallel", window: true, see: ["3 sessions ran beside each other"], do: inGroup("beside") },
    { name: "loop", shot: "page", build: "cli", group: "loop", window: true, see: ["Reviews repeat"], do: inGroup("loop") },
    { name: "fan-out", shot: "page", build: "cli", group: "fan-out", query: "&tasks=120", see: ["Show the 120 tasks"], top: 100 },
    { name: "tasks", shot: "page", build: "cli", group: "fan-out", query: "&tasks=120", window: true, see: ["120 conversations included"], do: openTasks },
    { name: "tasks-found", shot: "page", build: "cli", group: "fan-out", query: "&tasks=120", window: true, see: ["1 of 120 tasks"], do: async (page) => {
      await openTasks(page);
      await page.getByRole("searchbox", { name: "Find a task" }).fill("issue 341");
    } },
    { name: "member", shot: "page", build: "cli", group: "fan-out", query: "&tasks=120", window: true, see: ["Issue 341: a config question from the tracker"], do: async (page) => {
      await openTasks(page);
      await page.getByRole("searchbox", { name: "Find a task" }).fill("issue 341");
      await page.getByTestId("group-task-row").getByRole("button").click();
      await page.getByTestId("group-crumb").waitFor({ timeout: 10000 });
    } },
    { name: "turn", shot: "page", build: "cli", group: "loop", window: true, see: ["Turn 2"], do: async (page) => {
      await openGroup("loop")(page);
      await page.getByTestId("group-window").getByRole("button", { name: /Count the lines in YAML from one/ }).click();
      await page.getByTestId("group-crumb").waitFor({ timeout: 10000 });
    } },
  ],
};

const prompt = process.argv[2];
const job = PROMPTS[prompt];
if (!job) {
  console.error(`Say which prompt: ${Object.keys(PROMPTS).join(", ")}`);
  process.exit(1);
}

(async () => {
  const out = path.join(__dirname, prompt);
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let failed = false;
  const queue = (job.themes ?? ["noon", "dusk"]).flatMap((theme) => job.states.flatMap((state) => (job.widths ?? ALL).map((width) => ({ ...state, theme, width, file: `${state.name}-${theme}-${width}` })))).filter((one) => !process.env.ONLY || one.file.includes(process.env.ONLY));
  const worker = async () => {
    // One context a worker, so the app's modules are fetched once and not again for every picture.
    const context = await browser.newContext({ deviceScaleFactor: 1, reducedMotion: "reduce" });
    for (let one = queue.shift(); one; one = queue.shift()) {
      const page = await context.newPage();
      await page.setViewportSize({ width: one.width, height: 900 });
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(`${BASE}?shot=${one.shot}&fluid=1&build=${one.build}&group=${one.group}&theme=${one.theme}${one.query ?? ""}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.getByText(/Session \d/).first().waitFor({ timeout: 30000 }).catch(() => errors.push("no session on the page"));
      await page.waitForTimeout(1200);
      if (one.do) await one.do(page).catch((error) => errors.push(String(error).slice(0, 200)));
      // The step the group is about, 180 px from the top, unless the state drew its own window.
      if (!one.window) {
        const step = page.locator('[data-selected="true"], [aria-current="true"][data-node-id]').first();
        if (await step.count()) await step.evaluate((card, top) => window.scrollBy(0, card.getBoundingClientRect().top - top), one.top ?? 180);
      }
      for (const see of one.see ?? []) if (!(await page.getByText(see).first().isVisible().catch(() => false))) errors.push(`"${see}" is not on the page`);
      const across = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (across > 0) errors.push(`the page scrolls sideways by ${across}`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, `${one.file}.png`) });
      if (errors.length) failed = true;
      console.log(one.file, errors.length ? `ERRORS: ${errors.join(" | ")}` : "");
      await page.close();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
