/* LC-07: films the five map pairs and the composer's Map lens, at 1440 and 390, in Dusk and Exhibition (Noon in the URL).
   Run from the repo root with a dev server on :8080: node design/audits/lc/lc-07/film.cjs
   OUT=dir (default design/audits/lc/lc-07), ONLY=name,name, SUFFIX=-before, WIDTHS=1440,390, THEMES=dusk,noon. */
const { chromium } = require("playwright");
const BASE = "http://127.0.0.1:8080";
const OUT = process.env.OUT || "design/audits/lc/lc-07";
const SUFFIX = process.env.SUFFIX || "";
const WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const THEMES = (process.env.THEMES || "dusk,noon").split(",");
const NAME = { dusk: "dusk", noon: "exhibition" };

/* Where each view stands: the reference's own place (design/reference/language/source/shoot.cjs). */
const views = [
  { name: "composer-map", url: "/dev/kit/pages/sandbox?build=wd", at: "Ticket router", inner: true },
  { name: "composer-map-b", url: "/dev/kit/pages/sandbox?build=wd", at: "Routing accuracy", inner: true },
  { name: "p1-map", url: "/dev/kit/pages/connected?shot=page", map: true, at: "Copy and palette" },
  { name: "p2-map", url: "/dev/kit/pages/connected?shot=page", map: true, at: "Build and deploy" },
  { name: "m1-mv", url: "/dev/map-visualiser", scrollY: 0 },
  { name: "m2-mv", url: "/dev/map-visualiser", scrollY: 1000 },
  { name: "m3-mv", url: "/dev/map-visualiser", scrollY: 2400 },
];

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  for (const view of views.filter((v) => !process.env.ONLY || process.env.ONLY.split(",").includes(v.name)))
    for (const width of WIDTHS)
      for (const theme of THEMES) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const lens = view.name.startsWith("composer") ? "&lens=map" : "";
        const sep = view.url.includes("?") ? "&" : "?";
        await page.goto(`${BASE}${view.url}${sep}theme=${theme}${lens}`, { waitUntil: "networkidle", timeout: 90000 });
        await page.waitForTimeout(1500);
        if (view.map) {
          await page.getByRole("button", { name: "Map", exact: true }).first().click();
          await page.waitForTimeout(1500);
        }
        if (view.scrollY != null) {
          const y = width < 768 ? Math.round(view.scrollY * 0.45) : view.scrollY;
          for (let at = 0; at <= y; at += 300) {
            await page.evaluate((to) => window.scrollTo(0, to), at);
            await page.waitForTimeout(120);
          }
          await page.evaluate((to) => window.scrollTo(0, to), y);
          await page.waitForTimeout(800);
        }
        if (view.at) {
          await page.evaluate((text) => {
            const all = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent.trim() === text && !e.closest('[data-testid="map-measure"]'));
            const el = all.find((e) => e.closest('[data-testid="map-tile"], [data-moment-map], [data-testid="map-box-head"]')) ?? all[all.length - 1];
            if (!el) return;
            /* The map scrolls inside its own frame on a desktop: bring the text to the frame's top, then the frame to the window's. */
            let box = el.parentElement;
            while (box && !(box.scrollHeight > box.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
            if (box && box !== document.body && box !== document.documentElement) {
              box.scrollIntoView({ block: "start" });
              window.scrollBy(0, -120);
              box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
            } else {
              el.scrollIntoView({ block: "start" });
              window.scrollBy(0, -140);
            }
          }, view.at);
          await page.waitForTimeout(700);
        }
        await page.screenshot({ path: `${OUT}/${view.name}${SUFFIX}-${width}-${NAME[theme]}.png` });
        await page.close();
      }
  await browser.close();
})();
