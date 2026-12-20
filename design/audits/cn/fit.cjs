/* CN-00 Part 1: the fit check, used by every CN prompt (README, "Fit rules", F1 to F3 and F8).

   Run from the repo root with a dev server on :8080 (`npx vite --port 8080`):

     node design/audits/cn/fit.cjs --before|--after --prompt cn-02 --page build-page --url "connected?shot=page" \
       --sel '[data-testid="byline-rebuilt-from"]' [--sel …] [--host '<css>'] [--expand]
     node design/audits/cn/fit.cjs --before --all --prompt baseline        every page of the reference, into design/audits/cn/baseline/

   Options: --widths 1440,1180,900,390 (default all four), --themes dusk,noon (default both; noon is Exhibition), --only a,b (with
   --all, those pages), --out <dir> (default design/audits/cn/<prompt>), --base <fit.json> (what --after compares against; default
   design/audits/cn/baseline/fit.json), --base-url (default http://127.0.0.1:8080/dev/kit/pages/), CHROME=<path> for the browser.

   Every page is opened with `fluid=1`, so the dev page is drawn at the window's own width, as the site is. For each width and theme
   it films the whole page, then records:
     - the page: its width, its scroll width and height;
     - its regions: every header, nav, main, aside, section, footer, [role=region] and [data-testid] that is drawn, by a stable key;
     - each addition (an element matching a --sel): its box, its host's box (--host, else the nearest ancestor with two or more
       element children), the boxes of the host's other children, and the computed font size, weight, colour and margins of the
       addition beside each sibling's, the host heading's and the host's own gaps.
   It flags:
     overflow      the addition leaves its host's box, or the page scrolls sideways where the base did not
     gap           a gap from the addition to a neighbour that is none of the host's own gaps (1px either way)
     type          a font size or weight above the host heading's
     primaries     more than one primary button (the --action fill) in the addition's region
     moved         (--after) a region whose left edge or width differs from the base by more than 1px
   and writes <out>/fit.json and the pictures <out>/<page>-<width>-<theme>-<before|after>.jpg. It exits 0 whatever it finds: the
   flags are for the prompt's Fit table, not a gate. */

const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "../../..");

/* The reference's views (design/reference/connectivity/README.md), by the dev page each one is drawn on. The scratch OpenBuilds page
   is `vision-openbuilds` now (CN-00 Part 1). */
const REFERENCE_PAGES = [
  { page: "build-page", url: "connected?shot=page", views: ["build-top", "build-rebuild", "menu", "watch", "variants", "map"] },
  { page: "build-steps", url: "connected?shot=page", expand: true, views: ["build-step"] },
  { page: "window", url: "connected?shot=prompt&open=b4", views: ["window"] },
  { page: "comments", url: "connected?shot=comments", views: ["comments", "embed"] },
  { page: "comment-box", url: "connected?shot=comments&box=quote", views: ["mention"] },
  { page: "list", url: "connected?shot=list", views: ["source-change"] },
  { page: "topic", url: "connected?shot=post&view=openbuilds", views: ["topic"] },
  { page: "home", url: "vision-home", views: ["home", "home-answer"] },
  { page: "openbuilds", url: "vision-openbuilds", views: ["openbuilds"] },
  { page: "space", url: "vision-openbuilds?view=space", views: ["space"] },
  { page: "builds", url: "vision-builds-table", views: ["builds-filter", "topic-page", "search"] },
  { page: "library", url: "vision-library", views: ["library"] },
  { page: "activity", url: "activity", views: ["activity"] },
  { page: "profile", url: "profile", views: ["profile"] },
  { page: "drafts", url: "vision-drafts", views: ["drafts"] },
  { page: "composer", url: "sandbox?build=wd", views: ["composer"] },
  { page: "lineage", url: "lineage", views: ["lineage-notes"] },
];

const THEME_NAME = { dusk: "dusk", noon: "exhibition" };

function parseArgs(argv) {
  const out = { sel: [], widths: [1440, 1180, 900, 390], themes: ["dusk", "noon"] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => argv[++i];
    if (arg === "--before" || arg === "--after") out.mode = arg.slice(2);
    else if (arg === "--all") out.all = true;
    else if (arg === "--expand") out.expand = true;
    else if (arg === "--sel") out.sel.push(next());
    else if (arg === "--host") out.host = next();
    else if (arg === "--prompt") out.prompt = next();
    else if (arg === "--page") out.page = next();
    else if (arg === "--url") out.url = next();
    else if (arg === "--out") out.out = next();
    else if (arg === "--base") out.base = next();
    else if (arg === "--base-url") out.baseUrl = next();
    else if (arg === "--only") out.only = next().split(",");
    else if (arg === "--widths") out.widths = next().split(",").map(Number);
    else if (arg === "--themes") out.themes = next().split(",");
    else throw new Error(`fit.cjs: unknown argument ${arg}`);
  }
  if (!out.mode) throw new Error("fit.cjs: say --before or --after");
  if (!out.prompt) throw new Error("fit.cjs: say --prompt <cn-nn>");
  if (!out.all && !out.url) throw new Error("fit.cjs: say --url <dev-kit address> (or --all)");
  return out;
}

const withParams = (url, extra) => `${url}${url.includes("?") ? "&" : "?"}${extra}`;

/* Runs in the page: the regions, and for each addition its host, siblings, styles and flags. */
function measure({ sel, host: hostSel }) {
  const box = (e) => {
    const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const drawn = (e) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const styleOf = (e) => {
    const cs = getComputedStyle(e);
    return { fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight) || 400, color: cs.color, marginTop: cs.marginTop, marginBottom: cs.marginBottom, marginLeft: cs.marginLeft, marginRight: cs.marginRight };
  };
  /* The text style of an element: its first drawn text-bearing descendant's, else its own. */
  const textStyleOf = (e) => {
    const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) if (node.nodeValue.trim() && node.parentElement && drawn(node.parentElement)) return styleOf(node.parentElement);
    return styleOf(e);
  };

  const keys = new Map();
  const keyOf = (e) => {
    const base = e.dataset.testid ? `testid:${e.dataset.testid}` : `${e.tagName.toLowerCase()}${e.getAttribute("aria-label") ? `[${e.getAttribute("aria-label")}]` : ""}${e.id ? `#${e.id}` : ""}`;
    const n = keys.get(base) ?? 0;
    keys.set(base, n + 1);
    return n ? `${base}~${n}` : base;
  };
  const regions = [...document.querySelectorAll("header, nav, main, aside, section, footer, [role=region], [data-testid]")]
    .filter(drawn)
    .slice(0, 400)
    .map((e) => ({ key: keyOf(e), ...box(e) }));

  const rootStyle = getComputedStyle(document.documentElement);
  const probe = document.createElement("span");
  probe.style.background = rootStyle.getPropertyValue("--action").trim() || "transparent";
  document.body.appendChild(probe);
  const actionFill = getComputedStyle(probe).backgroundColor;
  probe.remove();

  const hostOf = (e) => {
    if (hostSel) {
      const h = e.closest(hostSel);
      if (h && h !== e) return h;
    }
    let h = e.parentElement;
    while (h && h !== document.body && [...h.children].filter(drawn).length < 2) h = h.parentElement;
    return h ?? document.body;
  };
  const regionOf = (e) => e.closest("section, aside, main, [role=region], [role=dialog]") ?? document.body;
  const headingOf = (host) => {
    for (let at = host; at && at !== document.documentElement; at = at.parentElement) {
      const h = at.querySelector("h1, h2, h3, h4, h5, h6, [role=heading]");
      if (h && drawn(h)) return h;
    }
    return null;
  };
  /* The gaps between a host's drawn children, along its main axis. */
  const gapsOf = (children, row) => {
    const gaps = [];
    for (let i = 1; i < children.length; i++) {
      const a = children[i - 1].getBoundingClientRect();
      const b = children[i].getBoundingClientRect();
      gaps.push(Math.round(row ? b.left - a.right : b.top - a.bottom));
    }
    return gaps;
  };

  const additions = [];
  for (const selector of sel) {
    for (const e of document.querySelectorAll(selector)) {
      if (!drawn(e)) continue;
      const host = hostOf(e);
      const kids = [...host.children].filter(drawn);
      const own = kids.find((k) => k === e || k.contains(e)) ?? e;
      const hostStyle = getComputedStyle(host);
      const row = hostStyle.display.includes("flex") ? !hostStyle.flexDirection.startsWith("column") : false;
      const siblings = kids.filter((k) => k !== own);
      const allGaps = gapsOf(kids, row);
      const at = kids.indexOf(own);
      const neighbourGaps = [at > 0 ? allGaps[at - 1] : null, at >= 0 && at < allGaps.length ? allGaps[at] : null].filter((g) => g !== null);
      /* The host's own gaps: between its other children, else its CSS gap when it has only one other. */
      const cssGap = parseFloat(row ? hostStyle.columnGap : hostStyle.rowGap);
      const hostGaps = siblings.length >= 2 ? gapsOf(siblings, row) : Number.isFinite(cssGap) ? [Math.round(cssGap)] : [];
      const heading = headingOf(host);
      const mine = textStyleOf(e);
      const headingStyle = heading ? textStyleOf(heading) : null;
      const primaries = [...regionOf(e).querySelectorAll("button, a")].filter((b) => drawn(b) && getComputedStyle(b).backgroundColor === actionFill && actionFill !== "rgba(0, 0, 0, 0)").length;
      const eb = e.getBoundingClientRect();
      const hb = host.getBoundingClientRect();
      const flags = [];
      if (eb.left < hb.left - 1 || eb.right > hb.right + 1 || eb.top < hb.top - 1 || eb.bottom > hb.bottom + 1 || e.scrollWidth > e.clientWidth + 1) flags.push("overflow");
      if (hostGaps.length && neighbourGaps.some((g) => !hostGaps.some((h) => Math.abs(h - g) <= 1))) flags.push("gap");
      if (headingStyle && (mine.fontSize > headingStyle.fontSize || mine.fontWeight > headingStyle.fontWeight)) flags.push("type");
      if (primaries > 1) flags.push("primaries");
      additions.push({
        selector,
        text: e.textContent.trim().slice(0, 80),
        box: box(e),
        host: { tag: host.tagName.toLowerCase(), testid: host.dataset.testid ?? null, box: box(host), direction: row ? "row" : "column", gaps: hostGaps },
        siblings: siblings.map((s) => ({ tag: s.tagName.toLowerCase(), testid: s.dataset.testid ?? null, box: box(s), style: textStyleOf(s) })),
        style: mine,
        heading: heading ? { text: heading.textContent.trim().slice(0, 60), style: headingStyle } : null,
        neighbourGaps,
        primaries,
        flags,
      });
    }
  }

  return {
    page: { width: innerWidth, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight },
    regions,
    additions,
  };
}

/* The regions that moved sideways: same key, left edge or width more than 1px apart. */
function movedRegions(regions, base) {
  if (!base) return [];
  const before = new Map(base.regions.map((r) => [r.key, r]));
  return regions.filter((r) => {
    const was = before.get(r.key);
    return was && (Math.abs(was.x - r.x) > 1 || Math.abs(was.w - r.w) > 1);
  }).map((r) => ({ key: r.key, was: before.get(r.key), now: { x: r.x, y: r.y, w: r.w, h: r.h } }));
}

async function film(browser, opts, target, base) {
  const runs = [];
  for (const width of opts.widths)
    for (const theme of opts.themes) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const url = `${opts.baseUrl}${withParams(target.url, `theme=${theme}&fluid=1`)}`;
      try {
        await page.goto(url, { waitUntil: "networkidle", timeout: 90000 });
      } catch {
        /* a page that keeps a socket open never goes idle; what is drawn is measured */
      }
      await page.waitForSelector('[data-design-ready="true"], [data-testid="connected-shot"]', { timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      if (target.expand) {
        const all = page.getByRole("button", { name: "Expand all" });
        if (await all.count()) {
          await all.first().click();
          await page.waitForTimeout(600);
        }
      }
      const found = await page.evaluate(measure, { sel: target.sel ?? [], host: target.host ?? null });
      const picture = `${target.page}-${width}-${THEME_NAME[theme]}-${opts.mode}.jpg`;
      await page.screenshot({ path: path.join(opts.out, picture), type: "jpeg", quality: 60, fullPage: true });
      await page.close();

      const was = base?.runs?.find((r) => r.page === target.page && r.width === width && r.theme === theme) ?? null;
      const flags = new Set(found.additions.flatMap((a) => a.flags));
      const sideways = found.page.scrollWidth > found.page.width + 1;
      if (sideways && !(was && was.page.scrollWidth > was.page.width + 1) && opts.mode === "after") flags.add("overflow");
      const moved = opts.mode === "after" ? movedRegions(found.regions, was) : [];
      if (moved.length) flags.add("moved");
      runs.push({ page: target.page, views: target.views ?? [], url: target.url, width, theme: THEME_NAME[theme] === "exhibition" ? "noon" : theme, picture, ...found, sideways, moved, grew: was ? found.page.scrollHeight - was.page.scrollHeight : null, flags: [...flags] });
      console.log(`${target.page} ${width} ${THEME_NAME[theme]}: ${flags.size ? [...flags].join(", ") : "holds"}`);
    }
  return runs;
}

(async () => {
  const opts = parseArgs(process.argv.slice(2));
  opts.baseUrl = opts.baseUrl ?? "http://127.0.0.1:8080/dev/kit/pages/";
  opts.out = path.resolve(ROOT, opts.out ?? `design/audits/cn/${opts.prompt}`);
  fs.mkdirSync(opts.out, { recursive: true });
  const basePath = path.resolve(ROOT, opts.base ?? "design/audits/cn/baseline/fit.json");
  const base = opts.mode === "after" && fs.existsSync(basePath) ? JSON.parse(fs.readFileSync(basePath, "utf8")) : null;

  const targets = opts.all
    ? REFERENCE_PAGES.filter((p) => !opts.only || opts.only.includes(p.page)).map((p) => ({ ...p, sel: opts.sel, host: opts.host }))
    : [{ page: opts.page ?? "page", url: opts.url, expand: opts.expand, sel: opts.sel, host: opts.host }];

  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  const runs = [];
  for (const target of targets) runs.push(...(await film(browser, opts, target, base)));
  await browser.close();

  const file = path.join(opts.out, "fit.json");
  /* A later run of one page keeps the other pages' runs already in the file. */
  const kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")).runs.filter((r) => !runs.some((n) => n.page === r.page && n.width === r.width && n.theme === r.theme && opts.mode === (r.mode ?? opts.mode))) : [];
  const all = [...kept, ...runs.map((r) => ({ mode: opts.mode, ...r }))];
  fs.writeFileSync(file, `${JSON.stringify({ prompt: opts.prompt, base: base ? path.relative(ROOT, basePath) : null, runs: all }, null, 1)}\n`);
  console.log(`wrote ${path.relative(ROOT, file)}: ${runs.length} runs, ${runs.filter((r) => r.flags.length).length} flagged`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
