const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const clamp = (x) => Math.max(0, Math.min(1, x));
const MOVE = 0.55;
const list = document.getElementById("list");
const secs = [...document.querySelectorAll(".sec")];
const byI = new Map(secs.map((e) => [+e.dataset.i, e]));
const nat = new Map(secs.map((e) => [e, e.querySelector(".inner").offsetHeight]));
const fills = new Map();
for (const e of EV) if (e.type !== undefined) { const el = byI.get(e.type).querySelector(".fill"); fills.set(e.type, { el, base: el.textContent, col: el.style.color }); }
function order(o) { for (const i of o) list.appendChild(byI.get(i)); }
function tops(o) { order(o); const m = new Map(); for (const i of o) m.set(i, byI.get(i).offsetTop); return m; }
const TA = tops(OB), TB0 = null;
// tops measured with final fill text so heights match after typing
for (const [i, f] of fills) { const ev = EV.find((e) => e.type === i); f.el.textContent = ev.text; }
const topsA = tops(OA), topsB = tops(OB);
for (const [i, f] of fills) f.el.textContent = f.base;
order(OA);
const status = document.getElementById("status");
function vOf(i, t) {
  let v = 1, op = 1;
  for (const e of EV) {
    if (e.i !== i || e.t > t) continue;
    const p = clamp((t - e.t) / DUR), from = e.to ? 0 : 1;
    v = from + (e.to - from) * ease(p);
    op = e.to ? clamp((p - 0.45) / 0.55) : 1 - clamp(p / 0.45);
  }
  return [v, op];
}
window.setT = (t) => {
  const mv = EV.find((e) => e.move);
  const moved = mv && t >= mv.t;
  order(moved ? OB : OA);
  const mp = mv ? clamp((t - mv.t) / MOVE) : 1;
  let hiddenAny = 0, hiddenCount = 0, shownQ = 0;
  for (const el of secs) {
    const i = +el.dataset.i;
    const [v, op] = vOf(i, t);
    el.style.height = nat.get(el) * v + "px";
    el.firstElementChild.style.opacity = op;
    el.style.position = "relative"; el.style.background = "#1B1F1C";
    el.style.zIndex = moved && mv && i === EV.find((e) => e.filled !== undefined).filled && mp < 1 ? 2 : "";
    el.style.transform = moved && mp < 1 ? `translateY(${(topsA.get(i) - topsB.get(i)) * (1 - ease(mp))}px)` : "";
    if (i < 0) continue;
    const chip = document.querySelector(`.chip[data-i="${i}"]`);
    const lo = document.querySelector(`.lopt[data-i="${i}"]`);
    if (el.dataset.needed === "1" || v > 0.5) shownQ++;
    if (chip) {
      const h = 1 - v;
      chip.style.display = h > 0.03 ? "inline-flex" : "none";
      chip.style.opacity = clamp(h * 1.6 - 0.6);
      hiddenAny = Math.max(hiddenAny, h);
      if (h > 0.5) hiddenCount++;
    }
    const fe = EV.find((e) => e.filled === i);
    const filled = fe && t >= fe.t;
    if (lo) {
      const hid = v < 0.5;
      lo.querySelector(".ls").textContent = filled ? "Filled" : hid ? "Hidden" : "Shown";
      lo.querySelector(".ls").style.color = filled ? "#6BE2A0" : "";
      lo.querySelector(".ln").style.color = hid ? "#5A615C" : filled ? "#EDEFEC" : "";
      lo.querySelector(".ln").style.textDecoration = hid ? "line-through" : "none";
    }
    const hb = el.querySelector(".hidebtn");
    if (hb) { const o = fe ? 1 - clamp((t - fe.t) / 0.2) : 1; hb.style.opacity = o; hb.style.visibility = o <= 0 ? "hidden" : ""; }
  }
  for (const [i, f] of fills) {
    const ev = EV.find((e) => e.type === i);
    if (t < ev.t) { f.el.textContent = f.base; f.el.style.color = f.col; continue; }
    const k = Math.round(ev.text.length * clamp((t - ev.t) / ev.dur));
    const typing = t < ev.t + ev.dur + 0.3;
    f.el.innerHTML = "";
    f.el.append(ev.text.slice(0, k));
    if (typing) { const c = document.createElement("span"); c.textContent = "|"; c.style.cssText = "color:#6BE2A0;margin-left:1px"; f.el.append(c); }
    f.el.style.color = "#EDEFEC";
    const box = f.el.style.boxShadow !== undefined && f.el.tagName === "DIV" ? f.el : null;
    if (box) box.style.boxShadow = typing ? "inset 0 0 0 1px #6BE2A0" : "inset 0 0 0 1px #646B66";
  }
  const row = document.getElementById("hiddenrow");
  row.style.height = "auto";
  const full = row.scrollHeight;
  row.style.height = full * ease(clamp(hiddenAny)) + "px";
  row.firstElementChild.style.opacity = clamp(hiddenAny * 1.5 - 0.5);
  document.getElementById("hiddenlabel").textContent = "Hidden · " + hiddenCount;
  const q = document.getElementById("qcount");
  if (q) q.textContent = "· " + shownQ + (shownQ === 1 ? " question" : " questions");
  let lab = null;
  for (const e of EV) if (e.label && e.t <= t) lab = e.label;
  const sl = document.getElementById("smartlabel");
  if (!sl.dataset.base) sl.dataset.base = sl.textContent;
  sl.textContent = lab || sl.dataset.base;
  document.querySelectorAll(".pressed").forEach((e) => e.classList.remove("pressed"));
  for (const e of EV) if (e.press && t >= e.t && t < e.t + 0.22) document.querySelectorAll(e.press).forEach((x) => x.classList.add("pressed"));
  let ph = "";
  for (const [pt, text] of PH) if (pt <= t) ph = text;
  document.getElementById("phase").textContent = ph;
};
window.setT(0);
