const scrollTo = (t, off = 140) => async (p) => { await p.evaluate(([t, off]) => { const e = L(t, { last: true }); if (e) { e.scrollIntoView({ block: "start" }); window.scrollBy(0, -off); } }, [t, off]); await p.waitForTimeout(300); };
module.exports = [
{ name: "home", url: "vision-home?theme=dusk",
  t: `OLD(card(L("3 open in your spaces")))`,
  p: `(()=>{
    const panel=card(L("3 open in your spaces")); setT(panel,"3 open in your spaces","Your threads");
    [["Handle paywalled sources","Keeping layouts consistent"],["Research brief · 5 days left","Design systems · 2 new replies"],["Speaker names from audio","Step 4 · Build the homepage"],["Call notes · 9 days left","Bakery homepage · 1 new reply"],["Export to Keynote","Prompt for alt text in bulk"],["Pitch deck · 2 weeks left","Prompt evals · 3 new replies"]].forEach(([a,b])=>setT(panel,a,b)); NEW(panel);
    const add=(name,reason)=>{const n=L(name);const c=up(n,3);const r=H('<div style="margin:0 0 6px 0">'+TX(reason,'#8C938E',12)+'</div>');c.parentElement.insertBefore(r,c);NEW(r);};
    add("Maya Kent","You follow @maya"); add("Dax","Rebuild of a build you saved"); add("suntzu","You follow Claude Code");
  })()` },
{ name: "home-answer", url: "vision-home?theme=dusk", today: false,
  p: `(()=>{const n=L("suntzu");const c=up(n,3);const r=H('<div style="margin:0 0 6px 0">'+TX('Shared as an answer in Design systems','#8C938E',12)+'</div>');c.parentElement.insertBefore(r,c);setT(document.body,"gbngd","Consistent page layouts. Answers ‘Keeping layouts consistent’");NEW(card(n)||c.parentElement);})()`,
  prep: scrollTo("Dax", 60) },
{ name: "openbuilds", url: "vision-scratch-openbuilds?theme=dusk",
  t: `OLD(card(L("Most new posts this week")))`,
  p: `(()=>{const panel=card(L("Most new posts this week"));setT(panel,"Most new posts this week","Spaces");
    const h=L("Spaces"); const s=H('<div style="height:36px;border-radius:18px;background:#242925;display:flex;align-items:center;padding:0 14px;margin:8px 0 4px;font:400 13px/20px Geist;color:#8C938E">Search spaces</div>'); h.parentElement.insertBefore(s,h.nextSibling);
    const rows=[["Prompt evals","Testing prompts before you share them · 6 posts"],["Data work","Cleaning and shaping data with AI · 12 posts"],["Claude Code","Builds made in Claude Code · 48 posts"]];const names=["Claude Code","Design systems","Data work"],metas=["Made by @sam · 412 members","Made by @ana · 230 members","Made by @kofi · 96 members"];names.forEach((n,i)=>{const e=[...panel.querySelectorAll('*')].filter(x=>!x.children.length&&x.textContent.trim()===n)[0];if(e)e.textContent=rows[i][0];const m=[...panel.querySelectorAll('*')].filter(x=>!x.children.length&&x.textContent.trim()===metas[i])[0];if(m)m.textContent=rows[i][1];});
    NEW(panel);
    const pills=up(L("Still open",{nth:0}),2); const d=H('<div style="margin:6px 0 0 0">'+TX('Still open: not marked answered by whoever asked','#8C938E',12)+'</div>'); pills.parentElement.insertBefore(d,pills.nextSibling); NEW(d);
  })()` },
{ name: "space", url: "vision-scratch-openbuilds?theme=dusk", today: false,
  p: `(()=>{setT(document.body,"Post anything, reply with anything. Spaces are made and run by the people in them.","Design systems · Tokens, components and themes");
    setT(document.body,"Your spaces","Posts");setT(document.body,"Everyone","Work");
    const tabs=L("Posts",{last:true});
    [["Keeping layouts consistent across generated pages","Consistent page layouts · build by @kofi"],["Each new page drifts from the first. How do you keep spacing and type the same?","Used to answer ‘Keeping layouts consistent’"],["Best way to test a Cursor rule before sharing it?","Step 2 · Write the tokens · Token pipeline"],["I have three versions of a rule and no way to compare them.","Quoted in ‘Naming colour tokens’"],["Show your homepage builds","Bakery homepage · build by @maya"],["Post a homepage you built this month, with the steps.","Shared in ‘Show your homepage builds’"]].forEach(([a,b])=>setT(document.body,a,b));
    document.querySelectorAll('*').forEach(e=>{if(e.children.length===0&&e.textContent.trim()==='Still open'&&e.closest('[class],div')&&e.offsetHeight<30&&e.parentElement.offsetWidth<200)e.parentElement.style.display='none'});
    const panel=card(L("Most new posts this week"));panel.innerHTML='';panel.appendChild(H(COL(TX('About','#EDEFEC',20,500),TX('Tokens, components and themes. Made by @ana · 230 members','#A4AAA5',13),BT('Join',true))));panel.style.padding='20px';NEW(up(L("Work",{last:true}),1));
  })()` },
{ name: "topic", url: "connected?shot=post&view=openbuilds&theme=dusk",
  t: `(()=>{setT(document.body,"Here is the session that worked for me.","Try openbuilds.ai/b2/bakery#node-b4");const s=L("Session 2 · Claude Code · 3 prompts");if(s){const c=card(s)||up(s,2);c.style.display='none'}})()`,
  p: `(()=>{const o=L("Open in the build",{nth:0});const row=H('<div style="margin:10px 0 0 0">'+ROW(BT('Reply'),BT('Answer with a build',true))+'</div>');o.parentElement.insertBefore(row,o.nextSibling);NEW(row);
    setT(document.body,"Here is the session that worked for me.","Try this one.");const s=L("Session 2 · Claude Code · 3 prompts");if(s){NEW(up(s,1));}})()` },
{ name: "menu", url: "connected?shot=page&theme=dusk",
  prep: async (p) => { await p.getByRole("button", { name: "Expand all" }).click(); await p.waitForTimeout(500); await p.evaluate(() => { const e = document.querySelector('button[aria-label="Step 4 options"]'); e.scrollIntoView({ block: "center" }); }); await p.waitForTimeout(300); await p.locator('button[aria-label="Step 4 options"]').click(); await p.waitForTimeout(500); },
  t: `0`,
  p: `(()=>{const m=document.querySelector('[role="menu"]');const it=m.querySelector('[role="menuitem"]');["Copy link","Comment on Step 4","Suggest an edit","Discuss in a space","Add to a draft","Save","Rebuild from here"].forEach(x=>{const c=it.cloneNode(true);setT(c,"Copy",x);m.appendChild(c);if(x==="Discuss in a space")NEW(c);});})()` },
{ name: "build-top", url: "connected?shot=page&theme=dusk",
  p: `(()=>{const t=L("Bakery homepage");const back=H('<div style="margin:0 0 10px 0">'+LK('Back to the reply in ‘Keeping layouts consistent’')+'</div>');t.parentElement.insertBefore(back,t);NEW(back);
    const d=L("A homepage for Crumb, built in four sessions · @maya");const rel=H('<div style="margin:12px 0 0 0;padding-top:12px;border-top:1px solid #2A302C;display:flex;gap:6px 16px;flex-wrap:wrap;align-items:center">'+LK('Rebuilt from Corner café by @lee')+LK('3 rebuilds')+LK('Family · 6 builds')+LK('Discussed in 2 posts')+LK('Answers ‘Keeping layouts consistent’')+LK('Edits')+'<span style="flex:1"></span>'+BT('Watching · Suggestions only')+'</div>');d.parentElement.insertBefore(rel,d.nextSibling);NEW(rel);})()`, today: false },
{ name: "build-rebuild", url: "connected?shot=page&theme=dusk", today: false,
  p: `(()=>{const d=L("A homepage for Crumb, built in four sessions · @maya");const n=H('<div style="margin:14px 0 0 0;padding:14px 16px;border-radius:12px;background:#242925;display:flex;flex-direction:column;gap:8px">'+TX('The source changed Step 4: model now Opus 5.5','#EDEFEC',15,500)+TX('Corner café by @lee · 3 Dec')+ROW(BT('View the change'),BT('Use it',true),BT('Leave it'))+'</div>');d.parentElement.insertBefore(n,d.nextSibling);NEW(n);})()` },
{ name: "build-step", url: "connected?shot=page&theme=dusk", today: false,
  prep: async (p) => { await p.getByRole("button", { name: "Expand all" }).click(); await p.waitForTimeout(500); await p.evaluate(() => { const e = L("Build and deploy", { last: true }); e.scrollIntoView({ block: "start" }); window.scrollBy(0, -260); }); await p.waitForTimeout(300); },
  p: `(()=>{const s=L("Build and deploy",{last:true});const sess=card(s);
    const cc=[...sess.querySelectorAll('*')].find(e=>!e.children.length&&e.textContent.trim()==='Claude Code');if(cc){cc.style.textDecoration='underline';cc.style.textUnderlineOffset='3px';NEW(cc)}
    const meta=[...sess.querySelectorAll('*')].find(e=>!e.children.length&&e.textContent.trim()==='Sonnet 5.5');if(meta){meta.style.textDecoration='underline';meta.style.textUnderlineOffset='3px';NEW(meta)}
    const r=L("Response",{nth:0}); const resp=upTo(r,e=>e.offsetWidth>500)||r.parentElement;
    const row=H('<div style="margin:8px 0 0 0">'+ROW(CH('2 new comments','#6BE2A0'),CH('2 posts','#AFA9EC'),CH('1 suggestion','#F0997B'),LK('Mentioned in 3 comments · 1 post','#A4AAA5',12),LK('In 3 rebuilds','#A4AAA5',12))+'</div>');resp.parentElement.insertBefore(row,resp.nextSibling);NEW(row);})()` },
{ name: "window", url: "connected?shot=prompt&open=b4&theme=dusk", today: false,
  p: `(()=>{const pl=L("Session 4 · Claude Code · 6 Oct 2026 · Step 1 of 6");const m=H('<div style="margin:4px 0 0 0">'+LK('Mentioned in 3 comments · 1 post','#A4AAA5',13)+'</div>');pl.parentElement.insertBefore(m,pl.nextSibling);NEW(m);
    const sg=L("Suggest an edit");const o=H('<span style="margin-right:8px">'+BT('Open in Claude Code')+'</span>');sg.parentElement.insertBefore(o,sg);NEW(o);
    const r=L("Response");const sec=upTo(r,e=>e.offsetWidth>350&&e.offsetHeight>60);
    const v=H('<div style="display:flex;flex-direction:column;gap:8px;margin:18px 24px 8px 24px">'+TX('In 3 rebuilds','#EDEFEC',17,500)+['@rhys · 2 Dec · Same, plus Welsh copy from Step 2','@ana · 4 Dec · Opus 5.5, theme in globals.css','@lee · 5 Dec · Adds a size limit for the hero'].map(x=>'<div style="padding:10px 12px;border-radius:8px;background:#242925">'+TX(x,'#EDEFEC',13)+'</div>').join('')+TX('Date order. No ranking.','#8C938E',12)+'</div>');sec.parentElement.insertBefore(v,sec.nextSibling);NEW(v);})()` },
{ name: "comments", url: "connected?shot=comments&theme=dusk", today: false,
  p: `(()=>{const s=L("Sign in to comment");const n=H('<div style="margin:14px 0;padding:12px 14px;border-radius:12px;background:#1B1F1C;display:flex;flex-direction:column;gap:4px">'+ROW(TX('Maya','#EDEFEC',14,500),TX('just now · on Step 6','#6BE2A0',12))+TX('It does now. See Step 6.','#EDEFEC',14)+'</div>');s.parentElement.insertBefore(n,s.nextSibling);NEW(n);
    const h=L("9 comments");const w=H('<span style="margin-left:12px">'+LK('Watching this thread','#A4AAA5',12)+'</span>');h.appendChild(w);NEW(w);})()` },
{ name: "library", url: "vision-library?theme=dusk",
  t: `OLD(upTo(L("Account research brief"),e=>e.offsetHeight>30))`,
  p: `(()=>{const r=upTo(L("Account research brief"),e=>e.offsetHeight>30);r.remove();setT(document.body,"3 changes","2 changes");setT(document.body,"Since your last visit · 3 edited · 1 removed","Since your last visit · 1 edited · 1 removed");NEW(up(L("2 changes"),2));})()` },
{ name: "activity", url: "activity?theme=dusk",
  t: `OLD(L("completeness 86 · 41 reproduced"))`,
  p: `(()=>{L("completeness 86 · 41 reproduced").remove();
    const add=(t,r)=>{const e=L(t);const blk=upTo(e,x=>x.offsetHeight>30);const n=H('<div style="margin:2px 0 0 0">'+TX(r,'#8C938E',12)+'</div>');blk.appendChild(n);NEW(n);};
    add("Invoice triage agent","You built this");add("Support reply drafter","You commented on this thread");})()` },
{ name: "profile", url: "profile?theme=dusk",
  t: `0`,
  p: `(()=>{const f=L("Follow");const b=H('<button type="button" aria-label="Notify me of new builds" style="height:32px;width:32px;border:0;border-radius:16px;background:#242925;display:inline-flex;align-items:center;justify-content:center;margin-right:8px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6BE2A0" stroke-width="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21h4"/></svg></button>');const fb=upTo(f,e=>e.tagName==='BUTTON'||e.tagName==='A')||f;fb.parentElement.insertBefore(b,fb);NEW(b);
    const rp=L("Replies");const pill=upTo(rp,e=>e.offsetHeight>=24);const s=pill.cloneNode(true);setT(s,"Replies","Suggestions");pill.parentElement.appendChild(s);NEW(s);
    const w=L("Rebuilt from here 6 times");const rows=H('<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">'+TX('Step 2 · Homepage copy is used in 5 builds','#EDEFEC',13)+TX('4 suggestions used','#EDEFEC',13)+'</div>');w.parentElement.appendChild(rows);NEW(rows);})()` },
{ name: "builds-filter", url: "vision-builds-table?theme=dusk", today: false,
  p: `(()=>{const h=L("120 builds");setT(h,"120 builds","214 builds");const back=H('<div style="margin:0 0 8px 0">'+LK('Back to Session 3 · Bakery homepage')+'</div>');const hb=upTo(h,e=>e.offsetWidth>600);hb.parentElement.insertBefore(back,hb);NEW(back);
    const c=L("Claude Code",{starts:false});const chip=upTo(L("Tools: Claude Code")||c,e=>e.offsetHeight>=24);if(chip){setT(chip,"Tools","Harness");[...chip.parentElement.children].forEach(x=>{if(x!==chip&&!x.textContent.includes('Clear all'))x.style.display='none'});NEW(chip)}})()` },
{ name: "topic-page", url: "vision-builds-table?theme=dusk", today: false,
  p: `(()=>{const h=L("120 builds");h.textContent="Claude Code with the Vercel MCP server";const f=H('<span style="margin-left:14px">'+BT('Follow',true)+'</span>');h.parentElement.insertBefore(f,h.nextSibling);
    const sub=H('<div style="margin:6px 0 0 0">'+TX('38 builds · 112 steps · 9 posts','#8C938E',13)+'</div>');const hb=upTo(h,e=>e.offsetWidth>600);hb.parentElement.insertBefore(sub,hb.nextSibling);
    setT(document.body,"Rebuilt 34","Steps 112");setT(document.body,"Still open 5","Posts 9");NEW(hb);})()` },
{ name: "search", url: "vision-builds-table?theme=dusk", today: false,
  p: `(()=>{const inp=document.querySelector('input[placeholder="Search"]')||document.querySelector('input[type="search"]');const box=upTo(inp,e=>e.offsetWidth>250);inp.value='routing-plan.md';inp.setAttribute('value','routing-plan.md');box.style.position='relative';
    const dd=H('<div style="position:absolute;top:46px;left:0;width:420px;z-index:50;background:#1B1F1C;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 12px 32px rgba(0,0,0,.6)">'+ROW(...['All','Builds','Steps','Posts','People'].map((x,i)=>'<span style="height:26px;padding:0 10px;border-radius:13px;background:'+(i==2?'#EDEFEC':'#242925')+';font:500 12px/26px Geist;color:'+(i==2?'#040504':'#A4AAA5')+'">'+x+'</span>'))+
      ['Step 1 · Plan the ticket router|Made here · Ticket router · @sam','Step 5 · Write the team guide|Used here · Ticket router · @sam'].map(x=>{const[a,b]=x.split('|');return '<div style="padding:10px 12px;border-radius:10px;background:#242925;display:flex;flex-direction:column;gap:4px">'+ROW(CH('routing-plan.md','#5DCAA5'))+TX(a,'#EDEFEC',14)+TX(b,'#8C938E',12)+'</div>'}).join('')+'</div>');const r=box.getBoundingClientRect();dd.style.position='fixed';dd.style.top=(r.bottom+8)+'px';dd.style.left=r.left+'px';document.body.appendChild(dd);NEW(dd);})()` },
{ name: "drafts", url: "vision-drafts?theme=dusk",
  t: `0`,
  p: `(()=>{setT(document.body,"10 Oct · In 3 drafts","Claude Code · 10 Oct · In 3 drafts");setT(document.body,"8 Oct · In 4 drafts","Claude Code · 8 Oct · In 4 drafts");
    const e=L("Claude Code · 10 Oct · In 3 drafts");const n=H('<div style="margin:4px 0 0 0">'+ROW(CH('routing-plan.md','#5DCAA5'),TX('Made in Step 1, used in Step 2','#8C938E',12))+'</div>');e.parentElement.appendChild(n);NEW(e.parentElement);})()` },
{ name: "composer", url: "sandbox?build=wd&theme=dusk", today: false,
  p: `(()=>{const s=L("Session 1 ·",{starts:true});const top=upTo(s,e=>e.offsetWidth>1000);const b=H('<div style="margin:0 0 14px 0;padding:10px 14px;border-radius:10px;background:#242925">'+ROW(TX('Answering ‘Keeping layouts consistent’ in Design systems','#EDEFEC',14),LK('Open the topic','#A4AAA5',13))+'</div>');top.parentElement.insertBefore(b,top);NEW(b);
    const d=L("A sample of last month’s support tickets, 240 of the 1,212, with names and emails removed.");if(d){const n=H('<div style="margin:6px 0 0 0">'+LK('Also used in 4 builds','#A4AAA5',12)+'</div>');d.parentElement.appendChild(n);NEW(n);}})()` },
{ name: "map", url: "connected?shot=page&theme=dusk", today: false,
  prep: async (p) => { await p.getByRole("button", { name: "Map", exact: true }).click(); await p.waitForTimeout(900); await p.evaluate(() => { const h = L("4 sessions · 9 steps · 3–6 Oct", { last: true }); h.scrollIntoView({ block: "start" }); window.scrollBy(0, -20); }); },
  p: `(()=>{const t=L("Build the homepage",{last:true});const c=upTo(t,e=>e.offsetWidth>500&&e.offsetHeight>40);if(c){c.style.boxShadow='inset 0 0 0 2px #6BE2A0'}const sec=[...document.querySelectorAll('section')].find(x=>x.scrollHeight>x.clientHeight+50);if(sec&&c){sec.scrollTop=0;sec.scrollTop=c.getBoundingClientRect().top-sec.getBoundingClientRect().top-60;}
    const d=L("Select a step to see its details");if(d){d.innerHTML='';d.appendChild(H(COL(TX('4 · Prompt','#8C938E',13),TX('Build the homepage','#EDEFEC',20,500),TX('Same step in List and Map. The address keeps #node-b4.','#8C938E',13))));NEW(d)}})()` },
{ name: "edits", url: "connected?shot=page&theme=dusk", today: false,
  after: async (p) => { await p.evaluate(() => { const e = L("Edits"); e.scrollIntoView({ block: "end" }); window.scrollBy(0, 160); }); await p.waitForTimeout(300); },
  p: `(()=>{const r=L("Open result");const res=upTo(r,e=>e.offsetWidth>820&&e.offsetHeight>80)||upTo(r,e=>e.offsetWidth>600&&e.offsetHeight>80);const n=H('<div style="margin:16px 0 0 0;padding:16px;border-radius:12px;background:#1B1F1C;display:flex;flex-direction:column;gap:8px">'+TX('Edits','#EDEFEC',17,500)+[['3 Dec','Step 4: model now Opus 5.5'],['2 Dec','Step 6 added, suggested by @kofi'],['1 Dec','Session 4 renamed Build and deploy'],['1 Dec','Posted']].map(([d,t])=>ROW('<span style="width:56px">'+TX(d)+'</span>',TX(t,'#EDEFEC',14))).join('')+'</div>');res.parentElement.insertBefore(n,res.nextSibling);NEW(n);
    const more=H('<div style="margin:12px 0 0 0">'+ROW(LK('More by @maya in Claude Code'),LK('Builds with a deployed app'))+'</div>');n.parentElement.insertBefore(more,n);NEW(more);})()` },
{ name: "lineage", url: "lineage?theme=dusk", today: false, p: `0` },
];
