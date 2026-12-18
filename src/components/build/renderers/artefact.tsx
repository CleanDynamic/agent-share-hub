// artefact — code, live_app, repo, generated_media, document.
//
// CODE AND MONACO
// The read surface for code in this repo is a styled <pre>: ContentBlockViewer
// puts text_content into a bordered dark monospace block with no highlighter
// library behind it, and that is what this matches. Monaco is the EDIT surface
// (article/blocks/CodeBlock.tsx) and it is ~3MB — it must not appear in the
// BuildPage chunk. Nothing in this directory imports it.
//
// As everywhere in this folder, the layout is chosen by which field keys the
// schema declares, never by a switch on node.type: `source` makes a code
// block, `url` makes a launch link, `variants` makes the media grid.

import type { CSSProperties } from "react";
import { hexToRgba } from "../tokens";
import { repeats, useSaidAbove } from "@/lib/build/saidAbove";
import { r } from "@/lib/theme/radius";
import { t } from "@/lib/theme/tokens";
import { CodeLines } from "@/components/code/CodeLines";
import { modelLabel } from "@/lib/models/registry";
import { toolName } from "@/lib/tools/registry";
import { data as dataType, eyebrow, label as labelType, tabular, textStep } from "@/lib/theme/type";
import { MEDIA_WIDTH, MediaFigure } from "../MediaFigure";
import {
  Caption,
  Chip,
  ChipRow,
  Field,
  KeyValueGrid,
  MONO_STACK,
  MonoBlock,
  Prose,
  type GetCopyText,
  type NodeProps,
  Rest,
  Stack,
  bool,
  fieldsOf,
  isPresent,
  labelFor,
  monoBlockStyle,
  payloadOf,
  rows,
  str,
} from "./shared";

const SOURCE_KEY = "source";
const URL_KEY = "url";
const VARIANTS_KEY = "variants";

/** A grid cell is small, so the transform is asked for a small image. */
const VARIANT_WIDTH = MEDIA_WIDTH.variant;

// --- the launch link ---------------------------------------------------------

function LaunchLink({ url, label }: { url: string; label: string }) {
  const style: CSSProperties = {
    ...labelType,
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: "5px 9px",
    borderRadius: r.control,
    textDecoration: "none",
    color: t.evidence,
    background: t.evidenceFill,
    border: `1px solid ${t.evidence}`,
    wordBreak: "break-all",
  };
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" style={style}>
      {label}
      <span aria-hidden="true" style={{ opacity: 0.7 }}>
        ↗
      </span>
    </a>
  );
}

// --- artefact ----------------------------------------------------------------

/** renderer key: "artefact" — code, live_app, repo, document. */
export function ArtefactRenderer(props: NodeProps) {
  const payload = payloadOf(props.node);
  const fields = fieldsOf(props.nodeType).filter((field) => isPresent(payload[field.key]));

  const source = str(payload, SOURCE_KEY);
  const language = str(payload, "language");
  const filename = str(payload, "filename");
  const entrypoint = bool(payload, "entrypoint");
  // CA-02 P7: code the composer saved names what it was written with; no other artefact carries these.
  const writtenTool = str(payload, "tool")?.trim();
  const said = useSaidAbove();
  /* LC-04: "Generated with Claude Code" goes under a session that names the same harness; code made in another harness keeps it.
     The model goes the same way when the head already names it (R1). Where nothing above says them, both stay (R2). */
  const writtenHarness = writtenTool ? (toolName(writtenTool) ?? writtenTool) : null;
  const writtenModel = str(payload, "model") ? modelLabel(str(payload, "model")) : null;
  const harnessSaid = writtenHarness !== null && repeats(said, { kind: "generatedWith", harness: writtenHarness });
  const writtenWith = harnessSaid ? "" : [writtenHarness, writtenModel && !repeats(said, { kind: "model", model: writtenModel }) ? writtenModel : null].filter(Boolean).join(" · ");
  const url = str(payload, URL_KEY);
  const summary = str(payload, "summary");
  // A file the composer adds keeps its name in `title` and none on the node; then the card above has no title to repeat (CA-02 P9).
  const ownName = props.node.title?.trim() ? null : str(payload, "title")?.trim();

  // `title` duplicates the node's own title on the card above it.
  const gridFields = fields.filter(
    (field) =>
      field.type !== "list" &&
      field.type !== "text" &&
      !["language", "filename", "entrypoint", URL_KEY, "title"].includes(field.key)
  );

  const remainingText = fields.filter(
    (field) => field.type === "text" && ![SOURCE_KEY, "summary"].includes(field.key)
  );

  const handled = [
    SOURCE_KEY,
    URL_KEY,
    "language",
    "filename",
    "entrypoint",
    "summary",
    "title",
    "tool",
    "model",
    ...gridFields.map((field) => field.key),
    ...remainingText.map((field) => field.key),
  ];

  return (
    <div data-visual-slot="renderer-artefact" style={{ minWidth: 0 }}>
      <Stack gap={12}>
        {ownName ? (
          <span style={{ ...dataType, fontFamily: MONO_STACK, fontSize: textStep.meta, color: t.text, wordBreak: "break-all" }}>{ownName}</span>
        ) : null}

        {language || filename || entrypoint ? (
          <ChipRow>
            {language ? (
              <Chip colour={t.evidence} tinted>
                {language}
              </Chip>
            ) : null}
            {filename ? (
              <span
                style={{
                  ...dataType,
                  ...tabular,
                  fontFamily: MONO_STACK,
                  fontSize: textStep.meta,
                  color: t.text2,
                  wordBreak: "break-all",
                }}
              >
                {filename}
              </span>
            ) : null}
            {entrypoint ? (
              <Chip colour={t.evidence} tinted title="Start reading here">
                entrypoint
              </Chip>
            ) : null}
          </ChipRow>
        ) : null}

        {source ? <CodeLines text={source} maxLines={24} testId="artefact-code" label="Code" /> : null}

        {writtenWith ? <Caption>{`Generated with ${writtenWith}`}</Caption> : null}

        {summary ? <Prose>{summary}</Prose> : null}

        {url ? (
          <div>
            <LaunchLink url={url} label={labelFor(props.nodeType, URL_KEY, "Open")} />
          </div>
        ) : null}

        {remainingText.map((field) => (
          <Field key={field.key} label={field.label}>
            <Prose style={{ color: t.text2 }}>{str(payload, field.key)}</Prose>
          </Field>
        ))}

        <KeyValueGrid
          pairs={gridFields.map((field) => ({
            label: field.label,
            value:
              field.type === "boolean"
                ? bool(payload, field.key)
                  ? "Yes"
                  : "No"
                : str(payload, field.key),
          }))}
        />

        <Rest node={props.node} nodeType={props.nodeType} handled={handled} />
      </Stack>
    </div>
  );
}

// --- generated_media ---------------------------------------------------------

/**
 * renderer key: "generated_media"
 *
 * The variant grid is the point: what the model produced, and which one the
 * creator kept. The chosen variant carries a teal border and full opacity; the
 * rest sit at 60% so the choice reads at a glance.
 */
export function GeneratedMediaRenderer(props: NodeProps) {
  const payload = payloadOf(props.node);
  const variants = rows(payload, VARIANTS_KEY);
  const prompt = str(payload, "prompt");
  const model = str(payload, "model");
  const seed = str(payload, "seed");
  const params = str(payload, "params");

  const caption = [model, params, seed ? `seed ${seed}` : undefined]
    .filter(Boolean)
    .join(" · ");

  const chosenIndex = variants.findIndex((variant) => variant.chosen === true);

  const handled = [VARIANTS_KEY, "prompt", "model", "seed", "params"];

  return (
    <div data-visual-slot="renderer-generated-media" style={{ minWidth: 0 }}>
      <Stack gap={12}>
        {prompt ? (
          <Field label={labelFor(props.nodeType, "prompt", "Prompt")}>
            <MonoBlock text={prompt} collapseTo={8} />
          </Field>
        ) : null}

        {caption ? <Caption>{caption}</Caption> : null}

        {variants.length > 0 ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
              gap: 7,
            }}
          >
            {variants.map((variant, index) => {
              const chosen = variant.chosen === true;
              const reference =
                typeof variant.media_id === "string" ? variant.media_id : undefined;
              const note = typeof variant.note === "string" ? variant.note : undefined;

              return (
                <figure
                  key={index}
                  style={{
                    margin: 0,
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    padding: 4,
                    borderRadius: r.media,
                    border: `1px solid ${chosen ? t.evidence : t.line}`,
                    background: chosen ? hexToRgba(t.evidence, 0.06) : "transparent",
                    opacity: chosen || chosenIndex === -1 ? 1 : 0.6,
                  }}
                >
                  <MediaFigure
                    reference={reference}
                    resolveMedia={props.resolveMedia}
                    alt={note ?? `Variant ${index + 1}`}
                    width={VARIANT_WIDTH}
                    style={{ border: "none", borderRadius: r.media }}
                  />
                  <figcaption
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        ...eyebrow,
                        color: chosen ? t.evidence : t.text2,
                      }}
                    >
                      {chosen ? "chosen" : `variant ${index + 1}`}
                    </span>
                    {note ? (
                      <span
                        style={{
                          ...dataType,
                          color: t.text2,
                          textAlign: "right",
                          minWidth: 0,
                          wordBreak: "break-word",
                        }}
                      >
                        {note}
                      </span>
                    ) : null}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        ) : null}

        <Rest node={props.node} nodeType={props.nodeType} handled={handled} />
      </Stack>
    </div>
  );
}

/** code copies as its source; generated_media copies as the prompt that made it. */
export const getCopyText: GetCopyText = (node) => {
  const payload = payloadOf(node);
  return str(payload, SOURCE_KEY) ?? str(payload, "prompt") ?? null;
};

export default ArtefactRenderer;
