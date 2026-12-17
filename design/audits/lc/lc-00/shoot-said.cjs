/* LC-00 copy: films each reference view with ?said=1 (no swaps). LC reference: films every Today/Proposed pair. Run from the repo root with a dev server on :8080: node design/reference/language/source/shoot.cjs (OUT=dir, ONLY=name,name, CHROME=path). */
const { chromium } = require("playwright");
const BASE = "http://127.0.0.1:8080/dev/kit/pages/";
const apply = async (p, ops, side) => p.evaluate(({ ops, side }) => {
  if (!document.getElementById("lang-css")) { const c = document.createElement("style"); c.id = "lang-css";
    c.textContent = ".lang-new{text-decoration:underline 1.5px dotted #EDEFEC;text-underline-offset:4px}.lang-chip{display:inline-flex;align-items:center;height:16px;padding:0 6px;border-radius:5px;box-shadow:inset 0 0 0 1px var(--c);color:var(--c)!important;font:10px/16px 'Geist Mono',ui-monospace,monospace;white-space:nowrap;text-decoration:none!important}.lang-muted{color:#A4AAA5!important}.lang-rep{outline:2px dashed #F07A6A!important;outline-offset:2px;border-radius:4px;background-color:rgba(240,122,106,.14)!important}"; document.head.appendChild(c); }
  const find = (o) => {
    const all = [...document.querySelectorAll("body *")].filter((el) => o.prefix ? el.textContent.trim().startsWith(o.text) : el.textContent.trim() === o.text);
    let d = all.filter((el) => !all.some((x) => x !== el && el.contains(x)));
    if (!d.length) { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.nodeValue.trim() === o.text) { const sp = document.createElement("span"); sp.textContent = t.nodeValue; t.replaceWith(sp); d.push(sp); } }
    if (o.nth != null) d = [d[o.nth]].filter(Boolean);
    return d.map((el) => { for (let i = 0; i < (o.up || 0); i++) el = el.parentElement; return el; });
  };
  let n = 0;
  for (const o of ops) {
    const els = find(o);
    for (const el of els) {
      n++;
      if (side === "today") { if (o.rep) el.classList.add("lang-rep"); continue; }
      if (o.remove) { el.remove(); continue; }
      el.textContent = ""; const sp = document.createElement("span"); sp.textContent = o.to; sp.className = "lang-new" + (o.muted ? " lang-muted" : ""); el.appendChild(sp);
    }
  }
  return n;
}, { ops, side });

const POST = {
composer: `(() => {
  const G = "rgb(93, 202, 165)";
  const chip = (el, c) => { el.classList.add("lang-chip"); el.style.setProperty("--c", c); };
  document.querySelectorAll('[data-testid="inner-card-number"]').forEach((n) => { const row = n.parentElement; const t = row.nextElementSibling; if (t && t.tagName === "SPAN") { row.style.alignItems = "center"; row.appendChild(t); } });
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const hits = []; let t;
  while ((t = w.nextNode())) if (t.nodeValue.includes("routing-plan.md") && !t.parentElement.closest("button")) hits.push(t);
  for (const t of hits) {
    if (t.nodeValue.trim() === "routing-plan.md") { const sp = document.createElement("span"); sp.textContent = "routing-plan.md"; t.replaceWith(sp); chip(sp, G); continue; }
    const parts = t.nodeValue.split("routing-plan.md"); const frag = document.createDocumentFragment();
    parts.forEach((p, i) => { frag.append(p); if (i < parts.length - 1) { const sp = document.createElement("span"); sp.textContent = "routing-plan.md"; chip(sp, G); sp.style.verticalAlign = "1px"; frag.append(sp); } });
    t.replaceWith(frag);
  }
  document.querySelectorAll('[data-testid="inner-card-number"]').forEach((n) => {
    const row = n.parentElement; const title = row.lastElementChild; if (!title || title === n) return;
    let sib = row.nextElementSibling; while (sib) { const d = title.getBoundingClientRect().left - sib.getBoundingClientRect().left; if (d > 0) sib.style.paddingLeft = d + "px"; sib = sib.nextElementSibling; }
    const chipEl = title.querySelector(".lang-chip") || (title.classList.contains("lang-chip") ? title : null);
    if (title.textContent.trim() === "routing-plan.md") {
      title.textContent = "routing-plan.md"; title.className = ""; title.style.color = G; title.style.fontSize = "15px"; title.style.fontWeight = "500";
      const u = document.createElement("span"); u.textContent = "Used in Step 2 and Step 5"; u.style.cssText = "margin-left:auto;font-size:13px;color:#8C938E"; row.appendChild(u); row.style.flex = "1";
      const tile = row.parentElement; tile.style.boxShadow = "inset 2px 0 0 " + G;
      if (!row.querySelector('[data-testid="drag-handle-slot"]')) { const sl = document.createElement("span"); sl.style.cssText = "width:16px;flex-shrink:0"; row.prepend(sl); }
      const ref = [...document.querySelectorAll('[data-testid="inner-card-number"]')].map((x) => x.parentElement.parentElement).find((t) => t !== tile && t.textContent.includes("categories.png"));
      if (ref) { const cs = getComputedStyle(ref); tile.style.padding = cs.padding; tile.style.minHeight = ref.getBoundingClientRect().height + "px"; tile.style.boxSizing = "border-box"; tile.style.display = "flex"; tile.style.flexDirection = "column"; tile.style.justifyContent = "center"; }
    }
  });
  [...document.querySelectorAll("body *")].filter((e) => !e.children.length || e.classList.contains("lang-new") || e.querySelector(".lang-new")).forEach((e) => {
    const t = e.textContent.trim(); if ((t === "3 attached" || t === "Output") && e.closest("div") && e.getBoundingClientRect().height < 30) { const host = e.classList.contains("lang-new") ? e.parentElement : e; host.style.marginTop = "14px"; host.style.marginBottom = "2px"; }
  });
})()`,
page: `(() => {
  document.querySelectorAll('button[aria-label*=", Used in Step"]').forEach((b) => {
    const c = getComputedStyle(b).color; let tile = b.parentElement;
    while (tile && ![...tile.querySelectorAll("*")].some((e) => e.textContent.trim() === "Response")) tile = tile.parentElement;
    if (!tile) return;
    const r = [...tile.querySelectorAll("*")].find((e) => e.textContent.trim() === "Response" && !e.children.length);
    if (r && tile.textContent.length < 2000) { r.style.color = c; r.style.fontWeight = "500"; }
  });
  const ocs = [...document.querySelectorAll("body *")].filter((e) => e.textContent.trim() === "Open code"); const oc = ocs[0];
  if (oc) { const row = oc.parentElement; row.style.display = "flex"; oc.style.marginLeft = "auto"; console.log("oc", oc.tagName, row.tagName, row.children.length); }
  document.querySelectorAll("button[data-edge-tab]").forEach((b) => { const m = (b.getAttribute("data-edge-tab") || "").match(/b([0-9]+)$/); const t = b.textContent.trim(); if (m && !t.startsWith("Step")) { const leaf = [...b.querySelectorAll("*")].reverse().find((e) => e.textContent.trim() === t) || b; leaf.textContent = "Step " + m[1] + " · " + t; b.style.maxWidth = "none"; } });
})()`,
win: `(() => {
  const chip = (el, c) => { el.classList.add("lang-chip"); el.style.setProperty("--c", c); };
  const span = (t) => [...document.querySelectorAll("span.lang-new")].find((e) => e.textContent === t);
  const s2 = span("Step 2 · Homepage copy"), s3 = span("Step 3 · Set up the repo"), s9 = span("Step 9 · Deploy");
  if (s2) chip(s2, "rgb(240, 153, 123)"); if (s3) chip(s3, "rgb(175, 169, 236)");
  if (s2 && s3) { const a = s2.parentElement, b2 = s3.parentElement; a.style.margin = b2.style.margin = "0"; const list = a.parentElement; if (list === b2.parentElement) { const box = document.createElement("div"); box.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:10px"; a.before(box); box.append(a, b2); } }
  const ub = [...document.querySelectorAll("body *")].find((e) => e.textContent.trim() === "Used by" && !e.children.length);
  const resp = [...document.querySelectorAll("body *")].find((e) => e.textContent.trim() === "Response" && !e.children.length);
  if (ub && resp && s9) {
    let row = ub.parentElement;
    const holder = document.createElement("span"); holder.style.cssText = "display:inline-flex;align-items:center;gap:8px;margin-left:12px;font-size:13px;font-weight:400;color:#8C938E";
    holder.append("Used in"); const c = document.createElement("span"); c.textContent = "Step 9 · Deploy"; chip(c, "rgb(239, 159, 39)"); holder.append(c);
    resp.appendChild(holder); resp.style.display = "flex"; resp.style.alignItems = "center";
    let e = row; row.remove(); 
  }
  document.querySelectorAll("div").forEach((d) => { if (!d.textContent.trim() && !d.querySelector("img,svg,textarea,input,button,canvas") && d.offsetHeight > 0 && d.offsetHeight < 80) d.remove(); });
})()`,
};

POST.mv = `(() => {
  const C = { "iht-rules-2026-27.md": ["#1F8A66", "Step 4 and Step 6"], "estates-clean.csv": ["#B4502E", "Step 6 and Step 12"], "src/engine/iht.ts": ["#5B54C4", "Steps 8, 9, 10, 12 and 14"], "tests/edge-cases.test.ts": ["#A86A00", "Step 14"], "src/engine/gifts.ts": ["#2D6FB5", "Step 14"], "iht-desk-calculator.html": ["#A8407F", "Step 19"] };
  const alias = { "iht.ts": "src/engine/iht.ts", "gifts.ts": "src/engine/gifts.ts" };
  const chip = (el, c) => { el.classList.add("lang-chip"); el.style.setProperty("--c", c); };
  const tileOf = (e) => { while (e && e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && e.offsetHeight > 50 && e.offsetWidth > 300) return e; e = e.parentElement; } return null; };
  for (const [name, [c, used]] of Object.entries(C)) {
    const t = [...document.querySelectorAll("body *")].find((e) => !e.children.length && e.textContent.trim() === name);
    if (!t) continue; t.style.color = c; const tile = tileOf(t); if (!tile) continue;
    tile.style.boxShadow = "inset 3px 0 0 " + c;
    const u = document.createElement("div"); u.textContent = "Used in " + used; tile.style.position = "relative";
    u.style.cssText = "position:absolute;top:12px;right:14px;font-size:12px;line-height:16px;color:" + c; tile.appendChild(u);
  }
  const names = [...Object.keys(C), ...Object.keys(alias)].sort((a, b) => b.length - a.length);
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const nodes = []; let n;
  while ((n = w.nextNode())) if (n.nodeValue.length > 40 && names.some((x) => n.nodeValue.includes(x)) && !n.parentElement.closest(".lang-chip,pre,code")) nodes.push(n);
  for (const node of nodes) {
    let parts = [node.nodeValue];
    for (const name of names) parts = parts.flatMap((p) => typeof p !== "string" ? [p] : p.split(name).flatMap((q, i, arr) => i < arr.length - 1 ? [q, { name }] : [q]));
    const frag = document.createDocumentFragment();
    for (const p of parts) { if (typeof p === "string") frag.append(p); else { const sp = document.createElement("span"); sp.textContent = p.name; chip(sp, C[alias[p.name] || p.name][0]); sp.style.verticalAlign = "1px"; frag.append(sp); } }
    node.replaceWith(frag);
  }
  document.querySelectorAll("div").forEach((d) => { if (!d.textContent.trim() && !d.querySelector("img,svg,button,canvas,select") && d.offsetHeight > 0 && d.offsetHeight < 40 && d.offsetWidth < 900) d.remove(); });
})()`;
const agentOps = [
  { text: "Read each new ticket", prefix: true, nth: 0, up: 1, remove: true, rep: true },
  { text: "Add a prompt to this agent", to: "Add a prompt", rep: true },
  { text: "1 prompt", up: 1, remove: true, rep: true },
  { text: "Passed 38 of 40 rounds · since 2 Nov", to: "Passed 38 of 40 · since 2 Nov" },
  { text: "Last used 2 Nov 2026", up: 1, remove: true, rep: true },
];
const step1Ops = [
    { text: "Sent with it", to: "3 attached" },
    { text: "Part of Step 1", remove: true, rep: true },
    { text: "Output", nth: 1, remove: true, rep: true },
    { text: "Length: 3 messages", to: "3 messages" } ];
const resultOps = [
    { text: "Result · Deployed app or website", to: "Result · Deployed app" },
    { text: "crumb-bakery.vercel.appDeployed app", up: 1, remove: true, rep: true },
    { text: "a deployed app · from step 9", to: "From Step 9", rep: true },
    { text: "Open result", to: "Open site" } ];
POST.mappre = `(() => {
  const tileOf = (e) => { while (e && e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && e.offsetHeight > 40 && e.offsetWidth > 500 && e.offsetWidth < 800) return e; e = e.parentElement; } return null; };
  const want = { "Brand brief": 1, "Homepage copy": 2, "Set up the repo": 3, "Build the homepage": 4, "app/globals.css": 5 };
  const leaves = [...document.querySelectorAll("body *")].filter((e) => !e.children.length);
  for (const [title, n] of Object.entries(want)) { const all = leaves.filter((e) => e.textContent.trim() === title); const el = all[all.length - 1]; const tile = el && tileOf(el); if (tile) tile.dataset.langStep = n; }
})()`;
POST.mappost = `(() => {
  const chip = (el, c) => { el.classList.add("lang-chip"); el.style.setProperty("--c", c); };
  const uses = { 1: ["rgb(93, 202, 165)", "Step 2 · Homepage copy"], 2: ["rgb(240, 153, 123)", "Step 4 · Build the homepage"], 3: ["rgb(175, 169, 236)", "Step 4 · Build the homepage"], 4: ["rgb(239, 159, 39)", "Step 9 · Deploy"] };
  for (const [n, [c, to]] of Object.entries(uses)) {
    const tile = document.querySelector('[data-lang-step="' + n + '"]'); if (!tile) continue;
    const titleLeft = [...tile.querySelectorAll("*")].find((e) => !e.children.length && e.textContent.trim() === "Prompt");
    const row = document.createElement("div"); row.style.cssText = "display:flex;align-items:center;gap:8px;font-size:12px;color:#8C938E;margin:6px 0 2px";
    row.append("Used in"); const sp = document.createElement("span"); sp.textContent = to; chip(sp, c); row.append(sp);
    const resp = [...tile.querySelectorAll("*")].find((e) => !e.children.length && e.textContent.trim() === "Response");
    if (resp) { resp.style.color = c; resp.style.fontWeight = "500"; }
    tile.appendChild(row); if (titleLeft) row.style.paddingLeft = (titleLeft.getBoundingClientRect().left - tile.getBoundingClientRect().left) + "px";
  }
  document.querySelectorAll("section div").forEach((d) => { if (!d.textContent.trim() && !d.querySelector("img,svg,button,canvas") && d.offsetHeight > 0 && d.offsetHeight < 40) d.remove(); });
})()`;
const mvOps = [
  { text: "2 sent with it · 1 output", to: "2 attached", rep: true },
  { text: "1 output", up: 0, remove: true, rep: true },
  { text: "1 sent with it", to: "1 attached" },
  { text: "1 variable · 1 output", to: "1 variable", rep: true },
  { text: "Generated with Claude Code", remove: true, rep: true },
  { text: "Generated with Cursor", remove: true, rep: true },
  { text: "Generated with Codex", remove: true, rep: true },
  { text: "4 test cases · Last used 26 Nov 2026", to: "4 test cases", rep: true },
  { text: "Passed 4 of 4 rounds · since 26 Nov", to: "Passed 4 of 4 · since 26 Nov" },
  { text: "Passed 12 of 12 rounds · since 1 Dec", to: "Passed 12 of 12 · since 1 Dec" },
  { text: "Last used 1 Dec 2026", remove: true, rep: true },
  { text: "1 prompt", remove: true, rep: true },
  { text: "When a calculation is saved, draft", prefix: true, nth: 0, up: 1, remove: true, rep: true } ];
const bpMapOps = [
  { text: "What it built", up: 2, remove: true, rep: true },
  { text: "Generated with Claude Code", remove: true, rep: true },
  { text: "Brand brief", nth: 1, remove: true, rep: true },
  { text: "Set up the repo", nth: 1, remove: true, rep: true } ];
const views = [
  { name: "c1-inputs", post: "composer", url: "sandbox?build=wd&theme=dusk", at: "Sent with it", ops: [
    { text: "Sent with it", to: "3 attached" },
    { text: "Part of Step 1", remove: true, rep: true },
    { text: "Output", nth: 1, remove: true, rep: true },
    { text: "Length: 3 messages", to: "3 messages" } ] },
  { name: "c2-untitled", post: "composer", url: "sandbox?build=wd&theme=dusk", at: "Ticket router",
    before: [{ text: "Build the router", to: "Build the router from routing-plan.md. Read each" }],
    ops: [...step1Ops, { text: "Build the router from routing-plan.md. Read each", remove: true, rep: true }, ...agentOps] },
  { name: "c3-menu", post: "composer", url: "sandbox?build=wd&theme=dusk", at: "Ticket router", menu: 'button[aria-label="Step 3 options"]',
    ops: [...step1Ops, ...agentOps, { text: "Remove step", to: "Remove" }] },
  { name: "b1-step", post: "page", url: "connected?shot=page&theme=dusk", expand: true, at: "Code · CSS · 8 lines", ops: [
    { text: "Length: 3 messages", to: "3 messages" },
    { text: "What it built", up: 2, remove: true, rep: true },
    { text: "Generated with Claude Code", remove: true, rep: true },
    { text: "Code · CSS · 8 lines", to: "Code · CSS", rep: true },
    { text: "Show less", remove: true, rep: true } ] },
  { name: "b1b-steps", post: "page", url: "connected?shot=page&theme=dusk", expand: true, at: "Homepage loads on a phone", ops: [
    { text: "Show less", remove: true, rep: true },
    { text: "3 test cases · Last used 6 Oct 2026", to: "3 test cases", rep: true },
    { text: "Generated with Claude Code", remove: true, rep: true },
    { text: "Passed 3 of 3 rounds · since 6 Oct", to: "Passed 3 of 3 · since 6 Oct" },
    { text: "MCP server", remove: true, rep: true },
    ...resultOps ] },
  { name: "b2-window", post: "win", url: "connected?shot=prompt&open=b4&theme=dusk", ops: [
    { text: "4 · Prompt", to: "Step 4 · Prompt" },
    { text: "Session 4 · Claude Code · 6 Oct 2026 · Step 1 of 6", to: "Session 4 · Claude Code · 6 Oct 2026 · 1 of 6" },
    { text: "Copy prompt", to: "Copy", rep: true },
    { text: "What the app added", to: "What Claude Code added" },
    { text: "Sent from", up: 1, remove: true, rep: true },
    { text: "It could see", to: "Could see" }, { text: "Connectors used", to: "Connectors" },
    { text: "Uses", remove: true, rep: true }, { text: "Output of 2 · Homepage copy", remove: true, rep: true }, { text: "Output of 3 · Set up the repo", remove: true, rep: true },
    { text: "9 · Deploy", to: "Step 9 · Deploy" },
    { text: "Before you send it", to: "Paste before you send it" },
    { text: "Paste in: what step 2 gave you", to: "Step 2 · Homepage copy", rep: true },
    { text: "Paste in: what step 3 gave you", to: "Step 3 · Set up the repo", rep: true },
    { text: "Comment on Step 4", to: "Comment", rep: true },
    { text: "3 comments", nth: 1, remove: true, rep: true } ] },
  { name: "b3-result", url: "connected?shot=menus&theme=dusk", at: "Open result", ops: resultOps },
  { name: "m1-mv", url: "../../map-visualiser", post: "mv", scrollY: 0, ops: mvOps },
  { name: "m2-mv", url: "../../map-visualiser", post: "mv", scrollY: 1000, ops: mvOps },
  { name: "m3-mv", url: "../../map-visualiser", post: "mv", scrollY: 2400, ops: mvOps },
  { name: "p1-map", url: "connected?shot=page&theme=dusk", map: true, pre: "mappre", post: "mappost", mapAt: "Copy and palette", ops: bpMapOps },
  { name: "p2-map", url: "connected?shot=page&theme=dusk", map: true, pre: "mappre", post: "mappost", mapAt: "Build and deploy", ops: bpMapOps },
];
views.splice(6, 0, { ...views[5], name: "b2b-window", scrollWin: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  for (const v of views.filter((v) => !process.env.ONLY || process.env.ONLY.split(',').includes(v.name))) for (const side of ["said"]) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto(BASE + v.url + (v.url.includes("?") ? "&" : "?") + "said=1", { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(1500);
    if (v.map) { await p.getByRole("button", { name: "Map", exact: true }).click(); await p.waitForTimeout(1200); }
    if (v.expand) { await p.getByRole("button", { name: "Expand all" }).click(); await p.waitForTimeout(600); }
    
    if (v.at) for (let k = 0; k < 12; k++) { const ok = await p.evaluate(([t, OFF]) => { const el = [...document.querySelectorAll("body *")].reverse().find((e) => e.textContent.trim() === t); if (el) { el.scrollIntoView({ block: "start" }); window.scrollBy(0, -OFF); } return !!el; }, [v.at, v.off || 200]); if (ok) break; await p.evaluate(() => window.scrollBy(0, 600)); await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    if (v.scrollY != null) { for (let y = 0; y <= v.scrollY; y += 300) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(150); } await p.waitForTimeout(800); }
    if (v.mapAt) { await p.evaluate((t) => { const h = [...document.querySelectorAll("body *")].reverse().find((e) => e.textContent.trim() === "4 sessions · 9 steps · 3–6 Oct"); h.scrollIntoView({ block: "start" }); window.scrollBy(0, -20);
      const sec = [...document.querySelectorAll("section")].find((x) => x.scrollHeight > x.clientHeight + 50); const el = [...sec.querySelectorAll("*")].reverse().find((e) => e.textContent.trim() === t);
      sec.scrollTop = el.getBoundingClientRect().top - sec.getBoundingClientRect().top + sec.scrollTop - 16; }, v.mapAt); await p.waitForTimeout(500); }
    
    if (v.menu) { await p.locator(v.menu).click(); await p.waitForTimeout(500); }
    const n = await p.evaluate(() => [...document.querySelectorAll("[data-said]")].map((e) => e.getAttribute("data-said")));
    const present = await p.evaluate((ops) => ops.filter((o) => o.rep).map((o) => { const all = [...document.querySelectorAll("body *")].filter((el) => o.prefix ? el.textContent.trim().startsWith(o.text) : el.textContent.trim() === o.text); const d = all.filter((el) => !all.some((x) => x !== el && el.contains(x))); return o.text.slice(0, 50) + " = " + (o.nth != null ? (d[o.nth] ? 1 : 0) : d.length); }), v.ops);
    console.log(v.name, "said:", JSON.stringify(n), "ref lines present:", JSON.stringify(present));
    
    await p.waitForTimeout(200);
    if (v.scrollWin) await p.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 99999; });
    await p.screenshot({ path: `${process.env.OUT || "design/audits/lc/shots"}/${v.name}-${side}.jpg`, type: "jpeg", quality: 90 }); await p.close();
  }
  await b.close();
})();
