/* LC-08 Part 1: the dev check (`?said=1`) on every surface and fixture the dev kit has, in both themes, at 1440 and 390.
   For each page it counts the lines the check outlines ([data-said]) and every phrase the words table retired that is still
   drawn. Run from the repo root with a dev server on :8080: node design/audits/lc/lc-08/sweep.cjs > design/audits/lc/lc-08/sweep-output.txt
   ONLY=substring limits the pages; WIDTHS=1440,390; THEMES=dusk,noon. */
const { chromium } = require("playwright");
const BASE = "http://127.0.0.1:8080";
const WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const THEMES = (process.env.THEMES || "dusk,noon").split(",");

const kit = ["frame", "build", "build-steps", "build-steps?part=steps", "rebuild", "lineage", "profile", "activity", "drafts", "compose", "classification", "modals", "post-thread", "signin",
  "vision-home", "vision-builds-table", "vision-builds-maps", "vision-builds-classification", "vision-library", "vision-composer-add-from-library", "vision-drafts",
  "sandbox", "sandbox?build=wd", "sandbox?build=wd&lens=map", "sandbox?build=bakery", "sandbox?build=team", "sandbox?build=team&lens=map", "sandbox?build=manual", "sandbox?build=shape-everything", "sandbox?build=parts", "sandbox?build=links", "sandbox?build=references",
  "connected", "connected?shot=page", "connected?shot=page&map=1", "connected?shot=prompt&open=b4", "connected?shot=menus", "connected?shot=list", "connected?shot=post", "connected?shot=comments", "connected?shot=comments&grouped=1", "connected?shot=pieces", "connected?shot=library", "connected?shot=home", "connected?shot=use-this", "connected?shot=windows", "connected?shot=groups", "connected?shot=everywhere", "connected?shot=imports", "connected?shot=notepad", "connected?shot=editor"]
  .map((p) => `/dev/kit/pages/${p}`);
const sandbox = ["supportInbox", "fiftyTiles", "oneSession", "noUses", "removedTile", "legacy"].flatMap((f) => [`/dev/map-sandbox?fixture=${f}`, `/dev/map-sandbox?fixture=${f}&mode=reader`]);
const pages = [...kit, "/dev/map-visualiser", "/dev/map-visualiser?shot=map", ...sandbox, "/dev/kit/phone"].filter((p) => !process.env.ONLY || p.includes(process.env.ONLY));

/* The words table's "Today" column (design/prompts/lc-series/README.md), as they would be drawn. */
const RETIRED = [/\bSent with it\b/, /\bsent with it\b/, /Part of Step \d+/, /Length: \d/, /Add a prompt to this agent/, /\bRemove step\b/, /of \d+ rounds/, /Generated with Claude Code/, /Step \d+ of \d+\b/,
  /\bCopy prompt\b/, /What the app added/, /\bIt could see\b/, /Connectors used/, /Output of \d/, /Paste in:/, /gave you/, /gives it\b/, /Comment on Step \d/, /Deployed app or website/, /a deployed app · from step/, /\bOpen result\b/];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  let outlined = 0;
  for (const path of pages)
    for (const width of WIDTHS)
      for (const theme of THEMES) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const map = path.includes("&map=1");
        const url = `${BASE}${path.replace("&map=1", "")}${path.includes("?") ? "&" : "?"}theme=${theme}&said=1`;
        try {
          await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
          await page.waitForTimeout(900);
          if (map) {
            await page.getByRole("button", { name: "Map", exact: true }).first().click();
            await page.waitForTimeout(900);
          }
          const expand = page.getByRole("button", { name: "Expand all", exact: true });
          if (await expand.count()) { await expand.first().click().catch(() => {}); await page.waitForTimeout(500); }
          const found = await page.evaluate(() => ({
            said: [...document.querySelectorAll("[data-said]")].map((e) => `${e.getAttribute("data-said")}: ${e.textContent.trim().slice(0, 80)}`),
            text: document.body.innerText,
            checked: Boolean(document.getElementById("said-check")),
          }));
          const retired = RETIRED.flatMap((re) => {
            const hits = found.text.split("\n").filter((line) => re.test(line));
            return hits.length ? [`${re.source} ×${hits.length}: ${[...new Set(hits)].slice(0, 3).map((l) => JSON.stringify(l.trim().slice(0, 90))).join(", ")}`] : [];
          });
          outlined += found.said.length;
          console.log(`${path} ${width} ${theme}: check ${found.checked ? "on" : "OFF"}, ${found.said.length} outlined${retired.length ? `, retired words: ${retired.length}` : ""}`);
          for (const line of found.said) console.log(`    outlined ${line}`);
          for (const line of retired) console.log(`    retired ${line}`);
        } catch (error) {
          console.log(`${path} ${width} ${theme}: FAILED ${String(error).split("\n")[0]}`);
        }
        await page.close();
      }
  console.log(`\nTotal outlined: ${outlined}`);
  await browser.close();
})();
