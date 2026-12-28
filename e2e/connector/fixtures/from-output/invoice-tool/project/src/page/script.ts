import { SAYS } from "./says.ts";

/** Runs in the browser. Text goes in as text, never as HTML. */
export const SCRIPT = `
const says = ${JSON.stringify(SAYS)};
const shown = [["Date", 0], ["Supplier", 1], ["Net", 4], ["VAT", 5], ["Total", 6], ["Notes", 9]];
const $ = (id) => document.getElementById(id);
const add = (to, tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; to.append(e); return e; };
async function draw() {
  const entries = await (await fetch("/entries")).json();
  $("empty").hidden = entries.length > 0;
  $("list").hidden = entries.length === 0;
  $("rows").replaceChildren(...entries.map((entry) => {
    const tr = document.createElement("tr");
    if (entry.state === "reading" || entry.state === "failed") {
      const td = add(tr, "td", entry.file + " · " + says[entry.state] + " ", entry.state === "reading" ? "reading" : "");
      td.colSpan = shown.length + 1;
      if (entry.state === "failed") add(td, "button", says.again).onclick = async () => { await fetch("/again/" + entry.id, { method: "POST" }); draw(); };
      return tr;
    }
    if (entry.row[6].startsWith("-")) tr.className = "credit";
    for (const [label, at] of shown) add(tr, "td", entry.row[at], at >= 4 && at <= 6 ? "money" : "").dataset.label = label;
    add(tr, "td", says[entry.state]).dataset.label = "";
    return tr;
  }));
  if (entries.some((entry) => entry.state === "reading")) setTimeout(draw, 1000);
}
async function send(files) {
  const form = new FormData();
  for (const file of files) form.append("invoice", file);
  const answer = await (await fetch("/upload", { method: "POST", body: form })).json();
  $("said").textContent = answer.say ?? "";
  draw();
}
const drop = $("drop");
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); send(e.dataTransfer.files); };
$("pick").onchange = (e) => { send(e.target.files); e.target.value = ""; };
draw();
`;
