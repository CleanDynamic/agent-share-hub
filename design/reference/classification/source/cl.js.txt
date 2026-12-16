// Overlays for the classification proposal, drawn into the real Builds pages and the composer's Classification dialog.
(() => {
  const C = { txt: "#EDEFEC", txt2: "#A4AAA5", mute: "rgb(140,147,142)", panel: "rgb(27,31,28)", line: "rgb(42,47,43)", well: "rgb(18,21,19)", btn: "rgb(36,41,37)", sel: "rgb(200,205,200)", acc: "#6BE2A0" };
  const el = (tag, css, kids) => { const e = document.createElement(tag); if (css) e.style.cssText = css; for (const k of [].concat(kids ?? [])) e.append(k instanceof Node ? k : document.createTextNode(String(k))); return e; };
  const muted = (t, css = "") => el("span", `font:400 13px/18px var(--font-ui);color:${C.mute};${css}`, t);
  const leaf = (t, root = document) => [...root.querySelectorAll("*")].find((e) => e.children.length === 0 && (e.textContent || "").trim() === t);
  const leaves = (re, root = document) => [...root.querySelectorAll("*")].filter((e) => e.children.length === 0 && re.test((e.textContent || "").trim()));
  const chip = (t, kind) => el("span", `display:inline-flex;align-items:center;height:26px;padding:0 9px;border-radius:13px;font:400 13px var(--font-ui);color:${kind === "sug" ? C.txt2 : C.txt};${kind === "sug" ? `border:1px dashed ${C.mute}` : `background:${C.btn}`};white-space:nowrap`, kind === "sug" ? `Suggested: ${t}` : t);
  const box = (on) => el("span", `width:14px;height:14px;border-radius:4px;flex:none;border:1.5px solid ${on ? C.txt : C.mute};background:${on ? C.txt : "transparent"};display:inline-flex;align-items:center;justify-content:center;color:${C.panel};font:700 10px/1 var(--font-ui)`, on ? "✓" : "");
  const radio = (on) => el("span", `width:14px;height:14px;border-radius:50%;flex:none;border:1.5px solid ${on ? C.txt : C.mute};box-shadow:${on ? `inset 0 0 0 3px ${C.panel}` : "none"};background:${on ? C.txt : "transparent"}`);
  const link = (t) => el("span", `font:500 13px var(--font-ui);color:${C.txt};text-decoration:underline;text-underline-offset:3px;white-space:nowrap`, t);

  const CL = {
    // 1. the Builds › Classification view: each label says what it is about and where it came from
    cards() {
      const legend = [...document.querySelectorAll("p, div")].filter((e) => /^Under each facet/.test((e.textContent || "").trim())).sort((a, b) => a.textContent.length - b.textContent.length)[0]; if (legend) legend.replaceChildren(el("span", "", "Each label says what it describes and where it came from: you said, from n steps, or corrected. "), el("span", `color:${C.txt2}`, "Made with is how the work was made; Result is what was made; To rebuild is what a reader needs."));
      const card = (title) => [...document.querySelectorAll('[data-testid="classification-card"]')].find((c) => (c.textContent || "").includes(title));
      const setRows = (c, rows, head) => {
        if (head) { const h = [...c.querySelectorAll("div")].find((d) => d.children.length === 0 && /^@/.test(d.textContent || "")); if (h) h.textContent = head; }
        const dl = c.querySelector("dl"); const proto = dl.children[0];
        dl.replaceChildren(...rows.map(([label, src, values, note]) => {
          const r = proto.cloneNode(true); const dt = r.querySelector("dt"); const dd = r.querySelector("dd");
          dt.childNodes[0].textContent = label; dt.querySelector("span").textContent = src;
          const a = c.querySelector("dd a") || dd.querySelector("span");
          dd.replaceChildren(...values.map((v, i) => { const s = el("span", "", []); if (i) s.append(", "); const x = a.cloneNode(false); x.textContent = v; x.removeAttribute?.("href"); s.append(x); return s; }));
          if (note) dd.append(el("div", `font:400 12px/16px var(--font-ui);color:${C.mute};margin-top:2px`, note));
          return r;
        }));
      };
      const brief = card("Account research brief");
      if (brief) setRows(brief, [["Subject", "stated", ["Sales"]], ["Task", "stated", ["Research accounts"]], ["Result", "you marked", ["Document or report"]], ["Made with", "from 7 steps", ["Coordinating agents", "Browser interaction", "Tool calling"], "How it was made, not what the result does"], ["Actions", "from 3 steps", ["Reads the web without approval"], "Sends nothing"], ["Tools", "from 5 steps", ["Claude", "GPT-5", "Exa"]], ["Information", "stated", ["No personal information"]], ["Paid service", "stated", ["Usage charges"], "About £10 to £50 a month · Nov 2026"]], "@mira · Report");
      const notes = card("Call notes that write themselves");
      if (notes) setRows(notes, [["Subject", "stated", ["Sales"]], ["Task", "stated", ["Summarise calls"]], ["Result", "you marked", ["Automation workflow"]], ["Made with", "from 4 steps", ["Fixed output format"]], ["Actions", "from 2 steps", ["Posts to Notion after approval"]], ["Tools", "from 6 steps", ["Claude", "Notion", "Zoom"]], ["Information", "stated", ["Personal information"], "Sent to Claude and Zoom"], ["Paid service", "corrected", ["Usage charges"], "Under £10 a month · Nov 2026"]], "@maya · Workflow");
      const inbox = card("Inbox triage in one prompt");
      if (inbox) setRows(inbox, [["Subject", "stated", ["Sales"]], ["Task", "stated", ["Sort email"]], ["Result", "you marked", ["Assistant configuration"]], ["Made with", "from 1 step", ["System instructions"]], ["Actions", "from 1 step", ["Labels email after you approve"]], ["Tools", "from 2 steps", ["Claude", "Gmail"]], ["Information", "stated", ["Confidential business information"]], ["Paid service", "from 1 step", ["No paid service"]]], "@kit · Assistant");
      leaves(/· Regulated area$/).forEach((e) => { e.textContent = e.textContent.replace(" · Regulated area", ""); });
      const f = leaf("Facets shown"); if (f) f.textContent = "Labels shown";
      CL.table();
    },
    // 2. the Filters dialog: six groups first, the rest behind one link
    filters() {
      const d = document.querySelector('[role="dialog"]'); const c = d.cloneNode(true); c.id = "clclone"; d.style.visibility = "hidden"; d.after(c);
      const groups = c.querySelector('[role="group"][aria-label="Filter groups"]');
      const right = groups.nextElementSibling || groups.parentElement.nextElementSibling;
      const sec = (title, side, kids) => el("section", "margin-bottom:22px", [el("div", "display:flex;justify-content:space-between;margin-bottom:8px", [el("span", `font:500 13px/16px var(--font-ui);color:${C.txt}`, title), muted(side)])].concat(kids));
      const row = (on, t, n, r = false) => el("div", "display:flex;align-items:center;gap:10px;height:30px", [r ? radio(on) : box(on), el("span", `flex:1;font:400 13px var(--font-ui);color:${C.txt}`, t), muted(String(n))]);
      const seg = (items, on) => el("div", `display:inline-flex;border:1px solid ${C.line};border-radius:8px;overflow:hidden`, items.map((t) => el("span", `padding:5px 10px;font:500 12px var(--font-ui);color:${C.txt};background:${t === on ? C.btn : "transparent"}`, t)));
      right.replaceChildren(el("div", "padding:0 2px", [
        sec("Result", "Any", [row(false, "Web app", 11), row(false, "Automation workflow", 9), row(false, "Assistant configuration", 6), row(false, "Document or report", 5), el("div", "padding-top:4px", link("Show all 31"))]),
        sec("Subject", "Sales", [row(false, "Software development", 31), row(true, "Sales", 22), row(false, "Marketing", 18), el("div", "padding-top:4px", link("Search 140 subjects"))]),
        sec("Tools", "Claude Code", [row(true, "Claude Code", 34), row(false, "Cursor", 21), row(false, "Supabase", 12), el("div", "display:flex;gap:10px;align-items:center;margin-top:8px", [seg(["Any selected", "All selected"], "Any selected"), muted("Used for"), el("span", `height:28px;display:inline-flex;align-items:center;padding:0 10px;border:1px solid ${C.line};border-radius:6px;font:400 12px var(--font-ui);color:${C.mute}`, "Any role ▾")])]),
        sec("To rebuild", "Any", [row(false, "No code changes needed", 41), row(false, "No paid service", 38), row(false, "No setup beyond an account", 27)]),
        sec("Actions without approval", "Any", [row(false, "Sends messages", 6), row(false, "Changes files or records", 14), row(false, "Spends money", 1), row(false, "None", 52)]),
        sec("AI when used", "Any", [row(false, "Needs AI", 61, true), row(false, "AI optional", 12, true), row(false, "No AI needed", 47, true)]),
        el("div", `padding-top:10px;border-top:1px solid ${C.line};display:flex;flex-direction:column;gap:4px`, [link("12 more filters"), muted("Inputs and outputs, techniques, where it ran, model size and licence, app pattern, language, stage, reuse terms, content notices, sensitive use, information handled, organisation type")]),
      ]));
      for (let x = right; x && x !== c.parentElement; x = x.parentElement) { x.style.maxHeight = "none"; x.style.height = "auto"; x.style.overflow = "visible"; }
      c.style.top = "120px"; c.style.transform = "translateX(-50%)"; c.style.bottom = "auto";
      const lbl = [...c.querySelectorAll("button span")].find((s) => s.textContent === "Classification"); if (lbl) lbl.textContent = "About the build";
    },
    // 3. the table's words
    table() {
      const map = { "Autonomous agent": "AI agent", "Configured assistant": "Assistant configuration", "Free plans": "No paid service", "Under £10/mo": "Usage charges", "Paid plan": "Paid subscription", "£10 to £50/mo": "Usage charges", "Cost to use": "Paid service", "What was built": "Result", "Field": "Subject", "Multi-agent system": "Document or report" };
      [...document.querySelectorAll("td *, th *, td, th")].filter((e) => e.children.length === 0).forEach((e) => { const t = (e.textContent || "").trim(); if (map[t]) e.textContent = map[t]; });
      [...document.querySelectorAll("button span, span")].filter((e) => e.children.length === 0 && e.textContent === "Field").forEach((e) => { e.textContent = "Subject"; });
      const auto = leaf("Autonomy"); if (auto) auto.textContent = "Actions";
      const two = leaf("2 of 4"); if (two) two.textContent = "Sends nothing";
    },
    // 4. the composer's Classification dialog
    editor() {
      const d = document.querySelector('[role="dialog"]'); const c = d.cloneNode(true); c.id = "clclone"; d.style.visibility = "hidden"; d.after(c);
      c.style.maxHeight = "none";
      const mono = [...c.querySelectorAll("*")].find((e) => e.children.length === 0 && /Web app · Runs on AI/.test(e.textContent || ""));
      if (mono) { mono.textContent = "Web app · Claude · Microsoft 365 · No code changes needed"; mono.after(el("div", `font:inherit;color:${C.txt2};margin-top:2px`, "Tax · Analyse numbers · Work"), el("div", "margin-top:8px", chip("Sensitive use: finance"))); }
      const titleRow = leaf("Optional", c); let body = titleRow; while (body && !(body.textContent || "").includes("Age suitability")) body = body.parentElement;
      const sub = (t) => el("div", `font:500 13px/16px var(--font-ui);color:${C.txt2};margin:18px 0 4px`, t);
      const row = (label, right, kids, src) => el("div", `padding:10px 0;border-top:1px solid ${C.line}`, [el("div", "display:flex;justify-content:space-between;align-items:baseline;gap:10px", [el("span", `font:400 15px/20px var(--font-ui);color:${C.txt}`, label), right ? muted(right) : ""]), el("div", "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px", kids), src ? muted(src, "display:block;margin-top:4px") : ""]);
      const res = (on, name, kind, note) => el("div", "display:flex;gap:10px;align-items:center;padding:4px 0", [box(on), el("span", `font:400 13px var(--font-data);color:${on ? C.txt : C.txt2}`, name), el("span", `font:400 13px var(--font-ui);color:${C.txt2}`, `· ${kind}`), note ? muted(note, "margin-left:auto") : ""]);
      const wrap = el("div", "padding:0 24px 8px", [
        sub("About it"),
        row("Subject", "you said", [chip("Tax"), chip("Personal finance", "sug")], "Charities is no longer suggested: \"36% charity rate\" is a tax rule, not the subject."),
        row("Task", "from the post", [chip("Analyse numbers and statistics"), chip("Write text", "sug")], "Write code is how it was made, not what it does."),
        row("Used for", "", [chip("Work"), muted("Organisation type: not set")]),
        sub("What it is"),
        row("Result", "you mark what counts", [el("div", "width:100%", [res(true, "iht-desk-calculator.html", "Web app", "Primary"), res(true, "Printed summary", "Document or report"), res(false, "waterfall-style-3.png", "Image", "Shows the build"), res(false, "estates-clean.csv", "Dataset", "Made along the way")])]),
        row("Inputs and outputs", "from Steps 14 and 19", [chip("Structured data → Document")]),
        sub("Using it"),
        row("AI", "from 22 steps", [chip("Used to make it"), chip("Optional when used")], "Only the letter drafter (Step 19) needs AI. The calculator runs without it."),
        row("Actions without approval", "from Step 19", [chip("Drafts letters"), muted("Sends nothing")], "Second-line review before a letter goes out (Step 22, a person)."),
        sub("Rebuilding it"),
        row("To rebuild", "suggested", [chip("No code changes needed"), chip("Connect Microsoft 365"), chip("Usage charges: Claude")], "About £18.40 to rebuild · 16 Dec 2026"),
        sub("Notices"),
        row("Sensitive use", "", [chip("Finance or legal advice", "sug")], "Shown as: The builder describes a use that may affect people's finances. OpenBuilds has not assessed it."),
        row("Information handled", "you said", [chip("No personal information")], "Every client is hypothetical."),
        row("Content notices", "", [chip("None reported")]),
      ]);
      if (body) { const keepHead = [...body.children].slice(0, 0); void keepHead; titleRow.parentElement.replaceWith(wrap); [...body.children].filter((x) => x !== wrap && x.contains(leaf("Field", x) || null)).forEach((x) => x.remove()); }
      [...c.querySelectorAll("*")].filter((e) => e.children.length > 0 && ["Summary", "Field", "Task", "Setting", "Tools and stack", "Data handled", "Age suitability", "From the build", "Build details"].some((t) => leaf(t, e) && e !== wrap && !wrap.contains(e) && e.querySelector("svg") && (e.textContent || "").length < 260)).forEach((e) => { if (!e.contains(wrap) && !wrap.contains(e) && e.parentElement && !e.parentElement.closest("#clclone > div:first-child h2")) e.remove(); });
      c.style.height = "auto"; c.style.bottom = "auto"; c.style.overflow = "visible";
      for (let x = wrap.parentElement; x && x !== c; x = x.parentElement) { x.style.maxHeight = "none"; x.style.height = "auto"; x.style.overflow = "visible"; x.style.flex = "0 0 auto"; }
    },
  };
  window.CL = CL;
})();
