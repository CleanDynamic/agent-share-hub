// CN-03 fit: every tile by its node id in four states (plain, `reach=counts`, `reach=1`, `reach=1&rebuilds=b4`), and Step 4's footer facts box and text baseline. Run from the repo root with a dev server on :8080; writes JSON to stdout (row-measures.json).
const { chromium } = require("playwright");
const BASE = "http://127.0.0.1:8080/dev/kit/pages/connected?shot=page&fluid=1";
async function shot(page, url, expand) {
  await page.goto(url, { waitUntil: "networkidle" }).catch(() => undefined);
  await page.waitForSelector('[data-testid="connected-shot"]');
  await page.waitForTimeout(1000);
  if (expand) { const all = page.getByRole("button", { name: "Expand all" }); if (await all.count()) { await all.first().click(); await page.waitForTimeout(600); } }
  return page.evaluate(() => {
    const out = {};
    for (const el of document.querySelectorAll("[data-node-id]")) {
      const r = el.getBoundingClientRect();
      out[el.getAttribute("data-node-id")] = { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
    }
    const card = document.querySelector('[data-node-id="b4"]');
    const facts = card?.querySelector('[data-testid="tile-footer-facts"]');
    let b4 = null;
    if (facts) {
      const r = facts.getBoundingClientRect();
      // the text baseline: a zero-height inline-block appended to the span sits on it
      const probe = document.createElement("span"); probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      facts.appendChild(probe); const base = probe.getBoundingClientRect().top - r.top; probe.remove();
      const cs = getComputedStyle(facts);
      b4 = { h: Math.round(r.height * 10) / 10, baseline: Math.round(base * 10) / 10, font: cs.fontSize + "/" + cs.lineHeight + " " + cs.fontFamily.split(",")[0], color: cs.color, text: facts.textContent };
    }
    const panel = document.querySelector('[data-testid="step-rebuilds"]');
    let inside = null;
    if (panel && card) {
      const p = panel.getBoundingClientRect(), c = card.getBoundingClientRect(), ft = card.querySelector('[data-testid="tile-footer"]').getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(card).paddingRight) || 0;
      inside = { panelLeft: Math.round(p.left), footLeft: Math.round(ft.left + (parseFloat(getComputedStyle(card.querySelector('[data-testid="tile-footer"]')).paddingLeft) || 0)), panelRight: Math.round(p.right), cardRight: Math.round(c.right), cardPadRight: pad, within: p.left >= c.left && p.right <= c.right - pad + 0.5, sideways: document.documentElement.scrollWidth > innerWidth };
    }
    return { tiles: out, b4, inside, height: document.documentElement.scrollHeight };
  });
}
(async () => {
  const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  const res = {};
  for (const width of [1440, 1180, 900, 390]) for (const theme of ["dusk", "noon"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const q = `&theme=${theme}`;
    const plain = await shot(page, BASE + q, true);
    const counts = await shot(page, BASE + q + "&reach=counts", true);
    const reach = await shot(page, BASE + q + "&reach=1", true);
    const open = await shot(page, BASE + q + "&reach=1&rebuilds=b4", true);
    const others = Object.keys(plain.tiles).filter((id) => id !== "b4");
    const diff = (a, b, ids) => ids.filter((id) => JSON.stringify(a.tiles[id]) !== JSON.stringify(b.tiles[id]));
    // tiles above b4 must not move; tiles below may shift only by b4's own growth
    const b4y = plain.tiles.b4?.y ?? 0;
    const above = others.filter((id) => plain.tiles[id].y < b4y);
    const below = others.filter((id) => plain.tiles[id].y > b4y);
    const shift = (a, b) => [...new Set(below.map((id) => b.tiles[id].y - a.tiles[id].y))];
    const sameSize = (a, b) => others.filter((id) => a.tiles[id].w !== b.tiles[id].w || a.tiles[id].h !== b.tiles[id].h || a.tiles[id].x !== b.tiles[id].x);
    res[`${width}-${theme}`] = {
      countsVsReach: { b4: [counts.b4, reach.b4], b4Tile: [counts.tiles.b4, reach.tiles.b4], aboveMoved: diff(counts, reach, above), otherSizeChanged: sameSize(counts, reach), belowShift: shift(counts, reach) },
      plainVsCounts: { b4Tile: [plain.tiles.b4, counts.tiles.b4], otherSizeChanged: sameSize(plain, counts), belowShift: shift(plain, counts) },
      open: { inside: open.inside, b4Tile: open.tiles.b4, otherSizeChanged: sameSize(reach, open), belowShift: shift(reach, open) },
    };
    await page.close();
  }
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})();
