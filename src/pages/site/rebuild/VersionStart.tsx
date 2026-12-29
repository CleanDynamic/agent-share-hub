/* RE-15: `/rebuild/:slug?making=<id>`: a finished making as a credited draft, only once they say so.

   Library's row, the bar on the build page and the chat all come here. What is theirs is listed first, each to show or to make a
   variable. With a draft already, they choose. With nothing changed, a comment for the builder is offered in its place. The draft is
   startRebuild's, so the credit is frozen as for any rebuild; then the composer opens on it as it always has. */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";

import { Button } from "@/components/brand/Button";
import { followAddress } from "@/components/build/make/makeModel";
import { Panel } from "@/components/brand/Panel";
import { Segmented } from "@/components/brand/Segmented";
import { readOf } from "@/components/pagestate/pageStateModel";
import { PAGE_TITLE } from "@/components/shell/PageHeader";
import { useIsPhone } from "@/components/shell/useMinWidth";
import type { CommentRequest } from "@/components/social/pieces";
import { finishAfterSignIn } from "@/lib/auth/finishAction";
import { NO_CHANGES_REASON, startRebuild, type Build } from "@/lib/build";
import { isMissingFunction, listMakings, MAKINGS_KEY, readEveryCopy, readMaking, setMaking, type MakingCopy, type MakingState } from "@/lib/making/makings";
import { moveLocalMakings } from "@/lib/making/moveLocal";
import { hasChanges, resultsText, theirValues, versionOf } from "@/lib/making/version";
import { VERSION_COPY } from "@/lib/making/versionWords";
import { reportError } from "@/lib/errors/report";
import { t } from "@/lib/theme/tokens";
import { FIGTREE } from "@/lib/theme/type";

import { RebuildViewNotice, RebuildViewSkeleton, RebuildViewState } from "./RebuildView";

type Read = { kind: "none" } | { kind: "missing" } | { kind: "found"; state: MakingState; copies: MakingCopy[] };

/** The making the address names. `none`: the account can't keep them yet, so there is nothing to put in. */
async function readFor(asked: string, buildId: string): Promise<Read> {
  let id = asked;
  if (asked === "here") {
    await moveLocalMakings();
    const rows = await listMakings();
    const found = rows?.find((row) => row.build_id === buildId && row.state === "finished");
    if (!found) return { kind: "none" };
    id = found.id;
  }
  try {
    const state = await readMaking(id);
    if (state.build_id !== buildId) return { kind: "missing" };
    return { kind: "found", state, copies: await readEveryCopy(state) };
  } catch (error) {
    const cause = (error as { cause?: { code?: string } }).cause;
    if (isMissingFunction(cause)) return { kind: "none" };
    if (cause?.code === "BGNOF" || cause?.code === "22P02") return { kind: "missing" };
    throw error;
  }
}

const composer = (draft: string, since: boolean) => `/compose/${draft}?from=rebuild${since ? "&since=1" : ""}`;

const words = { margin: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "22px", color: t.text2, maxWidth: "68ch" } as const;

export interface VersionStartProps {
  /** `?making=`: an id, or `here` for one kept in this browser. */
  asked: string;
  source: Build;
  /** A draft rebuild of it they already have. */
  draft: Build | null;
  onMade: (draft: Build) => void;
}

export function VersionStart({ asked, source, draft, onMade }: VersionStartProps) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const phone = useIsPhone();
  const read = useQuery({ queryKey: [MAKINGS_KEY, "version", asked, source.id], queryFn: () => readFor(asked, source.id), staleTime: 0, refetchOnWindowFocus: false, retry: 1 });
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (read.isPending) return <RebuildViewSkeleton title={VERSION_COPY.title} label={`Loading ${VERSION_COPY.loading}`} />;
  if (read.isError) return <RebuildViewState title={VERSION_COPY.title} read={readOf("error", undefined, () => void read.refetch(), read.error)} thing="this build" region="What you made" />;
  if (read.data.kind === "none") return <Navigate to={`/rebuild/${source.slug}`} replace />;
  if (read.data.kind === "missing") return <RebuildViewNotice line={VERSION_COPY.notFoundTitle} detail={VERSION_COPY.notFound} action={<Button href={`/rebuild/${source.slug}`}>{VERSION_COPY.rebuild}</Button>} />;

  const { state, copies } = read.data;
  // Made already: the draft, or the post.
  if (state.version && !busy) return <Navigate to={state.version.posted ? `/b2/${state.version.slug}` : composer(state.version.id, false)} replace />;
  if (state.state !== "finished") {
    const left = state.steps.filter((step) => !step.done).length;
    return <RebuildViewNotice line={VERSION_COPY.unfinishedTitle} detail={VERSION_COPY.unfinished(left)} action={<Button href={followAddress(source.slug, state.id)}>{VERSION_COPY.carryOn}</Button>} />;
  }

  const values = theirValues(state);
  const changed = hasChanges({ making: state, copies, shown });

  const keep = async (id: string) => {
    // The list opens it from now on. If this isn't kept, the draft is still in Drafts.
    await setMaking(state.id, { versionId: id }).catch((error) => reportError(error, { source: "action", context: "making-version" }));
    void client.invalidateQueries({ queryKey: [MAKINGS_KEY] });
  };
  const make = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const made = await startRebuild({ sourceBuildId: source.id, adapt: (nodes) => versionOf(nodes, { making: state, copies, shown }) });
      onMade(made);
      await keep(made.id);
      navigate(composer(made.id, state.build_changed), { replace: true });
    } catch (error) {
      reportError(error, { source: "action", context: "making-version" });
      setFailed(true);
      setBusy(false);
    }
  };
  const openDraft = async () => {
    if (!draft || busy) return;
    setBusy(true);
    await keep(draft.id);
    navigate(composer(draft.id, false), { replace: true });
  };
  const comment = () => {
    const result = copies.flatMap(({ step }) => step.pieces).find((piece) => piece.is === "result")?.id ?? state.steps[state.steps.length - 1].step_id;
    finishAfterSignIn("comment", source.id, { at: 0, piece: { kind: "step", id: result }, mode: "output", text: resultsText(state) } satisfies CommentRequest);
    navigate(`/b2/${source.slug}`);
  };

  const size = phone ? 44 : 32;
  return (
    <Panel padding={phone ? "16px" : "24px 24px"}>
      <div data-testid="version-start" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
        <h1 style={PAGE_TITLE}>{VERSION_COPY.title}</h1>
        {changed ? <p style={words}>{VERSION_COPY.lead(state.builder)}</p> : <p style={words}>{NO_CHANGES_REASON}</p>}
        {values.length > 0 ? (
          <section style={{ width: "100%" }}>
            <h2 style={{ margin: 0, fontFamily: FIGTREE, fontSize: 15, fontWeight: 600, lineHeight: "20px", color: t.text }}>{VERSION_COPY.valuesTitle}</h2>
            <p style={{ ...words, fontSize: 13, lineHeight: "20px", color: t.label }}>{VERSION_COPY.valuesLead}</p>
            <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
              {values.map(({ name, value }) => (
                <li key={name} data-testid="version-value" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, minHeight: 44, padding: "8px 0" }}>
                  <span style={{ flex: "1 1 240px", minWidth: 0, fontFamily: FIGTREE, fontSize: 15, lineHeight: "20px", color: t.text, overflowWrap: "anywhere" }}>
                    <span style={{ display: "block", fontSize: 13, color: t.label }}>{name}</span>
                    {value}
                  </span>
                  <Segmented
                    label={VERSION_COPY.valueOf(name)}
                    semantics="radio"
                    size={phone ? 50 : 32}
                    value={shown.has(name) ? "show" : "variable"}
                    onChange={(to) => setShown((now) => new Set(to === "show" ? [...now, name] : [...now].filter((one) => one !== name)))}
                    items={[{ value: "variable", label: VERSION_COPY.variable }, { value: "show", label: VERSION_COPY.show }]}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {draft ? <p style={words}>{VERSION_COPY.haveDraft}</p> : null}
        {changed ? null : <p style={words}>{VERSION_COPY.nothingLead(state.builder)}</p>}
        {failed ? <p role="alert" style={{ ...words, color: t.text }}>{VERSION_COPY.failed}</p> : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {changed ? null : <Button size={size} onClick={comment}>{VERSION_COPY.comment}</Button>}
          {draft ? <Button size={size} variant={changed ? "primary" : "secondary"} disabled={busy} onClick={() => void openDraft()}>{VERSION_COPY.useDraft}</Button> : null}
          <Button size={size} variant={changed && !draft ? "primary" : "secondary"} disabled={busy} onClick={() => void make()}>
            {busy ? VERSION_COPY.making : draft ? VERSION_COPY.another : changed ? VERSION_COPY.make : VERSION_COPY.anyway}
          </Button>
        </div>
      </div>
    </Panel>
  );
}
