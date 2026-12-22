// RT-11 Part 3: in the admin's Reports tab, the custom entry names three or more makers typed: what the registry may be missing.
// Each links to a search of the builds by that name. Nothing here changes the registry. The section is left out until its
// migration is applied, and while no name has three makers.

import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { AdminSection, AdminTable, adminText, countOf } from "@/components/admin/AdminFrame";
import { readCustomEntryNames, type CustomEntryName } from "@/lib/build/customEntries";
import type { CustomKind } from "@/lib/build/customEntry";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";

export const CUSTOM_NAMES_COPY = {
  label: "Names not in the registry",
  fact: (n: number) => countOf(n, "name not in the registry", "names not in the registry"),
  name: "Name",
  kind: "Kind",
  makers: "People",
  makersMeta: (n: number) => countOf(n, "person", "people"),
  builds: "Builds",
  search: (name: string) => `Search builds for ${name}`,
  kinds: { harness: "Harness", tool: "Tool", server: "MCP server", model: "Model" } satisfies Record<CustomKind, string>,
} as const;

const linkStyle = { ...adminText(textStep.body, t.text), textDecoration: "underline", textDecorationColor: t.label, textUnderlineOffset: 3, overflowWrap: "anywhere" } as const;

const keyOf = (row: CustomEntryName) => `${row.kind}:${row.name}`;

export function CustomEntryNames() {
  const names = useQuery({ queryKey: ["admin-custom-entry-names"], queryFn: readCustomEntryNames, refetchOnWindowFocus: false });
  const [selected, setSelected] = useState<string | null>(null);
  const rows = names.data ?? [];
  if (rows.length === 0) return null;
  return (
    <AdminSection fact={CUSTOM_NAMES_COPY.fact(rows.length)} label={CUSTOM_NAMES_COPY.label} testId="custom-entry-names">
      <AdminTable
        label={CUSTOM_NAMES_COPY.label}
        rows={rows}
        rowKey={keyOf}
        rowTestId="custom-entry-name"
        selected={selected}
        onSelect={setSelected}
        name={{ head: CUSTOM_NAMES_COPY.name, cell: (row) => row.name, label: (row) => row.name }}
        columns={[
          { head: CUSTOM_NAMES_COPY.kind, meta: (row) => CUSTOM_NAMES_COPY.kinds[row.kind], cell: (row) => CUSTOM_NAMES_COPY.kinds[row.kind] },
          { head: CUSTOM_NAMES_COPY.makers, numeric: true, meta: (row) => CUSTOM_NAMES_COPY.makersMeta(row.makers), cell: (row) => row.makers },
          {
            head: CUSTOM_NAMES_COPY.builds,
            ownLine: true,
            cell: (row) => (
              <Link to={`/builds?q=${encodeURIComponent(row.name)}`} style={linkStyle}>
                {CUSTOM_NAMES_COPY.search(row.name)}
              </Link>
            ),
          },
        ]}
      />
    </AdminSection>
  );
}
