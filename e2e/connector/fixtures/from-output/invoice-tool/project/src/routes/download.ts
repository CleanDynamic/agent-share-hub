import { entries } from "../lib/store.ts";
import { COLUMNS } from "../sheet/columns.ts";

const cell = (text: string) => (/[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

/** This month's rows, oldest first, as invoices-2026-04.csv. The mark at the front makes Excel show £ and é. */
export function download(now = new Date()): Response {
  const tab = `${now.toLocaleString("en-GB", { month: "short" }).slice(0, 3)} ${now.getFullYear()}`;
  const rows = entries.filter((entry) => entry.state === "added" && entry.tab === tab).reverse().map((entry) => entry.row ?? []);
  const name = `invoices-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}.csv`;
  return new Response(`\uFEFF${[COLUMNS, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}`, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` },
  });
}
