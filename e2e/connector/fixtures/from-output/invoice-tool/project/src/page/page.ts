import { FIRM } from "../config.ts";
import { SAYS } from "./says.ts";
import { SCRIPT } from "./script.ts";
import { STYLES } from "./styles.ts";

const HEADS = ["Date", "Supplier", "Net", "VAT", "Total", "Notes", ""];

export const PAGE = `<!doctype html>
<html lang="en-GB">
<meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${SAYS.title}</title><style>${STYLES}</style>
<header><h1>${SAYS.title}</h1><p>${FIRM}</p></header>
<main>
  <label class="drop" id="drop">${SAYS.drop}<input id="pick" type="file" name="invoice" multiple accept=".pdf,.png,.jpg,.jpeg"></label>
  <p id="said" role="status"></p>
  <p id="empty">${SAYS.empty}</p>
  <section id="list" hidden>
    <div class="bar"><span></span><a class="button" href="/download">${SAYS.download}</a></div>
    <table><thead><tr>${HEADS.map((head, at) => `<th${at >= 2 && at <= 4 ? ' class="money"' : ""}>${head}</th>`).join("")}</tr></thead><tbody id="rows"></tbody></table>
  </section>
</main>
<script>${SCRIPT}</script>
</html>`;
