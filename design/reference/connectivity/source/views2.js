const scrollTo = (t, off = 140) => async (p) => { await p.evaluate(([t, off]) => { const e = L(t, { last: true }); if (e) { e.scrollIntoView({ block: "start" }); window.scrollBy(0, -off); } }, [t, off]); await p.waitForTimeout(300); };
const expand = async (p) => { await p.getByRole("button", { name: "Expand all" }).click(); await p.waitForTimeout(500); };
const A = (t) => `<a href="#" style="color:inherit;text-decoration:underline;text-underline-offset:3px">${t}</a>`;
module.exports = [
{ name: "build-top", url: "connected?shot=page&theme=dusk",
  p: `(()=>{const d=L("A homepage for Crumb, built in four sessions · @maya");d.insertAdjacentHTML('beforeend',' · ${A("Rebuilt from Corner café")} · ${A("3 rebuilds")} · ${A("2 posts")}');})()` },
{ name: "build-rebuild", url: "connected?shot=page&theme=dusk",
  p: `(()=>{const d=L("A homepage for Crumb, built in four sessions · @maya");d.insertAdjacentHTML('beforeend',' · ${A("Rebuilt from Corner café")} · ${A("Source changed Step 4")}');})()` },
{ name: "build-step", url: "connected?shot=page&theme=dusk",
  prep: async (p) => { await expand(p); await p.evaluate(() => { const e = L("Build and deploy", { last: true }); e.scrollIntoView({ block: "start" }); window.scrollBy(0, -240); }); },
  p: `(()=>{const sess=card(L("Build and deploy",{last:true}));
    ["Claude Code","Sonnet 5.5"].forEach(t=>{const e=within(sess,t);if(e){e.style.textDecoration='underline';e.style.textUnderlineOffset='3px'}});
    const ref=L("1 suggestion used");const r=L("Response",{nth:0});const resp=upTo(r,e=>e.offsetWidth>500)||r.parentElement;
    const c=ref.cloneNode(true);c.textContent="2 new comments · 2 posts · 3 rebuilds";resp.parentElement.insertBefore(c,resp.nextSibling);})()` },
{ name: "window", url: "connected?shot=prompt&open=b4&theme=dusk",
  p: `(()=>{const r=L("Response");const sec=upTo(r,e=>e.offsetWidth>350&&e.offsetHeight>60&&e.textContent.includes('Built app/page.tsx'));const c=sec.cloneNode(true);
    RL(c,"Response","3 rebuilds");const body=within(c,"Built app/page.tsx with the hero, three sections and the opening hours, and the theme in app/globals.css.")||[...c.querySelectorAll('*')].filter(e=>!e.children.length&&e.textContent.includes('Built app'))[0];
    body.innerHTML='@rhys · Welsh copy<br>@ana · Opus 5.5<br>@lee · Hero size limit';c.querySelectorAll('button').forEach(b=>b.remove());sec.parentElement.insertBefore(c,sec.nextSibling);})()` },
{ name: "menu", url: "connected?shot=page&theme=dusk",
  prep: async (p) => { await expand(p); await p.evaluate(() => { document.querySelector('button[aria-label="Step 4 options"]').scrollIntoView({ block: "center" }); }); await p.waitForTimeout(300); await p.locator('button[aria-label="Step 4 options"]').click(); await p.waitForTimeout(500); },
  t: `(()=>{const m=document.querySelector('[role="menu"]');const it=m.querySelector('[role="menuitem"]');["Copy link","Comment","Suggest an edit","Add to a draft","Save","Rebuild from here"].forEach(x=>{const c=it.cloneNode(true);RL(c,"Copy",x);m.appendChild(c)});})()`,
  p: `(()=>{const m=document.querySelector('[role="menu"]');const it=m.querySelector('[role="menuitem"]');["Copy link","Comment","Suggest an edit","Discuss in a space","Add to a draft","Save","Watch","Rebuild from here"].forEach(x=>{const c=it.cloneNode(true);RL(c,"Copy",x);m.appendChild(c)});})()` },
{ name: "comments", url: "connected?shot=comments&theme=dusk",
  p: `(()=>{const a=L("Sam");const b=L("Does this work with Tailwind 4?");const row=common(a,b).parentElement;const c=row.cloneNode(true);RL(c,"Sam","Maya");RL(c,"2 weeks ago","just now");RL(c,"on Step 4","on Step 6");RL(c,"Does this work with Tailwind 4?","It does now. See Step 6.");RL(c,"S","M");row.parentElement.insertBefore(c,row);})()` },
{ name: "home", url: "vision-home?theme=dusk",
  p: `(()=>{const panel=card(L("3 open in your spaces"));RL(panel,"3 open in your spaces","Your threads");
    [["Handle paywalled sources","Keeping layouts consistent"],["Research brief · 5 days left","Design systems · 2 new"],["Speaker names from audio","Build the homepage"],["Call notes · 9 days left","Bakery homepage · 1 new"],["Export to Keynote","Alt text in bulk"],["Pitch deck · 2 weeks left","Prompt evals · 3 new"]].forEach(([x,y])=>RL(panel,x,y));
    const t=[...document.querySelectorAll("*")].filter(e=>!e.children.length&&e.textContent.trim()==="· 1h")[0];if(t)t.textContent=" · 1h · Following";})()` },
{ name: "home-answer", url: "vision-home?theme=dusk", prep: scrollTo("Dax", 60),
  p: `(()=>{RL(document.body,"gbngd","Answers ‘Keeping layouts consistent’");const s=L("suntzu");const meta=s&&upTo(s,e=>e.textContent.includes('1d'));const t=[...document.querySelectorAll('*')].filter(e=>!e.children.length&&e.textContent.trim()==='· 1d')[0];if(t)t.textContent=' · 1d · Design systems';})()` },
{ name: "openbuilds", url: "vision-scratch-openbuilds?theme=dusk",
  p: `(()=>{const panel=card(L("Most new posts this week"));RL(panel,"Most new posts this week","Spaces");
    [["Claude Code","Prompt evals"],["Made by @sam · 412 members","Testing prompts · 6 posts"],["Design systems","Data work"],["Made by @ana · 230 members","Cleaning data · 12 posts"],["Data work","Claude Code"],["Made by @kofi · 96 members","Builds in Claude Code · 48 posts"]].forEach(([x,y])=>RL(panel,x,y));
    const so=L("Still open",{nth:0});if(so)(upTo(so,e=>e.tagName==='BUTTON')||so).title='Not marked answered';})()` },
{ name: "space", url: "vision-scratch-openbuilds?theme=dusk",
  p: `(()=>{RL(document.body,"Post anything, reply with anything. Spaces are made and run by the people in them.","Tokens, components and themes.");RL(document.body,"Your spaces","Posts");RL(document.body,"Everyone","Work");RL(document.body,"3 spaces","Design systems");
    [["Keeping layouts consistent across generated pages","Consistent page layouts"],["Each new page drifts from the first. How do you keep spacing and type the same?","Answers ‘Keeping layouts consistent’"],["Best way to test a Cursor rule before sharing it?","Step 2 · Write the tokens"],["I have three versions of a rule and no way to compare them.","Quoted in ‘Naming colour tokens’"],["Show your homepage builds","Bakery homepage"],["Post a homepage you built this month, with the steps.","Shared in ‘Show your homepage builds’"]].forEach(([x,y])=>RL(document.body,x,y));
    document.querySelectorAll('*').forEach(e=>{if(!e.children.length&&e.textContent.trim()==='Still open'&&e.closest('article,li,div')&&e.getBoundingClientRect().left>450)upTo(e,x=>x.offsetHeight>=18).style.display='none'});})()` },
{ name: "topic", url: "connected?shot=post&view=openbuilds&theme=dusk",
  t: `(()=>{RL(document.body,"Here is the session that worked for me.","openbuilds.ai/b2/bakery#node-b4");const s=L("Session 2 · Claude Code · 3 prompts");if(s){(upTo(s,e=>e.offsetHeight>30)||s).style.display='none'}})()`,
  p: `(()=>{const o=L("Open in the build",{nth:0});const c=o.cloneNode(true);c.textContent="Answer with a build";o.insertAdjacentText('afterend','   ');o.parentElement.insertBefore(c,o.nextSibling);c.style.marginLeft='16px';})()` },
{ name: "library", url: "vision-library?theme=dusk",
  p: `(()=>{upTo(L("Account research brief"),e=>e.offsetHeight>30).remove();RL(document.body,"3 changes","2 changes");RL(document.body,"Since your last visit · 3 edited · 1 removed","Since your last visit · 1 edited · 1 removed");})()` },
{ name: "activity", url: "activity?theme=dusk", p: `(()=>{L("completeness 86 · 41 reproduced").remove();})()` },
{ name: "profile", url: "profile?theme=dusk",
  p: `(()=>{const d=document.querySelector('button[aria-label="More for this profile"]');const b=d.cloneNode(true);b.removeAttribute('id');b.setAttribute('aria-label','Notify me of new builds');b.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21h4"/></svg>';const f=upTo(L("Follow"),e=>e.tagName==='BUTTON')||L("Follow");f.parentElement.insertBefore(b,f);
    const rp=L("Replies");const pill=upTo(rp,e=>e.offsetHeight>=24);const s=pill.cloneNode(true);RL(s,"Replies","Suggestions");pill.parentElement.appendChild(s);
    const li=L("Rebuilt from here 6 times").parentElement;["Step 2 used in 5 builds","4 suggestions used"].forEach(t=>{const c=li.cloneNode(true);c.querySelector('a').textContent=t;li.parentElement.appendChild(c)});})()` },
{ name: "builds-filter", url: "vision-builds-table?theme=dusk",
  p: `(()=>{const h=L("120 builds");RL(h,"120 builds","214 builds");const c=upTo(L("Tools: Claude Code")||L("Claude Code"),e=>e.offsetHeight>=24);if(c){RL(c,"Tools","Harness");[...c.parentElement.children].forEach(x=>{if(x!==c&&!x.textContent.includes('Clear all'))x.style.display='none'})}})()` },
{ name: "topic-page", url: "vision-builds-table?theme=dusk",
  p: `(()=>{const h=L("120 builds");h.textContent="Claude Code with Vercel";RL(document.body,"Rebuilt 34","Steps 112");RL(document.body,"Still open 9","Posts 9");
    const f=upTo(L("Filters"),e=>e.tagName==='BUTTON');const b=f.cloneNode(true);b.textContent='Follow';h.parentElement.appendChild(b);b.style.marginLeft='12px';})()` },
{ name: "search", url: "vision-builds-table?theme=dusk",
  p: `(()=>{const inp=document.querySelector('input[placeholder="Search"]');inp.value='routing-plan.md';const box=upTo(inp,e=>e.offsetWidth>250);const r=box.getBoundingClientRect();
    const dd=document.createElement('div');dd.style.cssText='position:fixed;top:'+(r.bottom+8)+'px;left:'+r.left+'px;width:'+r.width+'px;z-index:60;background:var(--module);border-radius:var(--r-panel,16px);padding:8px;box-shadow:var(--elev-overlay)';
    dd.innerHTML=[['Plan the ticket router','Step 1 · Ticket router'],['Write the team guide','Step 5 · Ticket router']].map(([a,b])=>'<div style="padding:8px 12px;border-radius:8px"><div style="font:500 15px/20px var(--font-ui);color:var(--text)">'+a+'</div><div style="font:400 13px/16px var(--font-ui);color:var(--label)">'+b+'</div></div>').join('');document.body.appendChild(dd);})()` },
{ name: "drafts", url: "vision-drafts?theme=dusk",
  p: `(()=>{RL(document.body,"10 Oct · In 3 drafts","Claude Code · 10 Oct · In 3 drafts");RL(document.body,"8 Oct · In 4 drafts","Claude Code · 8 Oct · In 4 drafts");})()` },
{ name: "composer", url: "sandbox?build=wd&theme=dusk",
  p: `(()=>{const d=L("Drafts");d.insertAdjacentHTML('afterend','<span style="font:inherit;color:var(--label);margin-left:8px">· Answering ‘Keeping layouts consistent’</span>');})()` },
{ name: "map", url: "connected?shot=page&theme=dusk",
  prep: async (p) => { await p.getByRole("button", { name: "Map", exact: true }).click(); await p.waitForTimeout(900); await p.evaluate(() => { const h = L("4 sessions · 9 steps · 3–6 Oct", { last: true }); h.scrollIntoView({ block: "start" }); window.scrollBy(0, -20); const sec = [...document.querySelectorAll("section")].find((x) => x.scrollHeight > x.clientHeight + 50); const t = L("Build the homepage", { last: true }); if (sec && t) sec.scrollTop = t.getBoundingClientRect().top - sec.getBoundingClientRect().top - 80; }); await p.waitForTimeout(300); },
  t: `0`,
  p: `0`,
  after: async (p, side) => { if (side === "proposed") { try { await p.getByText("Build the homepage", { exact: true }).last().click(); await p.waitForTimeout(700); } catch (e) {} } } },
];
