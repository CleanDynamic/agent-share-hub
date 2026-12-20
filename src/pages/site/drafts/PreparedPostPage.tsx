/* MC-14: /drafts/prepared/:id, a help post or reply a connected tool prepared, reviewed and posted by its builder.

   Nothing posts on load. The page shows where it will appear, the whole public text (editable: Save changes makes a new
   revision), the work and files it attaches, and the label "Mostly written with AI. Reviewed and posted by @name", ticked
   when the tool said it wrote the words. Post is bound to the revision on the page; a change not yet saved stops it.

   One column: the feed template's middle track (columns 4 to 9), PageHeader with Drafts above the title. Text a tool wrote is
   shown as text, never as HTML. */

import { useState, type CSSProperties, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";

import { SeoHead } from "@/components/SeoHead";
import { Button } from "@/components/brand/Button";
import { Checkbox } from "@/components/brand/Checkbox";
import { LoadingRegion, Skeleton } from "@/components/brand/Skeleton";
import { PageState } from "@/components/pagestate/PageState";
import { PageHeader } from "@/components/shell/PageHeader";
import { pageColumns } from "@/components/shell/pageGrid";
import { useIsPhone } from "@/components/shell/useMinWidth";
import {
  PROPOSAL_BODY_MAX,
  PROPOSAL_COPY,
  PROPOSAL_TITLE_MAX,
  discardProposal,
  labelPreselected,
  postProposal,
  proposalErrorLine,
  readProposal,
  refKind,
  reviseProposal,
  type Proposal,
  type ProposalContext,
} from "@/lib/openbuilds/proposals";
import { PageLink } from "@/lib/routing/PageLink";
import { fieldStyle } from "@/lib/theme/controls";
import { useInteractive } from "@/lib/theme/interactive";
import { t } from "@/lib/theme/tokens";
import { FIGTREE, typeSize } from "@/lib/theme/type";

const preparedKey = (id: string) => ["drafts", "prepared", id] as const;

/** The type area's sizes (typeSize): 15 for what is read, 13 for labels and meta; a heading is 15 at 500. */
const text = (size: "body" | "meta" | "heading", color: string, extra: CSSProperties = {}): CSSProperties => ({
  fontFamily: FIGTREE,
  fontSize: size === "meta" ? typeSize.meta : typeSize.body,
  lineHeight: size === "meta" ? "16px" : "20px",
  fontWeight: size === "heading" ? 500 : 400,
  color,
  margin: 0,
  ...extra,
});

/** The page: a single column inside the one shell. */
function Column({ children }: { children: ReactNode }) {
  const phone = useIsPhone();
  if (phone) return <div style={{ padding: "8px 16px 48px", minWidth: 0 }}>{children}</div>;
  return (
    <div style={{ ...pageColumns("feed"), paddingBottom: 64 }}>
      <div style={{ gridColumn: 2, minWidth: 0 }}>{children}</div>
    </div>
  );
}

function Head() {
  return (
    <div style={{ paddingBottom: 24 }}>
      <PageHeader
        title={PROPOSAL_COPY.title}
        breadcrumb={
          <PageLink to="/drafts" style={text("meta", t.label, { textDecoration: "none" })}>
            {PROPOSAL_COPY.breadcrumb}
          </PageLink>
        }
      />
    </div>
  );
}

function Field({ id, label, value, onChange, max, rows }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  const field = useInteractive<HTMLTextAreaElement & HTMLInputElement>();
  const style: CSSProperties = { ...fieldStyle(field.state), ...text("body", t.text), width: "100%", padding: "6px 12px", boxSizing: "border-box" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <label htmlFor={id} style={text("meta", t.label)}>
        {label}
      </label>
      {rows ? (
        <textarea id={id} value={value} maxLength={max} rows={rows} onChange={(e) => onChange(e.target.value)} {...field.handlers} style={{ ...style, resize: "vertical", whiteSpace: "pre-wrap" }} />
      ) : (
        <input id={id} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} {...field.handlers} style={{ ...style, height: 32 }} />
      )}
    </div>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export interface PreparedPostViewProps {
  proposal: Proposal;
  context: ProposalContext;
  onSave: (edit: { title: string | null; body: string }) => Promise<void>;
  onPost: (label: boolean) => Promise<void>;
  onDiscard: () => Promise<void>;
}

/** The review. Pure apart from its own form state: the container reads, saves, posts and discards. */
export function PreparedPostView({ proposal: p, context, onSave, onPost, onDiscard }: PreparedPostViewProps) {
  const [title, setTitle] = useState(p.title ?? "");
  const [body, setBody] = useState(p.body);
  const [label, setLabel] = useState(labelPreselected(p.contentOrigin));
  const [busy, setBusy] = useState<null | "save" | "post" | "discard">(null);
  const [line, setLine] = useState<string | null>(null);
  const changed = body !== p.body || (p.kind === "help_post" && title !== (p.title ?? ""));
  const open = p.status === "needs_review";
  const help = p.kind === "help_post";
  const valid = body.trim().length > 0 && (!help || title.trim().length > 0);

  const run = async (what: "save" | "post" | "discard", act: () => Promise<void>, done?: string) => {
    setBusy(what);
    setLine(null);
    try {
      await act();
      if (done) setLine(done);
    } catch (error) {
      setLine(proposalErrorLine(error));
    } finally {
      setBusy(null);
    }
  };

  const drafts = p.pieceRefs.some((ref) => context.builds.get(ref.buildId)?.status === "draft");

  return (
    <div data-testid="prepared-post" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <section aria-label="Where it will appear" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <p style={text("body", t.text)}>{help ? PROPOSAL_COPY.whereHelp(context.space?.name ?? null) : PROPOSAL_COPY.whereReply(context.thread?.title ?? null)}</p>
        {!help && p.replyToId && p.replyToId !== p.threadId ? <p style={text("body", t.text2)}>{PROPOSAL_COPY.whereReplyTo(context.replyToHandle)}</p> : null}
        <p style={text("meta", t.label)}>
          {PROPOSAL_COPY.preparedBy(p.preparedBy)} {PROPOSAL_COPY.revision(p.revision)}.
          {open ? ` ${PROPOSAL_COPY.expires(when(p.expiresAt))}` : null}
        </p>
      </section>

      {!open ? (
        <p role="status" style={text("body", t.text)}>
          {PROPOSAL_COPY.state[p.status as keyof typeof PROPOSAL_COPY.state]}{" "}
          {p.status === "posted" && p.postedPostId ? (
            <PageLink to={`/openbuilds/topics/${help ? p.postedPostId : p.threadId}`} style={{ color: t.text, textUnderlineOffset: 3 }}>
              {PROPOSAL_COPY.open}
            </PageLink>
          ) : null}
        </p>
      ) : null}

      <section aria-label="The post" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {help ? <Field id="prepared-title" label={PROPOSAL_COPY.titleLabel} value={title} onChange={setTitle} max={PROPOSAL_TITLE_MAX} /> : null}
        <Field id="prepared-body" label={PROPOSAL_COPY.bodyLabel} value={body} onChange={setBody} max={PROPOSAL_BODY_MAX} rows={12} />
      </section>

      <section aria-label={PROPOSAL_COPY.workHeading} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 style={text("heading", t.text)}>{PROPOSAL_COPY.workHeading}</h2>
        {p.pieceRefs.length === 0 ? <p style={text("body", t.text2)}>{PROPOSAL_COPY.noWork}</p> : null}
        {p.pieceRefs.map((ref, i) => (
          <p key={i} style={text("body", t.text2)}>
            {PROPOSAL_COPY.workLine(refKind(ref), context.builds.get(ref.buildId)?.title ?? null)}
          </p>
        ))}
        {drafts ? <p style={text("meta", t.label)}>{PROPOSAL_COPY.draftCopy}</p> : null}
      </section>

      {context.files.length ? (
        <section aria-label={PROPOSAL_COPY.filesHeading} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h2 style={text("heading", t.text)}>{PROPOSAL_COPY.filesHeading}</h2>
          {context.files.map((f, i) => (
            <p key={f?.id ?? i} style={text("body", t.text2)}>
              {f ? PROPOSAL_COPY.fileLine(f.name, f.size) : PROPOSAL_COPY.fileMissing}
            </p>
          ))}
        </section>
      ) : null}

      {open ? (
        <section aria-label="Label" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            <Checkbox checked={label} onChange={(e) => setLabel(e.target.checked)} />
            <span style={text("body", t.text)}>{PROPOSAL_COPY.labelOption}</span>
          </label>
          <p style={text("meta", t.label, { paddingLeft: 24 })}>“{PROPOSAL_COPY.label(context.handle)}”</p>
          {p.contentOrigin !== "human_supplied" ? (
            <p style={text("meta", t.label, { paddingLeft: 24 })}>{p.contentOrigin === "mixed" ? PROPOSAL_COPY.labelHintMixed : PROPOSAL_COPY.labelHint}</p>
          ) : null}
        </section>
      ) : null}

      {open ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <Button
              variant="primary"
              size={32}
              disabled={busy !== null || changed}
              onClick={() => void run("post", () => onPost(label))}
            >
              {busy === "post" ? PROPOSAL_COPY.posting : help ? PROPOSAL_COPY.post : PROPOSAL_COPY.postReply}
            </Button>
            {changed ? (
              <Button variant="secondary" size={32} disabled={busy !== null || !valid} onClick={() => void run("save", () => onSave({ title: help ? title.trim() : null, body }), PROPOSAL_COPY.saved)}>
                {PROPOSAL_COPY.save}
              </Button>
            ) : null}
            <Button variant="ghost" size={32} disabled={busy !== null} onClick={() => void run("discard", onDiscard, PROPOSAL_COPY.discarded)}>
              {PROPOSAL_COPY.discard}
            </Button>
          </div>
          <p role="status" aria-live="polite" style={text("meta", t.text2, { minHeight: 16 })}>
            {line ?? (changed ? PROPOSAL_COPY.changedFirst : "")}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Loading() {
  return (
    <LoadingRegion what="the prepared post" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <Skeleton height={40} />
      <Skeleton height={32} />
      <Skeleton height={240} />
      <Skeleton height={48} />
    </LoadingRegion>
  );
}

export default function PreparedPostPage() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const read = useQuery({ queryKey: preparedKey(id), queryFn: () => readProposal(id), enabled: id.length > 0, refetchOnWindowFocus: false });
  const again = () => qc.invalidateQueries({ queryKey: preparedKey(id) });

  const body = (data: NonNullable<typeof read.data>): ReactNode => {
    if (data.state === "not_live") return <p style={text("body", t.text2)}>{PROPOSAL_COPY.notLive}</p>;
    if (data.state === "not_found") return <p style={text("body", t.text2)}>{PROPOSAL_COPY.notFound}</p>;
    const { proposal, context } = data;
    return (
      <PreparedPostView
        // A new revision is a new form: what is shown is always the revision Post is bound to.
        key={`${proposal.id}:${proposal.revision}:${proposal.status}`}
        proposal={proposal}
        context={context}
        onSave={async (edit) => {
          await reviseProposal(proposal, edit);
          await again();
        }}
        onPost={async (label) => {
          const post = await postProposal(proposal, label, context.files);
          await again();
          navigate(`/openbuilds/topics/${proposal.kind === "help_post" ? post : proposal.threadId}`);
        }}
        onDiscard={async () => {
          await discardProposal(proposal);
          await again();
        }}
      />
    );
  };

  return (
    <>
      <SeoHead title={PROPOSAL_COPY.title} description={PROPOSAL_COPY.title} path={`/drafts/prepared/${id}`} noIndex />
      <Column>
        <Head />
        <PageState read={read} thing="this post" region={PROPOSAL_COPY.title} log="[Prepared post] read failed" skeleton={<Loading />}>
          {() => (read.data ? body(read.data) : null)}
        </PageState>
      </Column>
    </>
  );
}
