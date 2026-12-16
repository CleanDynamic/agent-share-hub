/* The community proposals, drawn over the real OpenBuilds pages. Needs wd.js (window.WD.W) loaded first. */
(() => {
  const W = window.WD.W;
  const C = { win: "#1B1F1C", ctl: "#242925", on: "#323833", edge: "#646B66", well: "#121513", rule: "#2A302C", foot: "#161917", label: "#8C938E", txt2: "#A4AAA5", txt: "#EDEFEC", acc: "#5DCAA5", page: "#040504", btn: "#6BE2A0" };
  const F = "Geist,system-ui,sans-serif", M = "'Geist Mono',ui-monospace,monospace";
  const font = (w, s, l, c, f = F) => `font:${w} ${s}px/${l}px ${f};color:${c}`;
  const el = (tag, css, kids) => { const e = document.createElement(tag); if (css) e.style.cssText = css; for (const k of [].concat(kids ?? [])) if (k != null && k !== false) e.append(k); return e; };
  const leaves = (text, root = document.body) => [...root.querySelectorAll("*")].filter((e) => (e.textContent || "").trim() === text && ![...e.children].some((c) => (c.textContent || "").trim() === text));
  const leaf = (text, root) => leaves(text, root)[0];
  const say = (from, to, root) => { for (const e of leaves(from, root)) e.textContent = to; };
  const sayFirst = (from, to, root) => { const e = leaf(from, root); if (e) e.textContent = to; return e; };
  const gone = (e) => e && (e.style.display = "none");
  const link = (t, c = C.txt2) => el("span", `${font(500, 13, 20, c)};text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(140,147,142,.5);cursor:pointer;white-space:nowrap`, t);
  const dot = () => el("span", `display:inline-block;width:8px;height:8px;border-radius:4px;background:${C.acc};flex-shrink:0`);
  const radio = (on) => el("span", `width:16px;height:16px;margin-top:3px;border-radius:8px;box-sizing:border-box;flex-shrink:0;box-shadow:inset 0 0 0 ${on ? 5 : 1}px ${on ? C.txt : C.edge}`);
  const kindTag = (t) => el("span", `${font(500, 13, 20, C.txt2)}`, t);
  const panel = (css, kids) => el("div", `background:${C.win};border-radius:12px;box-sizing:border-box;${css}`, kids);
  const place = (node, x, y, w) => { node.style.position = "absolute"; node.style.left = x + "px"; node.style.top = y + "px"; node.style.width = w + "px"; node.style.zIndex = 50; node.dataset.ob = "1"; document.body.append(node); return node; };
  const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  const sectionHead = (t, count, action) => el("div", "display:flex;align-items:baseline;justify-content:space-between;gap:12px", [el("h2", `margin:0;${font(500, 17, 24, C.txt)};display:flex;gap:6px;align-items:baseline`, [t, count != null ? el("span", font(400, 13, 20, C.label), `· ${count}`) : null]), action ? link(action) : null]);
  const row = (kids, top = true) => el("div", `display:flex;flex-direction:column;gap:4px;padding:12px 0;${top ? `border-top:1px solid ${C.rule}` : ""}`, kids);
  const note = (t, c = C.label) => el("span", font(400, 13, 20, c), t);
  const strong = (t) => el("span", font(500, 15, 22, C.txt), t);
  const tagText = (t) => W.tag(t);

  // The post kinds of the four posts in the world.
  const KIND = { "My Lovable app signs in locally but not after deployment": ["Ask for help", "Answered"], "Fitting a QLoRA adapter in 24 GB": ["Ask for help", "Not answered"], "A prompt for pupils comparing two historical accounts": ["Ask for feedback", "Not answered"], "Claude Code or Cursor for refactoring a large repo?": ["Discuss", null] };

  /* Cards on the landing and space pages: a kind above the title, Still open replaced by the one state. */
  function cards(root = document) {
    for (const h of root.querySelectorAll('[data-testid="post-card-heading-link"]')) {
      const title = (h.textContent || "").trim(); const k = KIND[title]; if (!k) continue;
      const card = h.parentElement?.parentElement;
      h.parentElement.insertBefore(el("div", `${font(500, 13, 20, C.txt2)};margin-bottom:2px`, k[0]), h);
      const pill = card && leaves("Still open", card)[0];
      if (pill) pill.replaceWith(k[1] ? el("span", `display:inline-flex;align-items:center;gap:6px;${font(400, 13, 20, k[1] === "Answered" ? C.txt2 : C.label)}`, [k[1] === "Answered" ? "Answered · Maya marked it" : "Not answered"]) : el("span"));
      else if (k[1] === "Answered" && card) { const s = card.querySelector('[data-testid="post-card-replies-strip"]'); if (s) s.before(el("div", `${font(400, 13, 20, C.txt2)};margin:4px 0 8px`, "Answered · Maya marked it")); }
    }
  }

  window.OB = {
    landing() {
      const aside = document.querySelector('aside[aria-label="Your studio"]');
      if (aside) { const h = aside.querySelector("h2"); if (h) h.textContent = "My spaces"; const b = leaf("Make a space", aside); if (b) b.textContent = "Find spaces"; }
      sayFirst("Post anything, reply with anything. Spaces are made and run by the people in them.", "Ask for help, compare approaches and share work with other builders.");
      const post = leaves("Post").find((e) => e.closest("button")); if (post) post.textContent = "Start a post";
      say("Your spaces", "My spaces"); say("Everyone", "All posts");
      const all = leaves("All").find((e) => e.closest("button")); if (all) all.textContent = "All posts";
      const still = leaves("Still open").find((e) => e.closest("button"));
      if (still) { still.textContent = "Requests for help"; const btn = still.closest("button"); const na = btn.cloneNode(true); na.textContent = "Not answered"; btn.after(na); }
      say("Newest first", "Newest first, by when posted");
      cards();
      // Right column: Your threads, then requests waiting for a first reply.
      const feed = document.querySelector('section[aria-label="Feed"]'); const r = rect(feed);
      const thread = (title, why, when, fresh) => row([el("div", "display:flex;gap:8px;align-items:center", [fresh ? dot() : null, el("span", font(500, 15, 22, C.txt), title)]), note(`${why} · ${when}`), fresh ? el("span", font(500, 13, 20, C.acc), fresh) : null]);
      place(panel("padding:16px 16px 8px;display:flex;flex-direction:column", [
        sectionHead("Your threads"),
        el("div", "height:8px"),
        thread("My Lovable app signs in locally but not after deployment", "You replied", "2h", "1 new reply · Continue reading"),
        thread("A prompt for pupils comparing two historical accounts", "You follow this", "12h"),
        thread("Claude Code or Cursor for refactoring a large repo?", "You were mentioned", "1d"),
        el("div", `padding:12px 0;border-top:1px solid ${C.rule}`, link("Notifications")),
      ]), r.x + r.w + 8, r.y, 340);
      place(panel("padding:16px 16px 8px;display:flex;flex-direction:column", [
        sectionHead("Waiting for a first reply"),
        note("Requests for help with no reply yet, oldest first."),
        el("div", "height:8px"),
        row([el("span", font(500, 15, 22, C.txt), "Fitting a QLoRA adapter in 24 GB"), note("Ask for help · Apps and coding · 8h")]),
        row([el("span", font(500, 15, 22, C.txt), "A prompt for pupils comparing two historical accounts"), note("Ask for feedback · Prompt evals · 12h")]),
      ]), r.x + r.w + 8, r.y + 352, 340);
    },

    post() {
      const top = leaves("Apps and coding").find((e) => rect(e).y < 95 && rect(e).x < 200); if (top) top.textContent = "Ask for help · Apps and coding";
      document.querySelectorAll('[data-testid="reaction-row"]').forEach(gone);
      const root = document.querySelector('[data-testid="openbuilds-post"]');
      const pill = leaves("Still open", root)[0];
      const answered = el("div", `display:flex;flex-direction:column;gap:6px;padding:12px 16px;border-radius:8px;background:${C.ctl};margin:8px 0 4px`, [
        el("div", `${font(500, 15, 22, C.txt)}`, "Maya marked this answered"),
        el("div", font(400, 15, 22, C.txt2), "“Adding the Vercel address to Redirect URLs in Supabase fixed it.”"),
        el("div", "display:flex;gap:16px;flex-wrap:wrap;align-items:baseline", [note("These replies helped:"), link("Kit Ward, 5h"), link("Test Viewer's suggested edit, 4h")]),
      ]);
      if (pill) pill.replaceWith(answered);
      say("Thread 5", "Replies 5"); say("Wall 1 build", "Shared work 3"); say("Wall", "Shared work");
      // The suggested edit, labelled as one, with its comparison and use.
      const replies = [...document.querySelectorAll('[data-testid="reply"]')];
      const sug = replies.find((r) => (r.textContent || "").includes("I changed your step"));
      if (sug) {
        const step = sug.querySelector('[data-testid="attached-step"]');
        step?.before(el("div", `display:flex;gap:8px;align-items:baseline;margin:4px 0 6px`, [el("span", font(500, 13, 20, C.txt2), "Suggested edit"), note("to Step 2 of Dance studio bookings")]));
        const k = step?.querySelector('[data-testid="key-text"]'); if (k) k.textContent = "After sign-in, send people back to SITE_URL + /bookings, so local, preview and production each return to their own address.";
        const open = sug.querySelector('[data-testid="piece-view-open"]');
        if (open) open.replaceChildren(el("span", "display:flex;gap:16px;flex-wrap:wrap", [link("Compare with the original"), link("Open the original step"), el("span", `${font(400, 13, 20, C.txt2)}`, "Used in Dance studio bookings")]));
      }
      const ana = replies.find((r) => (r.textContent || "").includes("My checklist for the first deploy"));
      if (ana) { const actions = leaves("Reply", ana)[0]?.parentElement; const snap = el("div", `display:flex;flex-direction:column;gap:4px;padding:12px 16px;border-radius:8px;background:${C.ctl};margin:8px 0`, [el("span", font(500, 13, 20, C.txt2), "Session"), el("span", font(500, 15, 22, C.txt), "Deploy checklist"), note("3 steps · Shared from a draft on 16 Dec"), el("div", "display:flex;gap:16px;margin-top:4px", [link("Open session"), link("Save")])]); if (actions) actions.before(snap); }
      const b = replies.find((r) => (r.textContent || "").includes("Here's the step I use"));
      if (b) { const l = leaf("Rebuild", b); l?.after(el("span", font(500, 13, 20, C.txt2), "")); }
      // The side panel: the space, notifications, the work in this post.
      const aside = document.querySelector('aside[aria-label="About this post"]');
      if (aside) {
        const choice = (t, on) => el("div", "display:flex;gap:12px;align-items:flex-start;padding:6px 0", [radio(on), el("span", font(400, 15, 22, on ? C.txt : C.txt2), t)]);
        const work = (tag, line) => row([tagText(tag), note(line)]);
        aside.replaceChildren(el("div", "display:flex;flex-direction:column;gap:32px;padding:16px", [
          el("section", "display:flex;flex-direction:column;gap:8px", [sectionHead("Apps and coding"), el("p", `margin:0;${font(400, 15, 22, C.txt2)}`, "Build, debug and improve apps with AI."), note("Run by @kit and @maya"), el("div", `padding:12px;border-radius:8px;background:${C.ctl};${font(400, 13, 20, C.txt2)}`, "Share the step you're stuck on. Remove keys before posting. Bug reports for a tool go to its own support."), el("div", "display:flex;gap:16px", [link("About this space"), link("Leave")])]),
          el("section", "display:flex;flex-direction:column;gap:4px", [sectionHead("Notifications"), choice("All replies", false), choice("Replies to me and mentions", true), choice("Suggestions for my work", false), choice("Muted", false)]),
          el("section", "display:flex;flex-direction:column", [sectionHead("Shared work", 3), el("div", "height:8px"), work("Step 2 · Add the redirect URL", "Suggested edit by @testviewer · View reply"), work("Supabase auth starter", "Build by @kit · 1 step · View reply"), work("Deploy checklist", "Session by @ana · from a draft · View reply")]),
        ]));
      }
      // The reply box.
      const box = document.querySelector('[data-testid="reply-box"]');
      if (box) {
        const ta = box.querySelector("textarea"); if (ta) ta.placeholder = "Explain your idea, ask a question or share work that may help.";
        say("Add image or file", "Add a file", box); say("Make a step tile", "Add a step", box);
        const reply = leaves("Reply", box).find((e) => e.closest("button")); reply?.closest("button")?.before(el("span", "margin-right:16px", link("Build a reply")));
      }
    },

    shared() {
      const wall = document.querySelector('[aria-label="Wall"]') || leaf("Built something for this? Reply with a build.")?.closest("section,div");
      const region = wall;
      if (!region) return;
      const cardOf = (kind, title, by, why, rel, actions) => el("article", `background:${C.ctl};border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:8px`, [
        el("div", "display:flex;justify-content:space-between;gap:8px", [el("span", font(500, 13, 20, C.txt2), kind), note(by)]),
        el("div", font(500, 15, 22, C.txt), title),
        el("div", font(400, 13, 20, C.txt2), why),
        rel ? note(rel) : null,
        el("div", "display:flex;gap:16px;flex-wrap:wrap;margin-top:4px", actions.map((a) => link(a))),
      ]);
      region.replaceChildren(el("div", "display:flex;flex-direction:column;gap:16px", [
        note("In the order each piece was first shared."),
        el("div", "display:grid;grid-template-columns:1fr 1fr;gap:16px", [
          cardOf("Build", "Supabase auth starter", "@kit · 5h", "“It sets the redirect for local, preview and production.”", "1 step", ["Open build", "View reply", "Save", "Rebuild"]),
          cardOf("Step", "Add the redirect URL", "@testviewer · 4h", "“Reads the address from the environment instead of a fixed path.”", "Suggested edit to Step 2 of Dance studio bookings", ["Compare", "View reply", "Copy", "Add to a draft"]),
          cardOf("Session", "Deploy checklist", "@ana · 3h", "“My checklist for the first deploy, with the Supabase settings.”", "Shared from a draft on 16 Dec", ["Open session", "View reply", "Save"]),
        ]),
        el("div", `display:flex;justify-content:space-between;align-items:center;padding-top:16px;border-top:1px solid ${C.rule}`, [el("span", font(400, 15, 22, C.txt2), "Have a step, session or build to share?"), el("button", `height:32px;padding:0 16px;border-radius:999px;border:none;background:${C.btn};${font(500, 13, 20, "#06120B")}`, "Attach work")]),
      ]));
      const t = leaves("Shared work 3")[0]; if (t) { const b = t.closest("button"); if (b) { b.style.background = C.txt; b.style.color = C.page; } const r4 = leaves("Replies 5")[0]?.closest("button"); if (r4) { r4.style.background = C.ctl; r4.style.color = C.txt; } }
      
      say("Oldest first", "By when it was shared");
    },

    newpost() {
      const kinds = [["Ask for help", "Get unstuck on something you're making.", true], ["Request a build", "Find an example, or invite someone to build it.", false], ["Ask for feedback", "Share work and say what you want feedback on.", false], ["Discuss", "Compare approaches, share news or explore an idea.", false]];
      const kindRows = el("div", "display:flex;flex-direction:column", kinds.map(([t, d, on], i) => el("div", `display:flex;gap:12px;padding:8px 0;${i ? `border-top:1px solid ${C.rule}` : ""}`, [radio(on), el("span", "display:flex;flex-direction:column", [el("span", font(on ? 500 : 400, 15, 22, on ? C.txt : C.txt2), t), note(d)])])));
      const area = (t, muted) => el("div", `min-height:88px;box-sizing:border-box;padding:6px 12px;border-radius:6px;background:${C.ctl};box-shadow:inset 0 0 0 1px ${C.edge};${font(400, 15, 22, muted ? C.label : C.txt)}`, t);
      const body = [
        W.section("What would you like to do?", null, null, [kindRows]),
        W.section("Your post", null, null, [
          W.field("What is your post about?", null, [W.box("My Lovable app signs in locally but not after deployment")]),
          W.field("What are you trying to do, and where are you stuck?", null, [area("On localhost, sign-up works. On the Vercel deploy it goes back to the sign-in page with no error.")]),
          W.field("What have you tried?", "Optional", [area("I haven't tried much yet. I don't know where to start.", false), W.hint("It's fine if you don't know where to start.")]),
        ]),
        W.section("Work", 1, "Attach work", [
          el("div", `display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:8px;background:${C.well}`, [W.tag("Step 2 · Add the redirect URL"), note("From your draft Dance studio bookings"), el("span", font(400, 13, 20, C.txt2), "You are sharing this step only. The rest of your draft stays private.")]),
          el("div", "display:flex;gap:16px", [link("Add a step"), link("Add a file")]),
        ]),
        W.section("Where", null, null, [W.field("Space", null, [W.picker("Apps and coding")]), W.hint("Started from Apps and coding. One home space; the post can be linked from others.")]),
        W.section("About this work", null, null, [W.facts([["Tools", "Lovable, Supabase, Vercel", { mark: "From attached work" }], ["Model", "Not recorded", { muted: true }], ["Explain terms", "Please explain any technical terms", { note: "Shown to people replying" }]])]),
        el("div", `display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:8px;background:${C.well}`, [el("span", font(500, 13, 20, C.txt2), "Related posts you may want to read"), el("span", font(400, 15, 22, C.txt), "Supabase sign-in fails after Vercel deploy"), note("Ask for help · Answered · 3 Nov · matched on “Redirect URLs”, “Vercel”"), link("My question is different")]),
        W.hint("Check for private data and material you don't have permission to share. Scanning can't find everything."),
      ];
      W.mount(W.frame(440, W.head("OpenBuilds", "Start a post", "Posting in Apps and coding"), body, W.foot("Checked for keys before anyone sees it", [["Post", true]])));
    },

    replyAttach() {
      const box = document.querySelector('[data-testid="reply-box"]'); if (!box) return;
      const ta = box.querySelector("textarea"); if (ta) { ta.value = "Here's the deploy step I use. It sets the Site URL from the environment."; ta.style.color = C.txt; }
      const r = rect(box);
      const att = el("div", `display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:8px;background:${C.ctl};margin:0 0 12px`, [el("div", "display:flex;justify-content:space-between", [W.tag("Step 4 · Deploy to Vercel"), link("Remove")]), note("From your draft Booking widget · Snapshot of 16 Dec"), el("span", font(400, 13, 20, C.txt2), "You are sharing this step only. The rest of your draft stays private.")]);
      const attachBtn = leaves("Attach work", box)[0]?.closest("button"); const btnRow = attachBtn?.parentElement; if (btnRow) btnRow.before(att); else box.append(att);
      const menuRow = (t, sub, on, open) => el("div", `display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:6px;${on ? `background:${C.on}` : ""}`, [el("div", "display:flex;justify-content:space-between", [el("span", font(500, 15, 22, C.txt), t), open ? note("›") : null]), sub ? note(sub) : null]);
      const attach = leaves("Attach work", box)[0]; const ar = attach ? rect(attach) : { x: r.x + 60, y: r.y + r.h };
      place(panel(`padding:8px;box-shadow:0 24px 64px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:2px`, [
        el("div", `${font(500, 13, 20, C.txt2)};padding:6px 12px`, "Attach work"),
        menuRow("Your published work", "Builds, sessions and steps you've posted", false, true),
        menuRow("Your drafts", "Booking widget · Dance studio bookings", true, true),
        el("div", `display:flex;flex-direction:column;gap:2px;margin:2px 0 4px 12px;padding-left:12px;border-left:1px solid ${C.rule}`, [
          note("Booking widget · choose what to share"),
          ...[["Session 1 · Set up", false], ["Step 3 · Add Supabase", false], ["Step 4 · Deploy to Vercel", true]].map(([t, on]) => el("div", "display:flex;gap:10px;align-items:center;padding:4px 0", [el("span", `width:16px;height:16px;border-radius:4px;box-sizing:border-box;${on ? `background:${C.txt}` : `box-shadow:inset 0 0 0 1px ${C.edge}`}`), el("span", font(400, 15, 22, on ? C.txt : C.txt2), t)])),
        ]),
        menuRow("Saved work", "From your Library", false, true),
        menuRow("Paste a work link", "A build, session or step address", false, false),
      ]), ar.x, ar.y + 44, 360);
      const pop = [...document.querySelectorAll("[data-ob]")].pop(); const a2 = leaves("Attach work", box)[0]; if (pop && a2) { const bx = rect(box); pop.style.top = (bx.y - pop.offsetHeight - 8) + "px"; }
    },

    answered() {
      const rows = [["Kit Ward · 5h", "“Check Site URL and Redirect URLs in Supabase Auth settings…”", true], ["Kit Ward · 5h", "Build · Supabase auth starter", false], ["Test Viewer · 4h", "Suggested edit to Step 2 · Add the redirect URL", true]];
      const body = [
        W.section("What helped?", null, null, [
          W.hint("Choose replies, add a note, or mark answered without choosing."),
          el("div", "display:flex;flex-direction:column", rows.map(([who, what, on]) => el("div", `display:grid;grid-template-columns:16px minmax(0,1fr);gap:12px;padding:8px 0;border-top:1px solid ${C.rule}`, [el("span", `width:16px;height:16px;margin-top:3px;border-radius:4px;box-sizing:border-box;${on ? `background:${C.txt}` : `box-shadow:inset 0 0 0 1px ${C.edge}`}`), el("span", "display:flex;flex-direction:column;gap:2px", [el("span", font(500, 15, 22, on ? C.txt : C.txt2), who), note(what)])]))),
          W.field("Note", "Optional", [el("div", `min-height:64px;box-sizing:border-box;padding:6px 12px;border-radius:6px;background:${C.ctl};box-shadow:inset 0 0 0 1px ${C.edge};${font(400, 15, 22, C.txt)}`, "Adding the Vercel address to Redirect URLs in Supabase fixed it.")]),
        ]),
        W.section("Shown above the replies", null, null, [el("div", `padding:12px;border-radius:8px;background:${C.well};display:flex;flex-direction:column;gap:4px`, [el("span", font(500, 15, 22, C.txt), "Maya marked this answered"), note("Replies stay in time order.")])]),
      ];
      W.mount(W.frame(440, W.head("Ask for help · Apps and coding", "Mark answered", "My Lovable app signs in locally but not after deployment"), body, W.foot("Only you can mark or undo this", [["Mark answered", true]])));
    },

    compare() {
      const line = (sign, t, kind) => el("div", `display:grid;grid-template-columns:16px minmax(0,1fr);gap:8px;padding:6px 12px;${kind === "add" ? `background:rgba(93,202,165,.08)` : ""}`, [el("span", font(400, 13, 22, kind === "add" ? C.acc : C.label, M), sign), el("span", `${font(400, 15, 22, kind === "add" ? C.txt : C.label)};${kind === "del" ? "text-decoration:line-through" : ""}`, t)]);
      const body = [
        W.chips([["Changes", true], ["Original", false], ["Suggested", false]], false),
        el("div", `border-radius:8px;background:${C.well};padding:6px 0;display:flex;flex-direction:column`, [
          line("−", "After sign-in, send people back to /bookings.", "del"),
          line("+", "After sign-in, send people back to SITE_URL + /bookings, so local, preview and production each return to their own address.", "add"),
        ]),
        W.section("Compared against", null, null, [W.facts([["Original", "Step 2 as Maya posted it", { note: "16 Dec, 09:12", open: false }], ["Suggested", "@testviewer's edit", { note: "16 Dec, 11:40", open: false }], ["Changed", "The prompt", { open: false }]])]),
      ];
      W.mount(W.frame(440, W.head("Step 2 · Prompt", "Add the redirect URL", "Suggested edit in reply to Maya Chen", ["close"]), body, W.foot("Original unchanged until Maya uses it", [["Use this in a draft", true]])));
    },

    askHelp() {
      const tile = document.querySelector('[data-testid="attached-step"]'); if (!tile) return;
      const r = rect(tile);
      tile.after(el("div", `display:flex;gap:8px;align-items:center;margin:8px 0;${font(400, 13, 20, C.txt2)}`, [dot(), "Help requested for this step · ", link("1 post, answered")]));
      const item = (t, on, sub) => el("div", `display:flex;flex-direction:column;padding:8px 12px;border-radius:6px;${on ? `background:${C.on}` : ""}`, [el("span", font(on ? 500 : 400, 15, 22, on ? C.txt : C.txt2), t), sub ? note(sub) : null]);
      place(panel("padding:8px;box-shadow:0 24px 64px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:2px", [
        el("div", `${font(500, 13, 20, C.txt2)};padding:6px 12px`, "Step 2 · Add the redirect URL"),
        item("Copy"), item("Copy link"), item("Comment on this step"), item("Edit"),
        item("Ask for help with this piece", true, "Opens a post with this step attached."),
        item("Add to a draft"), item("Save"), item("Rebuild from here"),
      ]), r.x + r.w - 320, r.y + 28, 320);
    },

    space() {
      say("Made by @kit · 2 members", "Run by @kit and @maya");
      const post = leaves("Post here").find((e) => e.closest("a,button")); if (post) post.textContent = "Start a post";
      say("Most replied first · set by @kit", "Newest first, by when posted");
      const rules = leaves("Rules").find((e) => e.closest('[role="tab"]')); if (rules) { rules.textContent = "Shared work"; const tab = rules.closest('[role="tab"]'); const about = tab.cloneNode(true); about.textContent = "About"; tab.after(about); }
      const order = leaf("Newest first, by when posted");
      order?.before(el("div", `display:flex;flex-direction:column;gap:8px;padding:12px 16px;border-radius:8px;background:${C.ctl};margin-bottom:16px`, [
        el("div", "display:flex;justify-content:space-between;align-items:baseline", [el("span", font(500, 13, 20, C.txt2), "Space information"), link("Notifications: off")]),
        el("div", "display:flex;flex-direction:column;gap:4px", [
          el("span", font(400, 15, 22, C.txt), "Start here: sign-in that works locally but not after deploy"),
          el("span", font(400, 15, 22, C.txt2), "Share the step you're stuck on. Remove keys before posting."),
          el("span", font(400, 15, 22, C.txt2), "Not for: bug reports for a tool. Use the tool's own support."),
        ]),
      ]));
      cards();
    },

    findSpaces() {
      const sp = (name, purpose, examples, run) => el("div", `display:flex;flex-direction:column;gap:4px;padding:12px 0;border-top:1px solid ${C.rule}`, [el("div", "display:flex;justify-content:space-between;align-items:baseline", [el("span", font(500, 15, 22, C.txt), name), link("Join")]), el("span", font(400, 15, 22, C.txt2), purpose), note(examples), note(run)]);
      const body = [
        el("div", "display:flex;flex-direction:column;gap:12px", [W.search("Search by name or purpose"), W.chips([["A to Z", true], ["Newest", false]], false)]),
        el("div", "display:flex;flex-direction:column", [
          sp("Agents and automation", "Connect models, tools, data and workflows.", "RAG, MCP, n8n, Make, multi-agent setups, rate limits", "Run by @kit"),
          sp("Apps and coding", "Build, debug and improve apps with AI.", "Deploys, sign-in, databases, UI prompts, coding agents", "Run by @kit and @maya"),
          sp("Creative and everyday work", "Useful workflows that aren't apps.", "Images, video, audio, teaching, research, writing", "Run by @ana"),
          sp("Models and machine learning", "Run, adapt and test models.", "Local inference, quantisation, LoRAs, datasets, evaluations", "Run by @sam"),
        ]),
        W.section("Propose a space", null, null, [W.hint("Say what it's for, give two example posts, and name who will look after it. We check it doesn't overlap a space that exists.")]),
      ];
      W.mount(W.frame(440, W.head("OpenBuilds", "Find spaces", "4 spaces"), body, W.foot("Sorted A to Z", [["Propose a space"]])));
    },
  };
})();
