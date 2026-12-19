/* LC-08 Part 3: films the 13 reference pairs again, as the reference's own script places them (design/reference/language/source/shoot.cjs),
   with nothing edited on the page. Run from the repo root with a dev server on :8080: node design/audits/lc/lc-08/film.cjs
   OUT=dir (default design/audits/lc/lc-08), ONLY=name,name, SHOTS=1440-dusk,1440-noon,390-dusk. Then pair.py puts each beside its Proposed picture. */
const { chromium } = require("playwright");
const BASE = "http://127.0.0.1:8080/dev/kit/pages/";
const OUT = process.env.OUT || "design/audits/lc/lc-08";
const SHOTS = (process.env.SHOTS || "1440-dusk,1440-noon,390-dusk").split(",").map((s) => { const [w, theme] = s.split("-"); return { width: Number(w), theme }; });
const NAME = { dusk: "dusk", noon: "exhibition" };

/* Where each view stands. A reference anchor that LC-01 to LC-07 renamed stands at its new words ("Sent with it" is "3 attached"). */
const views = [
  { name: "c1-inputs", url: "sandbox?build=wd", atRe: "^\\d+ attached$" },
  { name: "c2-untitled", url: "sandbox?build=wd", at: "Ticket router" },
  { name: "c3-menu", url: "sandbox?build=wd", at: "Ticket router", menu: 'button[aria-label="Step 3 options"]' },
  { name: "b1-step", url: "connected?shot=page", expand: true, at: "app/globals.css" },
  { name: "b1b-steps", url: "connected?shot=page", expand: true, at: "Homepage loads on a phone" },
  { name: "b2-window", url: "connected?shot=prompt&open=b4" },
  { name: "b2b-window", url: "connected?shot=prompt&open=b4", scrollWin: true },
  { name: "b3-result", url: "connected?shot=menus", at: "Open site" },
  { name: "p1-map", url: "connected?shot=page", map: true, mapAt: "Copy and palette" },
  { name: "p2-map", url: "connected?shot=page", map: true, mapAt: "Build and deploy" },
  { name: "m1-mv", url: "../../map-visualiser", scrollY: 0 },
  { name: "m2-mv", url: "../../map-visualiser", scrollY: 1000 },
  { name: "m3-mv", url: "../../map-visualiser", scrollY: 2400 },
];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  for (const v of views.filter((one) => !process.env.ONLY || process.env.ONLY.split(",").includes(one.name)))
    for (const { width, theme } of SHOTS) {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      await p.goto(`${BASE}${v.url}${v.url.includes("?") ? "&" : "?"}theme=${theme}`, { waitUntil: "networkidle", timeout: 90000 });
      await p.waitForTimeout(1500);
      if (v.map) { await p.getByRole("button", { name: "Map", exact: true }).first().click(); await p.waitForTimeout(1200); }
      if (v.expand) { const e = p.getByRole("button", { name: "Expand all" }); if (await e.count()) { await e.first().click(); await p.waitForTimeout(600); } }
      if (v.at || v.atRe)
        for (let k = 0; k < 12; k++) {
          const ok = await p.evaluate(([text, re]) => {
            const hit = (e) => (re ? new RegExp(re).test(e.textContent.trim()) : e.textContent.trim() === text);
            const all = [...document.querySelectorAll("body *")].filter((e) => !e.closest('[data-testid="map-measure"]'));
            /* A pattern stands at its first match (Step 1's "3 attached"); a text, as the reference did, at its last. */
            const el = re ? all.filter((e) => hit(e) && ![...e.children].some(hit))[0] : all.reverse().find(hit);
            if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -200); }
            return Boolean(el);
          }, [v.at, v.atRe]);
          if (ok) break;
          await p.evaluate(() => window.scrollBy(0, 600));
          await p.waitForTimeout(400);
        }
      if (v.scrollY != null) {
        const y = width < 768 ? Math.round(v.scrollY * 0.45) : v.scrollY;
        for (let at = 0; at <= y; at += 300) { await p.evaluate((to) => window.scrollTo(0, to), at); await p.waitForTimeout(150); }
        await p.evaluate((to) => window.scrollTo(0, to), y);
        await p.waitForTimeout(800);
      }
      if (v.mapAt)
        await p.evaluate((text) => {
          const all = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent.trim() === text && !e.closest('[data-testid="map-measure"]'));
          const el = all.find((e) => e.closest('[data-testid="map-tile"], [data-moment-map], [data-testid="map-box-head"]')) ?? all[all.length - 1];
          if (!el) return;
          let box = el.parentElement;
          while (box && !(box.scrollHeight > box.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
          if (box && box !== document.body && box !== document.documentElement) {
            box.scrollIntoView({ block: "start" });
            window.scrollBy(0, -120);
            box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
          } else { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -140); }
        }, v.mapAt);
      if (v.menu) { const m = p.locator(v.menu).first(); if (await m.count()) { await m.click(); await p.waitForTimeout(500); } }
      if (v.scrollWin) await p.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 99999; });
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${OUT}/${v.name}-${width}-${NAME[theme]}.png` });
      await p.close();
    }
  await browser.close();
})();
