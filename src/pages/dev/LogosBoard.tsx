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
import { STACK_VALUES } from "@/lib/classify/taxonomy";
import { MODEL_MARKS } from "@/lib/models/marks";
import { LABS } from "@/lib/models/registry";
import { APP_GROUP_LABEL, RUNTIME_GROUPS, TOOL_GROUPS, toolsInGroup, type LogoKey, type ToolGroupKey } from "@/lib/tools/registry";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

export interface BoardRow {
  /** Unique within its list. */
  id: string;
  name: string;
  logo: LogoKey | null;
}

export interface BoardGroup {
  label: string | null;
  rows: BoardRow[];
}

export interface BoardList {
  key: "tools" | "makers" | "stack";
  title: string;
  /** "tool" -> "8 tools with no logo". */
  noun: [one: string, many: string];
  groups: BoardGroup[];
}

/** The three lists, grouped as the code groups them. */
export function boardLists(): BoardList[] {
  /* The apps and services (`group: "services"`) have no entry in TOOL_GROUPS; the pickers call them APP_GROUP_LABEL. */
  const groups: readonly { key: ToolGroupKey; label: string }[] = [...TOOL_GROUPS, { key: "services", label: APP_GROUP_LABEL }, ...RUNTIME_GROUPS];
  const tools: BoardGroup[] = groups.map(({ key, label }) => ({
    label,
    rows: toolsInGroup(key).map((tool) => ({ id: tool.id, name: tool.name, logo: tool.logo })),
  }));

  const makers: BoardGroup[] = [{ label: null, rows: LABS.map((lab) => ({ id: lab, name: lab, logo: MODEL_MARKS[lab] })) }];

  const stack: BoardGroup[] = STACK_VALUES.filter((value) => !value.selectable && value.parent === null).map((heading) => ({
    label: heading.label,
    rows: STACK_VALUES.filter((value) => value.selectable && value.parent === heading.id).map((value) => ({
      id: value.id,
      name: value.label,
      logo: value.logo ?? null,
    })),
  }));

  return [
    { key: "tools", title: "Tool list", noun: ["tool", "tools"], groups: tools },
    { key: "makers", title: "Model makers", noun: ["model maker", "model makers"], groups: makers },
    { key: "stack", title: "Tools and stack", noun: ["stack value", "stack values"], groups: stack },
  ];
}

export const missingHeading = (count: number, [one, many]: BoardList["noun"]) =>
  `${count} ${count === 1 ? one : many} with no logo`;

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
