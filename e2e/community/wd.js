/* The classification windows drawn with the step windows' recipe (WD series, design/reference/step-windows/source/proposed.html):
   440 wide, padding 24, sections 32 apart; eyebrow 13, title 20/500, place 13; section heads 17/500 as facts with "· n";
   labels 13/500 above controls; body 15; 32px controls, radius 6; facts as rows of key (128) and value; footer status left,
   one action right. */
(() => {
  const C = { win: "#1B1F1C", ctl: "#242925", on: "#323833", edge: "#646B66", well: "#121513", rule: "#2A302C", foot: "#161917", label: "#8C938E", txt2: "#A4AAA5", txt: "#EDEFEC", acc: "#5DCAA5", page: "#040504" };
  const F = "Geist,system-ui,sans-serif", M = "'Geist Mono',ui-monospace,monospace";
  const font = (w, s, l, c, f = F) => `font:${w} ${s}px/${l}px ${f};color:${c}`;
  const el = (tag, css, kids) => { const e = document.createElement(tag); if (css) e.style.cssText = css; for (const k of [].concat(kids ?? [])) if (k != null && k !== false) e.append(k); return e; };
  const svg = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("width", "16"); s.setAttribute("height", "16"); s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("fill", "none"); s.setAttribute("stroke", C.txt2); s.setAttribute("stroke-width", "1.5"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.style.flexShrink = "0"; const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.append(p); return s; };
  const G = { prev: "M10 4 6 8l4 4", next: "M6 4l4 4-4 4", close: "M4.5 4.5l7 7M11.5 4.5l-7 7", down: "M4 6l4 4 4-4", search: "M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM14 14l-3.5-3.5", check: "M3.5 8.5l3 3 6-7" };
  const square = (g) => el("button", `width:32px;height:32px;border-radius:6px;border:none;background:${C.ctl};display:inline-flex;align-items:center;justify-content:center;padding:0`, svg(G[g]));

  const W = {
    frame(width, head, body, foot) {
      return el("div", `position:relative;width:${width}px;box-sizing:border-box;background:${C.win};border-radius:12px;box-shadow:0 24px 64px rgba(0,0,0,.55);display:flex;flex-direction:column`, [head, el("div", "padding:24px;display:flex;flex-direction:column;gap:32px", body), foot]);
    },
    head(eyebrow, title, place, icons = ["close"]) {
      return el("div", "padding:24px 24px 0;display:flex;flex-direction:column;gap:4px", [
        el("div", "display:flex;align-items:center;justify-content:space-between;height:32px;gap:12px", [el("span", font(400, 13, 20, C.label), eyebrow), el("span", "display:flex;gap:8px", icons.map(square))]),
        el("h3", `margin:0;${font(500, 20, 28, C.txt)}`, title),
        place ? el("p", `margin:0;${font(400, 13, 20, C.label)}`, place) : null,
      ]);
    },
    section(title, count, action, kids) {
      return el("section", "display:flex;flex-direction:column;gap:12px", [
        el("div", "display:flex;align-items:baseline;justify-content:space-between;gap:12px", [
          el("h4", `margin:0;display:flex;gap:6px;align-items:baseline;${font(500, 17, 24, C.txt)}`, [title, count != null ? el("span", font(400, 13, 20, C.label), `· ${count}`) : null]),
          action ? W.link(action) : null,
        ]),
      ].concat(kids));
    },
    link: (t) => el("button", `border:none;background:none;padding:0;${font(500, 13, 20, C.txt2)};text-decoration:underline;text-underline-offset:3px;text-decoration-color:rgba(140,147,142,.5);white-space:nowrap`, t),
    field(label, right, kids) {
      return el("div", "display:flex;flex-direction:column;gap:8px", [
        el("div", "display:flex;justify-content:space-between;gap:12px", [el("label", font(500, 13, 20, C.txt2), label), right ? el("span", font(400, 13, 20, C.label), right) : null]),
      ].concat(kids));
    },
    box: (text, muted) => el("div", `min-height:32px;box-sizing:border-box;padding:5px 12px;border-radius:6px;background:${C.ctl};box-shadow:inset 0 0 0 1px ${C.edge};${font(400, 15, 22, muted ? C.label : C.txt)};display:flex;align-items:center;gap:8px`, text),
    search: (text) => el("div", `height:32px;box-sizing:border-box;padding:0 12px;border-radius:6px;background:${C.ctl};box-shadow:inset 0 0 0 1px ${C.edge};${font(400, 15, 22, C.label)};display:flex;align-items:center;gap:8px`, [svg(G.search), text]),
    picker: (text) => el("div", `height:32px;box-sizing:border-box;padding:0 12px;border-radius:6px;background:${C.ctl};box-shadow:inset 0 0 0 1px ${C.edge};${font(400, 15, 22, C.txt)};display:flex;align-items:center;justify-content:space-between;gap:8px`, [text, svg(G.down)]),
    chip: (t, on, count) => el("button", `height:32px;padding:0 12px;border-radius:6px;border:none;${font(500, 13, 20, on ? C.txt : C.txt2)};background:${on ? C.on : C.ctl};box-shadow:inset 0 0 0 1px ${on ? C.edge : "transparent"};display:inline-flex;align-items:center;gap:6px;white-space:nowrap`, [t, count != null ? el("span", font(400, 13, 20, C.label, M), String(count)) : null]),
    chips: (items, wrap = true) => el("div", `display:flex;gap:4px;flex-wrap:${wrap ? "wrap" : "nowrap"}`, items.map(([t, on, n]) => W.chip(t, on, n))),
    hint: (t) => el("span", font(400, 13, 20, C.label), t),
    mark: (t) => el("span", `align-self:flex-start;display:inline-flex;align-items:center;height:16px;padding:0 6px;border-radius:5px;background:${C.page};box-shadow:inset 0 0 0 1px ${C.label};${font(400, 10, 16, C.label, M)};white-space:nowrap`, t),
    tag: (t) => el("span", `align-self:flex-start;display:inline-flex;align-items:center;height:20px;padding:0 6px;border-radius:5px;box-shadow:inset 0 0 0 1px ${C.acc};${font(400, 12, 20, C.acc, M)};white-space:nowrap`, t),
    /* Facts as rows: key 128, value, a chevron where the row opens. [key, value, {muted, mark, note, open}] */
    facts(rows) {
      return el("div", "display:flex;flex-direction:column", rows.map(([k, v, o = {}]) => el("div", `display:grid;grid-template-columns:128px minmax(0,1fr) 16px;gap:12px;align-items:start;padding:12px 0;border-top:1px solid ${C.rule}`, [
        el("span", font(500, 13, 20, C.txt2) + ";padding-top:1px", k),
        el("span", "display:flex;flex-direction:column;gap:4px;min-width:0", [
          el("span", font(400, 15, 22, o.muted ? C.label : C.txt), v),
          o.mark ? W.mark(o.mark) : null,
          o.note ? el("span", font(400, 13, 20, C.label), o.note) : null,
        ]),
        o.open === false ? el("span") : el("span", "padding-top:3px", svg(G.next)),
      ])));
    },
    /* Choice rows: a 16 check, the words, the count. [words, on, count, sub] */
    checks(rows) {
      return el("div", "display:flex;flex-direction:column", rows.map(([t, on, n, sub, tag]) => el("div", `display:grid;grid-template-columns:16px minmax(0,1fr) auto;gap:12px;align-items:start;padding:8px 0;border-top:1px solid ${C.rule}`, [
        el("span", `width:16px;height:16px;margin-top:3px;border-radius:4px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;${on ? `background:${C.txt}` : `box-shadow:inset 0 0 0 1px ${C.edge}`}`, on ? (() => { const s = svg(G.check); s.setAttribute("stroke", C.win); s.setAttribute("width", "12"); s.setAttribute("height", "12"); return s; })() : null),
        el("span", "display:flex;flex-direction:column;gap:4px;min-width:0", [tag ? W.tag(t) : el("span", font(400, 15, 22, on ? C.txt : C.txt2), t), sub ? el("span", font(400, 13, 20, C.label), sub) : null]),
        n != null ? el("span", font(400, 13, 22, C.label, M) + ";font-variant-numeric:tabular-nums", String(n)) : el("span"),
      ])));
    },
    /* Names as text buttons, the Hidden row's shape. */
    names(label, names, last) {
      return el("div", `display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 16px;padding-top:16px;border-top:1px solid ${C.rule}`, [el("span", font(500, 13, 20, C.txt2), label)].concat(names.map(W.link), last ? [W.link(last)] : []));
    },
    well: (kids) => el("div", `display:flex;flex-direction:column;gap:4px;padding:12px;border-radius:6px;background:${C.well}`, kids),
    foot(left, buttons) {
      return el("div", `display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 24px;background:${C.foot};border-radius:0 0 12px 12px`, [
        el("span", font(400, 13, 20, C.label), left),
        el("span", "display:flex;gap:8px", buttons.map(([t, primary]) => el("button", `height:32px;padding:0 16px;white-space:nowrap;flex-shrink:0;border-radius:6px;border:none;background:${primary ? C.txt : C.ctl};box-shadow:inset 0 0 0 1px ${primary ? C.txt : C.edge};${font(500, 13, 20, primary ? C.win : C.txt)}`, t))),
      ]);
    },
    /* Over the real page: hide its dialogs, lay the scrim, place the window 48 from the top. */
    mount(win) {
      document.querySelectorAll('[role="dialog"], #clclone').forEach((d) => { d.style.visibility = "hidden"; });
      document.querySelectorAll('[data-wd]').forEach((d) => d.remove());
      const layer = el("div", `position:absolute;left:0;top:0;width:100%;min-height:${Math.max(document.documentElement.scrollHeight, innerHeight)}px;background:rgba(4,5,4,.72);z-index:9999;display:flex;justify-content:center;align-items:flex-start;padding:48px 0;box-sizing:border-box`, win);
      layer.dataset.wd = "1"; document.body.append(layer);
    },
  };

  window.WD = {
    W,
    editor() {
      const body = [
        W.section("Card", null, null, [
          W.well([el("span", font(500, 15, 22, C.txt), "Web app · Claude · Microsoft 365 · No code changes needed"), el("span", font(400, 13, 20, C.label), "Tax · Analyse numbers · Work · Sensitive use: finance")]),
          W.hint("Made from the answers below."),
        ]),
        W.section("About it", null, null, [
          W.field("Subject", "Suggested from the steps", [W.chips([["Tax", true], ["Personal finance", false]]), W.hint("Charities is no longer suggested: “36% charity rate” is a tax rate.")]),
          W.field("Task", null, [W.chips([["Analyse numbers", true], ["Write text", false]]), W.hint("Write code is how it was made, so it sits under Made with.")]),
          W.field("Used for", null, [W.chips([["Work", true], ["Personal", false], ["Learning", false]], false)]),
        ]),
        W.section("Results", 2, "Add a result", [
          W.checks([["iht-desk-calculator.html", true, null, "Web app · Main result", true], ["Printed summary", true, null, "Document or report", true]]),
          W.field("Not results", null, [W.checks([["waterfall-style-3.png", false, null, "Image · Shows the build", true], ["estates-clean.csv", false, null, "Dataset · Made along the way", true]])]),
        ]),
        W.section("Using it", null, null, [W.facts([
          ["AI to make it", "Used", { mark: "From 22 steps" }],
          ["AI when used", "Optional", { note: "Only the letter drafter, Step 19, needs AI. The calculator runs without it." }],
          ["Without approval", "Drafts letters · sends nothing"],
          ["Review", "Step 22 · a person"],
        ])]),
        W.section("To rebuild", null, null, [W.facts([
          ["Code changes", "None needed"],
          ["Setup", "Connect Microsoft 365"],
          ["Paid service", "Usage charges: Claude"],
          ["Cost", "About £18.40 to rebuild", { note: "16 Dec 2026" }],
        ])]),
        W.section("Notices", null, null, [W.facts([
          ["Sensitive use", "Finance or legal advice", { mark: "Suggested", note: "OpenBuilds has not assessed it." }],
          ["Information", "No personal information", { note: "Every client is hypothetical." }],
          ["Content", "None reported"],
        ])]),
        W.names("Hidden · 4", ["Inputs and outputs", "Techniques", "Language", "Reuse terms"], "Show all"),
      ];
      W.mount(W.frame(440, W.head("Classification · Draft", "Inheritance tax desk calculator", "@amara"), body, W.foot("Saved · just now", [["Done"]])));
    },
    filters() {
      const body = [
        el("div", "display:flex;flex-direction:column;gap:12px", [W.search("Find a filter"), W.chips([["About the build", true, 3], ["Rebuilds and likes", false, 2], ["Structure", false, 1], ["Saved", false, 2]])]),
        W.section("Result", null, "Show all 31", [W.checks([["Web app", false, 11], ["Automation workflow", false, 9], ["Assistant configuration", false, 6], ["Document or report", false, 5]])]),
        W.section("Subject", 1, "Search 140", [W.checks([["Software development", false, 31], ["Sales", true, 22], ["Marketing", false, 18]])]),
        W.section("Tools", 1, null, [
          W.chips([["Any selected", true], ["All selected", false]], false),
          W.checks([["Claude Code", true, 34], ["Cursor", false, 21], ["Supabase", false, 12]]),
          W.field("Used for", null, [W.picker("Any role")]),
        ]),
        W.section("To rebuild", null, null, [W.checks([["No code changes needed", false, 41], ["No paid service", false, 38], ["No setup beyond an account", false, 27]])]),
        W.section("Actions without approval", 1, null, [W.checks([["Sends nothing", true, 52], ["Sends messages", false, 6], ["Changes files or records", false, 14], ["Spends money", false, 1]])]),
        W.section("AI when used", null, null, [W.checks([["Needs AI", false, 61], ["AI optional", false, 12], ["No AI needed", false, 47]])]),
        W.names("More · 12", ["Inputs and outputs", "Techniques", "Where it ran", "App pattern", "Stage", "Model size", "Licence", "Language", "Reuse terms", "Information", "Content notices", "Organisation"]),
        W.checks([["Add a column for each filter", true]]),
      ];
      W.mount(W.frame(440, W.head("Builds · 120", "Filters", el("span", "display:flex;gap:12px;align-items:baseline", ["6 on", W.link("Clear all")])), body, W.foot("18 builds match", [["Apply", true]])));
    },
    /* Every card on the page, as a tile in the same recipe: eyebrow, title, facts with where each came from. */
    cards() {
      const grid = document.querySelector('[data-testid="classification-card"]')?.parentElement; if (grid) { grid.style.gap = "24px"; grid.style.alignItems = "start"; }
      for (const card of document.querySelectorAll('[data-testid="classification-card"]')) {
        const title = card.querySelector("a")?.textContent || ""; const sub = [...card.querySelectorAll("div")].find((d) => d.children.length === 0 && /^@/.test(d.textContent || ""))?.textContent || "";
        const [who, kindRaw] = sub.split(" · "); const kind = ({ Agent: "AI agent", App: "Web app" })[kindRaw] || kindRaw;
        const LBL = { Field: "Subject", "What was built": "Result", Techniques: "Made with", Autonomy: "Actions", "Tools and stack": "Tools", "Data handled": "Information", "Cost to use": "Paid service" };
        const VAL = [[/^AI acts with approval gates$/, "Acts after approval"], [/^Fully autonomous$/, "Acts without approval"], [/^AI suggests and you approve$/, "Suggests, you act"], [/^Extra usage.*$/, "Usage charges"], [/^Free plans are enough$/, "No paid service"], [/^Paid plan.*$/, "Paid subscription"], [/Personal data/, "Personal information"], [/Public data only/, "Public information only"], [/Confidential business data/, "Confidential business information"], [/^Configured assistant$/, "Assistant configuration"], [/^Autonomous agent$/, "AI agent"], [/Multi-agent orchestration/, "Coordinating agents"], [/Browser use/, "Browser interaction"], [/Tool use/, "Tool calling"], [/System prompt/, "System instructions"], [/Single agent, /, ""]];
        const fixV = (v) => VAL.reduce((a, [re, to]) => a.replace(re, to), v);
        const rows = [...card.querySelectorAll("dl > div")].map((r) => { const dt = r.querySelector("dt"); const dd = r.querySelector("dd"); const note = dd.querySelector(":scope > div")?.textContent; const value = [...dd.children].filter((c) => c.tagName !== "DIV").map((c) => c.textContent).join("").trim() || dd.textContent; const k = dt.childNodes[0].textContent; return [LBL[k] || k, (dt.querySelector("span")?.textContent || "").replace(/tiles?$/, (m) => (m === "tile" ? "step" : "steps")).replace(/^derived$/, "Worked out"), fixV(value), note]; });
        card.style.cssText = `background:${C.win};border:none;border-radius:12px;padding:24px;display:flex;flex-direction:column;gap:16px`;
        card.replaceChildren(
          el("div", "display:flex;flex-direction:column;gap:4px", [el("span", font(400, 13, 20, C.label), [kind, " · ", who].join("")), el("span", font(500, 17, 24, C.txt), title)]),
          el("div", "display:flex;flex-direction:column", rows.map(([k, src, v, note]) => el("div", `display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;align-items:start;padding:10px 0;border-top:1px solid ${C.rule}`, [
            el("span", "display:flex;flex-direction:column;gap:4px", [el("span", font(500, 13, 20, C.txt2), k), src ? W.mark(src.replace(/^stated$/, "You said").replace(/^you marked$/, "You marked").replace(/^corrected$/, "Corrected").replace(/^from /, "From ")) : null]),
            el("span", "display:flex;flex-direction:column;gap:4px;min-width:0", [el("span", font(400, 15, 22, C.txt), v), note ? el("span", font(400, 13, 20, C.label), note) : null]),
          ]))),
        );
      }
      const legend = [...document.querySelectorAll("p, div")].filter((e) => /^Each label says/.test((e.textContent || "").trim())).sort((a, b) => a.textContent.length - b.textContent.length)[0];
      const gx = grid ? grid.getBoundingClientRect().left : 0;
      const clear = [...document.querySelectorAll("a, button")].find((b) => (b.textContent || "").trim() === "Clear all"); let chipsRow = clear?.parentElement; while (chipsRow && !/Subject/.test(chipsRow.textContent || "")) chipsRow = chipsRow.parentElement;
      if (chipsRow && grid) chipsRow.style.transform = `translateX(${gx - chipsRow.getBoundingClientRect().left}px)`;
      if (legend) { legend.style.cssText = `${font(400, 13, 20, C.label)};display:block;margin:16px 0 16px`; legend.textContent = "Under each label: where it came from. Made with is how it was made, Result is what was made."; const g2 = grid.getBoundingClientRect().left; legend.style.paddingLeft = `${g2 - legend.getBoundingClientRect().left}px`; }
    },
    /* A card opened: the build's classification as a reader sees it. */
    reader() {
      const body = [
        el("p", `margin:0;${font(400, 15, 22, C.label)}`, "Document or report · Sales · Sends nothing"),
        W.section("About it", null, null, [W.facts([["Subject", "Sales", { open: false }], ["Task", "Research accounts", { open: false }], ["Result", "Document or report", { mark: "You marked", open: false }]])]),
        W.section("Made with", null, null, [W.facts([["Techniques", "Coordinating agents, browser interaction, tool calling", { mark: "From 7 steps", note: "How it was made, not what the result does." }], ["Tools", "Claude, GPT-5, Exa", { mark: "From 5 steps" }]])]),
        W.section("Using it", null, null, [W.facts([["Without approval", "Reads the web", { mark: "From 3 steps", open: false }], ["Sends", "Nothing", { open: false }], ["AI when used", "Not stated", { muted: true, open: false }]])]),
        W.section("To rebuild", null, null, [W.facts([["Paid service", "Usage charges", { note: "About £10 to £50 a month · Nov 2026", open: false }], ["Code changes", "Not stated", { muted: true, open: false }]])]),
        W.section("Notices", null, null, [W.facts([["Information", "No personal information", { open: false }], ["Sensitive use", "None", { open: false }]])]),
      ];
      W.mount(W.frame(440, W.head("Classification · Build", "Account research brief", "@mira · 6 sessions · 26 steps", ["prev", "next", "close"]), body, W.foot("Labelled by @mira", [["Suggest an edit"]])));
    },
  };
})();
