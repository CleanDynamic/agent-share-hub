const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const [mode, ...names] = process.argv.slice(2);
  const scenes = JSON.parse(fs.readFileSync("scenes.json"));
  const b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  for (const name of names.length ? names : Object.keys(scenes)) {
    await p.goto("file://" + process.cwd() + "/" + name + ".html");
    await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => { location.reload; });
    // re-measure after fonts: reload script state
    await p.reload(); await p.evaluate(() => document.fonts.ready);
    await p.evaluate(() => new Promise((r) => setTimeout(r, 50)));
    if (mode === "stills") {
      for (const t of (process.env.TS||"0,3.2,5.5").split(",").map(Number)) { await p.evaluate((t) => setT(t), t); await p.screenshot({ path: `/tmp/still-${name}-${t}.jpg`, type: "jpeg", quality: 85 }); }
    } else {
      const dir = `frames/${name}`; fs.mkdirSync(dir, { recursive: true });
      const n = Math.round(scenes[name] * 30);
      for (let f = 0; f < n; f++) { await p.evaluate((t) => setT(t), f / 30); await p.screenshot({ path: `${dir}/${String(f).padStart(4, "0")}.jpg`, type: "jpeg", quality: 92 }); }
      console.log(name, n);
    }
  }
  await b.close();
})();
