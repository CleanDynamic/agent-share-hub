const LIBSRC = require("fs").readFileSync(__dirname + "/lib.js", "utf8"); /* VIEWS=./views3.js films the opened states */
const K = "http://127.0.0.1:8080/dev/kit/pages/";
const grab = async (p) => { const q = await p.context().browser().newPage(); await q.goto(K + "connected?shot=use-this&theme=dusk", { waitUntil: "networkidle" }); await q.waitForTimeout(800); await q.addScriptTag({ content: LIBSRC });
  const html = await q.evaluate(() => { const a = L("Step 4 changed after @kofi suggested this, so all three are shown. Pick one, or edit."); const b = [...document.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.startsWith("After posting"))[0]; return common(a, b).outerHTML; }); await q.close(); return html; };
const expand = async (p) => { await p.getByRole("button", { name: "Expand all" }).click(); await p.waitForTimeout(500); };
module.exports = [
{ name: "source-change", url: "connected?shot=list&theme=dusk", today: false,
  prep: async (p) => { const html = await grab(p); await p.evaluate((html) => {
    const t = L("Build the homepage", { last: false }); const tile = upTo(t, (e) => e.offsetWidth > 500 && e.offsetHeight > 80 && e.textContent.includes("Response"));
    const w = document.createElement("div"); w.innerHTML = html; const blk = w.firstElementChild; blk.style.margin = "12px 0 16px";
    const rep = (a, b) => RL(blk, a, b) || setT(blk, a, b);
    rep("Step 4 changed after @kofi suggested this, so all three are shown. Pick one, or edit.", "Corner café changed Step 4 after you rebuilt it.");
    rep("Prompt · when @kofi suggested", "Prompt · when you rebuilt"); rep("Prompt · @kofi's suggestion", "Prompt · Corner café now"); rep("Prompt · Step 4 now", "Prompt · yours");
    rep("Use the suggestion and keep my later edit", "Take it, keep my edit"); rep("Use the suggestion only", "Take it"); rep("Tailwind 4 has no config file.", "");
    const af = [...blk.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.startsWith("After posting"))[0]; if (af) af.remove();
    tile.parentElement.insertBefore(blk, tile.nextSibling); blk.scrollIntoView({ block: "center" }); }, html); await p.waitForTimeout(300); } , p: `0` },
{ name: "variants", url: "connected?shot=page&theme=dusk", today: false,
  prep: async (p) => { const html = await grab(p); await expand(p); await p.evaluate((html) => {
    const r = L("Response", { nth: 0 }); const tile = upTo(r, (e) => e.offsetWidth > 700 && e.textContent.includes("Build the homepage") && e.offsetHeight > 150);
    const w = document.createElement("div"); w.innerHTML = html; const blk = w.firstElementChild; blk.style.margin = "12px 0 4px"; { const h0=[...blk.querySelectorAll("*")].filter(e=>!e.children.length&&e.textContent.startsWith("Step 4 changed after"))[0]; if(h0) h0.remove(); }
    const rep = (a, b) => RL(blk, a, b) || setT(blk, a, b);
    const hd=L("Step 4 changed after @kofi suggested this, so all three are shown. Pick one, or edit.");
    rep("Prompt · when @kofi suggested", "@rhys · 2 Dec"); rep("Prompt · @kofi's suggestion", "@ana · 4 Dec"); rep("Prompt · Step 4 now", "@lee · 5 Dec");
    ["2 Dec", "Tailwind 4 has no config file.", "Your edit"].forEach((x) => { const e = within(blk, x); if (e) e.remove(); });
    blk.querySelectorAll("button").forEach((b) => (b.closest("div").style.display = "none"));
    const af = [...blk.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.startsWith("After posting"))[0]; if (af) af.remove();
    const cnt = L("1 suggestion used"); const c = cnt.cloneNode(true); c.textContent = "2 new comments · 2 posts · 3 rebuilds";
    tile.appendChild(c); tile.appendChild(blk); blk.scrollIntoView({ block: "center" }); window.scrollBy(0, 120); }, html); await p.waitForTimeout(300); }, p: `0` },
{ name: "lineage-notes", url: "lineage?theme=dusk", today: true,
  t: `0`,
  p: `(()=>{[["@kofi","the source"],["@maya","Multi-currency"],["you · draft","Euro run log"],["@ines","NGO categories"],["@lee","Receipts only"],["@ada","Refunds only"]].forEach(([h,n])=>{const e=L(h);if(e){const c=e.cloneNode(true);c.textContent=n;e.parentElement.appendChild(c)}});})()` },
{ name: "watch", url: "connected?shot=page&theme=dusk", today: false,
  prep: async (p) => { await expand(p); await p.evaluate(() => { document.querySelector('button[aria-label="Step 4 options"]').scrollIntoView({ block: "center" }); }); await p.waitForTimeout(300); await p.locator('button[aria-label="Step 4 options"]').click(); await p.waitForTimeout(500); },
  p: `(()=>{const m=document.querySelector('[role="menu"]');const it=m.querySelector('[role="menuitem"]');[...m.children].forEach(c=>c.remove());["Everything","Suggestions only ✓","Only when mentioned","Mute"].forEach(x=>{const c=it.cloneNode(true);RL(c,"Copy",x);m.appendChild(c)});})()` },
{ name: "mention", url: "connected?shot=comments&box=quote&theme=dusk", today: false,
  p: `(()=>{const q=L("Step 9");const f=document.createElement('div');f.style.cssText='position:relative;margin:8px 0 0;padding:10px 12px;border-radius:var(--r-field,8px);background:var(--field);font:400 15px/20px var(--font-ui);color:var(--text)';f.textContent='Same fix as Step 6';q.parentElement.insertBefore(f,q.nextSibling);
    const dd=document.createElement('div');dd.style.cssText='position:absolute;top:44px;left:0;width:340px;z-index:60;background:var(--module);border-radius:var(--r-panel,16px);padding:8px;box-shadow:var(--elev-overlay)';
    dd.innerHTML=[['Write the Tailwind 4 config','Step 6'],['Build the homepage','Step 4'],['@maya','Maya Kent']].map(([a,b],i)=>'<div style="padding:8px 12px;border-radius:8px;'+(i==0?'background:var(--control)':'')+'"><div style="font:500 15px/20px var(--font-ui);color:var(--text)">'+a+'</div><div style="font:400 13px/16px var(--font-ui);color:var(--label)">'+b+'</div></div>').join('');f.appendChild(dd);})()` },
{ name: "embed", url: "connected?shot=comments&theme=dusk", today: false,
  p: `(()=>{const t=L("Build the homepage from this copy and this palette. Stack: Next.js with the App Router and Tailwind 4. Put the theme in app/globals.css with @theme.");const c=upTo(t,e=>e.offsetWidth>350&&e.textContent.includes('Prompt')&&e.offsetHeight>80);const k=c.cloneNode(true);document.body.innerHTML='';document.body.style.background='#FFFFFF';const w=document.createElement('div');w.style.cssText='width:420px;margin:40px;padding:0;background:var(--bg);border-radius:16px;padding:12px';w.appendChild(k);const by=document.createElement('div');by.style.cssText='font:400 13px/16px var(--font-ui);color:var(--label);padding:8px 4px 2px';by.textContent='Bakery homepage · @maya · OpenBuilds';w.appendChild(by);document.body.appendChild(w);})()` },
];
