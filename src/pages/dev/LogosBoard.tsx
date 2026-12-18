/* LG-04 — /dev/logos: a board of every logo the site names, from one place.

   Every row of the tool list (`TOOLS`, grouped as `TOOL_GROUPS`, the apps and services, then `RUNTIME_GROUPS`), the model makers (`LABS`, each with the
   mark its models show, `MODEL_MARKS`) and the Tools and stack facet (`STACK_VALUES`, under its headings). Each row shows its
   logo at 16 and 20, its name and its key. Rows with no logo come under a heading of their count at the end of their list.

   Every logo is drawn by `ModelMark` from its key (`mark`), so this page imports no logo file.

   The themes are painted from `<html data-theme>`, so one load draws one theme: `?theme=noon|dusk` picks it (Noon when absent),
   and the header links to the other. DEV ONLY: registered behind `import.meta.env.DEV` in App.tsx, linked from nowhere. */

import { Link } from "react-router-dom";

import { ModelMark } from "@/components/brand/ModelMark";
import { useDesignTheme } from "@/dev/useDesignTheme";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { boardLists, missingHeading, type BoardList, type BoardRow } from "./logosBoardRows";

const text = (size: number, weight: number, color: string) => ({ fontFamily: FIGTREE, fontSize: size, fontWeight: weight, color });

const GRID = "28px 28px 220px minmax(0, 1fr)";

function Row({ row }: { row: BoardRow }) {
  return (
    <div
      data-testid="logo-row"
      data-key={row.logo ?? ""}
      style={{ display: "grid", gridTemplateColumns: GRID, alignItems: "center", gap: 12, minHeight: 32, borderBottom: `1px solid ${t.hairline}` }}
    >
      <span data-size={16} style={{ display: "inline-flex", justifyContent: "center", color: t.text }}>
        {row.logo && <ModelMark mark={row.logo} size={16} />}
      </span>
      <span data-size={20} style={{ display: "inline-flex", justifyContent: "center", color: t.text }}>
        {row.logo && <ModelMark mark={row.logo} size={20} />}
      </span>
      <span style={text(13, 500, t.text)}>{row.name}</span>
      <code style={{ ...text(12, 400, t.text2), fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{row.logo ?? "—"}</code>
    </div>
  );
}

function GroupLabel({ children }: { children: string }) {
  return <h3 style={{ ...text(12, 600, t.label), margin: "20px 0 6px", textTransform: "uppercase", letterSpacing: "0.04em" }}>{children}</h3>;
}

function List({ list }: { list: BoardList }) {
  const missing = list.groups.flatMap((group) => group.rows.filter((row) => row.logo === null).map((row) => ({ ...row, group: group.label })));
  const total = list.groups.reduce((sum, group) => sum + group.rows.length, 0);
  return (
    <section data-testid={`logo-list-${list.key}`} style={{ marginBottom: 48 }}>
      <h2 style={{ ...text(20, 600, t.text), margin: "0 0 4px" }}>{list.title}</h2>
      <p style={{ ...text(13, 400, t.text2), margin: 0 }}>
        {total} rows, {total - missing.length} with a logo
      </p>
      <div style={{ display: "grid", gridTemplateColumns: GRID, gap: 12, margin: "16px 0 0" }}>
        <span style={text(11, 600, t.label)}>16</span>
        <span style={text(11, 600, t.label)}>20</span>
        <span style={text(11, 600, t.label)}>Name</span>
        <span style={text(11, 600, t.label)}>Key</span>
      </div>
      {list.groups.map((group) => {
        const drawn = group.rows.filter((row) => row.logo !== null);
        if (drawn.length === 0) return null;
        return (
          <div key={group.label ?? list.key}>
            {group.label && <GroupLabel>{group.label}</GroupLabel>}
            {drawn.map((row) => (
              <Row key={row.id} row={row} />
            ))}
          </div>
        );
      })}
      {missing.length > 0 && (
        <div data-testid={`logo-missing-${list.key}`}>
          <GroupLabel>{missingHeading(missing.length, list.noun)}</GroupLabel>
          {missing.map((row) => (
            <Row key={row.id} row={{ ...row, name: row.group ? `${row.name} (${row.group})` : row.name }} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function LogosBoard() {
  const theme = useDesignTheme();
  const other = theme === "noon" ? "dusk" : "noon";
  return (
    <main style={{ minHeight: "100vh", background: t.bg, color: t.text, padding: "40px 48px" }}>
      <header style={{ display: "flex", alignItems: "baseline", gap: 16, marginBottom: 32 }}>
        <h1 style={{ ...text(28, 600, t.text), margin: 0 }}>Logos</h1>
        <span style={text(13, 400, t.text2)}>
          {theme === "noon" ? "Noon" : "Dusk"} · 16 and 20 · <Link to={`/dev/logos?theme=${other}`} style={{ color: t.text }}>{other === "noon" ? "Noon" : "Dusk"}</Link>
        </span>
      </header>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(560px, 1fr))", columnGap: 48, alignItems: "start" }}>
        {boardLists().map((list) => (
          <List key={list.key} list={list} />
        ))}
      </div>
    </main>
  );
}
