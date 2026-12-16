/* WD-08: the dataset window's body for a reader, in the order of `proposed/dataset-reader.png`. Used by `PartWindow`, which is the window
   at every width: Details at 1024 and up, the window at 768 to 1023, the phone sheet under 768 (same sections and words in all three).
   Inputs and Outputs are drawn around it by the window (WD-04). Every colour, size and radius is a token or a recipe. */

import type { CSSProperties, ReactNode } from "react";

import { DATASET_READER_COPY, datasetReaderOf } from "@/lib/build/datasetReader";
import type { Step } from "@/lib/build/graph";
import { sampleCells } from "@/lib/build/workedOut";
import { t } from "@/lib/theme/tokens";
import { textStep } from "@/lib/theme/type";
import { space } from "@/lib/theme/space";
import { FactRow, SECTION_TITLE } from "@/pages/site/compose/modalRecipes";
import { FieldRows, SampleTable } from "@/pages/site/compose/datasetParts";
import { text } from "@/pages/site/compose/refinedStyles";

const WELL: CSSProperties = { background: t.well, border: `1px solid ${t.wellBorder}`, boxShadow: t.wellShadow, borderRadius: 6, boxSizing: "border-box", padding: `${space[3]}px ${space[4]}px` };

function Group({ title, testId, children }: { title: string; testId: string; children: ReactNode }) {
  return (
    <section data-testid={testId} style={{ display: "flex", flexDirection: "column", gap: space[3], minWidth: 0 }}>
      <h3 data-section-head="" style={SECTION_TITLE}>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function DatasetReader({ step }: { step: Step }) {
  const facts = step.dataset;
  if (!facts) return null;
  const model = datasetReaderOf(facts);
  return (
    <>
      {model.line ? (
        <p data-testid="dataset-line" style={{ ...text(textStep.body, 400, t.text2), margin: 0, overflowWrap: "anywhere" }}>
          {model.line}
        </p>
      ) : null}
      {model.gaps ? (
        <p data-testid="dataset-gaps" style={{ ...WELL, ...text(textStep.body, 400, t.text2), margin: 0, overflowWrap: "anywhere" }}>
          {model.gaps}
        </p>
      ) : null}
      {model.description ? (
        <Group title={DATASET_READER_COPY.what} testId="dataset-what">
          <p style={{ ...text(textStep.body, 400, t.text), margin: 0, lineHeight: "23px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{model.description}</p>
        </Group>
      ) : null}
      {model.summary || model.fields.names.length > 0 || model.sample || model.sampleHidden ? (
        <Group title={DATASET_READER_COPY.structure} testId="dataset-structure">
          {model.summary ? <p data-testid="structure-line" style={{ ...text(textStep.section, 500, t.text), margin: 0 }}>{model.summary}</p> : null}
          {model.fields.names.length > 0 ? <FieldRows names={model.fields.names} types={model.fields.types} /> : null}
          {model.sample ? <SampleTable headers={model.fields.names} rows={model.sample.map(sampleCells)} /> : null}
          {model.sampleHidden ? <p data-testid="sample-hidden" style={{ ...text(textStep.body, 400, t.label), margin: 0 }}>{DATASET_READER_COPY.sampleHidden}</p> : null}
        </Group>
      ) : null}
      {model.rows.length > 0 ? (
        <Group title={DATASET_READER_COPY.rebuild} testId="dataset-rebuild">
          <dl style={{ margin: 0, borderTop: `1px solid ${t.hairline}` }}>
            {model.rows.map((row, at) => (
              <FactRow key={row.key} label={row.label} first={at === 0} testId={`rebuild-${row.key}`}>
                <span style={row.stated ? { color: t.label } : undefined}>{row.value}</span>
              </FactRow>
            ))}
          </dl>
        </Group>
      ) : null}
    </>
  );
}
