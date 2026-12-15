/* CN reference: films every view whole page. Run from the repo root with a dev server on :8080: node design/reference/connectivity/source/shoot.cjs (OUT=dir, ONLY=name,name, CHROME=path). Views and their changes: views.js; helpers: lib.js. */
const { chromium } = require("playwright");
const fs = require("fs");
const LIB = fs.readFileSync(__dirname + "/lib.js", "utf8");
const K = "http://127.0.0.1:8080/dev/kit/pages/";
const V = require(process.env.VIEWS || "./views2.js");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  for (const v of V) {
    if (only && !only.includes(v.name)) continue;
    for (const side of v.today === false ? ["proposed"] : ["today", "proposed"]) {
      const p = await b.newPage({ viewport: { width: 1440, height: v.h || 900 } });
      try { await p.goto(K + v.url, { waitUntil: "networkidle", timeout: 60000 }); } catch (e) {}
      await p.waitForTimeout(1300);
      await p.addScriptTag({ content: LIB });
      if (v.prep) await v.prep(p);
      try { await p.evaluate(side === "today" ? (v.t || "0") : v.p); } catch (e) { console.log(v.name, side, "ERR", e.message.slice(0, 200)); }
      if (v.after) await v.after(p, side);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${process.env.OUT || "design/audits/cn/shots"}/${v.name}-${side}.jpg`, type: "jpeg", quality: 78, fullPage: true });
      await p.close();
    }
    console.log("ok", v.name);
  }
  await b.close();
})();
